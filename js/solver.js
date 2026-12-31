// Card-arranging helpers shared by the computer players, the hint button and
// the "Lay down" sheet. Pure logic, no DOM.
import { CARDS, isWild, isSkip, isNum, buildGroup, planHit, cardPoints, handPoints } from './engine.js';

/**
 * Every sensible way to fill one group from `hand`, using exactly req.size cards.
 * Sets also try using fewer naturals (a run in the same stage may need one).
 */
function candidates(req, hand) {
  const wilds = hand.filter(isWild);
  const nums = hand.filter(isNum);
  const out = [];
  if (req.type === 'run') {
    const byN = new Map(nums.map((id) => [CARDS[id].n, id]));
    for (let s = 1; s + req.size <= 13; s++) {
      const have = [];
      for (let n = s; n < s + req.size; n++) if (byN.has(n)) have.push(byN.get(n));
      const need = req.size - have.length;
      if (have.length && need <= wilds.length) out.push([...have, ...wilds.slice(0, need)]);
    }
    return out;
  }
  const key = req.type === 'set' ? 'n' : 'c';
  const piles = new Map();
  for (const id of nums) piles.set(CARDS[id][key], [...(piles.get(CARDS[id][key]) || []), id]);
  for (const pile of piles.values()) {
    pile.sort((a, b) => cardPoints(b) - cardPoints(a));
    for (let used = Math.min(pile.length, req.size); used >= 1; used--) {
      const need = req.size - used;
      if (need > wilds.length) break;
      out.push([...pile.slice(0, used), ...wilds.slice(0, need)]);
    }
  }
  return out;
}

/**
 * All distinct ways `hand` can complete `stage`, best first. "Best" means the
 * fewest points left over once every follow-up hit has been played.
 * Returns lists of card ids in stage-group order: [[ids], ...][].
 * (Stages that mix a colour group with other groups may miss rare solutions.)
 */
export function findArrangements(hand, stage, table = []) {
  // Sets and colours before runs: a run can swap in wilds for whatever they took.
  const order = stage.map((_, i) => i).sort((a, b) => (stage[a].type === 'run') - (stage[b].type === 'run'));
  const found = new Map();
  const walk = (k, left, lists) => {
    if (k === order.length) {
      const built = lists.map((ids, i) => buildGroup(stage[i], ids));
      const sig = built.map((g) => `${g.type}${g.n ?? g.c ?? g.start}:${g.cards.length}:${g.cards.filter(isWild).length}`).sort().join('|');
      if (!found.has(sig)) found.set(sig, { lists, built, left });
      return;
    }
    for (const ids of candidates(stage[order[k]], left)) {
      const next = [...lists];
      next[order[k]] = ids;
      walk(k + 1, left.filter((id) => !ids.includes(id)), next);
    }
  };
  walk(0, hand, []);
  const wildsUsed = (a) => a.lists.flat().filter(isWild).length;
  const all = [...found.values()].sort((a, b) => wildsUsed(a) - wildsUsed(b)).slice(0, 40);
  for (const a of all) {
    const { rest } = bestHits([...table, ...a.built], a.left);
    // One leftover card can always be discarded, so the worst one is free.
    a.cost = handPoints(rest) - Math.max(0, ...rest.map(cardPoints)) + rest.length * 0.1 + wildsUsed(a) * 0.01;
  }
  return all.sort((a, b) => a.cost - b.cost).map((a) => a.lists);
}

/** Split exactly these cards into the stage's groups (groups may be oversize), or null. */
export function partition(ids, stage) {
  const walk = (k, left) => {
    const req = stage[k];
    if (k === stage.length - 1) return buildGroup(req, left) ? [left] : null;
    for (let mask = 1; mask < 1 << left.length; mask++) {
      const mine = left.filter((_, i) => mask & (1 << i));
      if (mine.length < req.size || !buildGroup(req, mine)) continue;
      const rest = walk(k + 1, left.filter((_, i) => !(mask & (1 << i))));
      if (rest) return [mine, ...rest];
    }
    return null;
  };
  return ids.length <= 12 && !ids.some(isSkip) ? walk(0, ids) : null;
}

/** Plays as many cards as possible onto `groups`. Returns ordered moves and what is left. */
export function bestHits(groups, hand) {
  const place = (start, cards, depth) => {
    const gs = [...start];
    let rest = [...cards];
    const moves = [];
    for (let moved = true; moved;) {
      moved = false;
      for (const id of rest) {
        if (!isNum(id)) continue;
        const fits = gs.map((_, i) => i).filter((i) => planHit(gs[i], [id]));
        if (!fits.length) continue;
        const { n } = CARDS[id];
        const opensMore = fits.find((i) => gs[i].type === 'run'
          && rest.some((x) => isNum(x) && CARDS[x].n === (n < gs[i].start ? n - 1 : n + 1)));
        const gi = opensMore ?? fits.find((i) => gs[i].type !== 'run') ?? fits[0];
        gs[gi] = planHit(gs[gi], [id]);
        rest = rest.filter((x) => x !== id);
        moves.push({ group: gi, cards: [id], end: 'hi' });
        moved = true;
        break;
      }
    }
    const wild = rest.find(isWild);
    if (wild === undefined) return { moves, rest };
    let best = null;
    const consider = (gi, end) => {
      const grown = planHit(gs[gi], [wild], end);
      if (!grown) return;
      const after = [...gs];
      after[gi] = grown;
      const sub = place(after, rest.filter((x) => x !== wild), depth + 1);
      if (!best || handPoints(sub.rest) < handPoints(best.rest)) {
        best = { moves: [...moves, { group: gi, cards: [wild], end }, ...sub.moves], rest: sub.rest };
      }
    };
    // A wild on a run may open the way for another card; otherwise anywhere will do.
    const plain = gs.findIndex((g) => g.type !== 'run');
    if (plain >= 0) consider(plain, 'hi');
    if (rest.some(isNum) && depth < 3) {
      gs.forEach((g, i) => { if (g.type === 'run') { consider(i, 'hi'); consider(i, 'lo'); } });
    }
    if (!best) {
      const open = gs.findIndex((g) => planHit(g, [wild]));
      if (open >= 0) consider(open, 'hi');
    }
    return best || { moves, rest };
  };
  return place(groups, hand, 0);
}
