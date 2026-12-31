// Computer players. nextAction() looks only at what that player could see at a
// real table: their own hand, the discards, the table and card counts.
import { CARDS, COLOURS, isWild, isSkip, isNum, cardPoints, stageOf, canTakeDiscard, skipTargets, planHit } from './engine.js';
import { findArrangements, bestHits } from './solver.js';

const LEVELS = {
  easy: { slip: 0.3, missPickup: 0.4, missHit: 0.35, counts: false, deny: false, aim: false },
  normal: { slip: 0.05, missPickup: 0, missHit: 0, counts: false, deny: false, aim: true },
  hard: { slip: 0, missPickup: 0, missHit: 0, counts: true, deny: true, aim: true },
};

/**
 * How close `hand` is to completing `stage`: { value, missing }.
 * `missing` is the fewest cards still needed; `value` is a rough number of
 * draws, soft-minimised over every target (which number, which run window,
 * which colour) so hands with several good routes score better (lower).
 * `seen` are cards known to be out of play.
 */
export function evaluate(hand, stage, seen = []) {
  const held = new Array(13).fill(0);
  const live = new Array(13).fill(8);
  const colours = Object.fromEntries(COLOURS.map((c) => [c, 0]));
  const liveColours = Object.fromEntries(COLOURS.map((c) => [c, 24]));
  let wilds = 0;
  for (const id of hand) {
    const k = CARDS[id];
    if (k.kind === 'wild') wilds++;
    if (k.kind !== 'num') continue;
    held[k.n]++;
    colours[k.c]++;
  }
  for (const id of [...hand, ...seen]) {
    const k = CARDS[id];
    if (k.kind !== 'num') continue;
    live[k.n]--;
    liveColours[k.c]--;
  }
  let fewest = Infinity;
  let total = 0;
  // A group with no natural card yet needs one, however many wilds are held.
  const shortfall = (size, have) => (have ? size - have : Math.max(size, wilds + 1));
  const walk = (k, short, outs) => {
    if (k === stage.length) {
      const missing = Math.max(0, short - wilds);
      fewest = Math.min(fewest, missing);
      let draws = 0;
      for (let i = 1; i <= missing; i++) draws += 108 / (8 + Math.max(0.5, (outs * i) / short));
      total += Math.exp(-draws / 4);
      return;
    }
    const { type, size } = stage[k];
    if (type === 'set') {
      for (let n = 1; n <= 12; n++) {
        const use = Math.min(held[n], size);
        held[n] -= use;
        walk(k + 1, short + shortfall(size, use), outs + (use < size ? live[n] : 0));
        held[n] += use;
      }
    } else if (type === 'run') {
      for (let s = 1; s + size <= 13; s++) {
        const used = [];
        let o = 0;
        for (let n = s; n < s + size; n++) {
          if (held[n] > 0) { used.push(n); held[n]--; } else o += live[n];
        }
        walk(k + 1, short + shortfall(size, used.length), outs + o);
        for (const n of used) held[n]++;
      }
    } else {
      for (const c of COLOURS) {
        const use = Math.min(colours[c], size);
        colours[c] -= use;
        walk(k + 1, short + shortfall(size, use), outs + (use < size ? liveColours[c] : 0));
        colours[c] += use;
      }
    }
  };
  walk(0, 0, 0);
  return { value: total > 0 ? -4 * Math.log(total) : 999, missing: fewest };
}

function chooseDraw(state, cfg, rnd) {
  const deck = { type: 'draw', from: 'deck' };
  const pile = { type: 'draw', from: 'discard' };
  if (!canTakeDiscard(state)) return deck;
  const me = state.players[state.turn];
  const top = state.discard.at(-1);
  if (isWild(top)) return pile;
  if (rnd() < cfg.missPickup) return deck;
  if (me.laid) {
    const without = bestHits(state.groups, me.hand).rest.length;
    return bestHits(state.groups, [...me.hand, top]).rest.length <= without ? pile : deck;
  }
  const stage = stageOf(state, state.turn);
  return evaluate([...me.hand, top], stage).missing < evaluate(me.hand, stage).missing ? pile : deck;
}

/** The opponent most worth slowing down. */
export function skipTarget(state) {
  const danger = (i) => {
    const p = state.players[i];
    return (p.laid ? 100 - p.hand.length * 6 : 0) + p.rung * 12 - p.score * 0.02;
  };
  return skipTargets(state).sort((a, b) => danger(b) - danger(a))[0] ?? null;
}

function chooseDiscard(state, cfg, rnd) {
  const me = state.players[state.turn];
  const finish = (card) => {
    if (!isSkip(card)) return { type: 'discard', card };
    const targets = skipTargets(state);
    const target = cfg.aim ? skipTarget(state) : targets[Math.floor(rnd() * targets.length)] ?? null;
    return { type: 'discard', card, target };
  };
  const plain = me.hand.filter((id) => !isWild(id));
  const pool = plain.length ? plain : me.hand;
  if (rnd() < cfg.slip) return finish(pool[Math.floor(rnd() * pool.length)]);

  const next = state.players[(state.turn + 1) % state.players.length];
  const pressure = state.players.some((p, i) => i !== state.turn && p.laid);
  const stage = stageOf(state, state.turn);
  const seen = cfg.counts ? [...state.discard, ...state.groups.flatMap((g) => g.cards)] : [];
  let best = null;
  for (const card of pool) {
    let cost = 0;
    if (!me.laid) cost += evaluate(me.hand.filter((id) => id !== card), stage, seen).value;
    cost -= cardPoints(card) * (me.laid ? 1 : pressure ? 0.05 : 0.02);
    if (cfg.deny && isNum(card) && !next.skipped) {
      if (next.laid && state.groups.some((g) => planHit(g, [card]))) cost += 1.5;
      if (!next.laid && next.picked.some((id) => isNum(id) && CARDS[id].n === CARDS[card].n)) cost += 0.6;
    }
    if (!best || cost < best.cost) best = { card, cost };
  }
  return finish(best.card);
}

/** The next single action for whoever's turn it is. */
export function nextAction(state, level = 'normal', rnd = Math.random) {
  const cfg = LEVELS[level] || LEVELS.normal;
  if (state.step === 'draw') return chooseDraw(state, cfg, rnd);
  const me = state.players[state.turn];
  if (!me.laid) {
    const [best] = findArrangements(me.hand, stageOf(state, state.turn), state.groups);
    if (best) return { type: 'lay', lists: best };
  } else if (rnd() >= cfg.missHit) {
    const [move] = bestHits(state.groups, me.hand).moves;
    if (move) return { type: 'hit', ...move };
  }
  return chooseDiscard(state, cfg, rnd);
}
