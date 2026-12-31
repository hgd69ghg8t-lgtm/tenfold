// Tenfold rules engine. Pure logic: no DOM, no timers, no globals.
// A match is one plain JSON-serialisable object; cards are ids 0..107 looked up
// in CARDS. Classic and Journey are the same engine with a different `ladder`
// (the list of stages/goals to complete in order) and hand size.

export const COLOURS = ['coral', 'amber', 'mint', 'violet'];

/** All 108 cards. kind: 'num' | 'wild' | 'skip' */
export const CARDS = (() => {
  const cards = [];
  for (let copy = 0; copy < 2; copy++) {
    for (const c of COLOURS) {
      for (let n = 1; n <= 12; n++) cards.push({ id: cards.length, kind: 'num', n, c });
    }
  }
  for (let i = 0; i < 8; i++) cards.push({ id: cards.length, kind: 'wild' });
  for (let i = 0; i < 4; i++) cards.push({ id: cards.length, kind: 'skip' });
  return cards;
})();

export const set = (size) => ({ type: 'set', size });
export const run = (size) => ({ type: 'run', size });
export const colour = (size) => ({ type: 'colour', size });

/** The Classic ladder. Edit freely: each stage is a list of groups to collect. */
export const STAGES = [
  [set(3), set(3)],
  [set(3), run(4)],
  [set(4), run(4)],
  [run(7)],
  [run(8)],
  [run(9)],
  [set(4), set(4)],
  [colour(7)],
  [set(5), set(2)],
  [set(5), set(3)],
];
export const FULL_LADDER = STAGES;
export const SHORT_LADDER = STAGES.filter((_, i) => i % 2 === 1); // stages 2,4,6,8,10

export const isWild = (id) => CARDS[id].kind === 'wild';
export const isSkip = (id) => CARDS[id].kind === 'skip';
export const isNum = (id) => CARDS[id].kind === 'num';

export function cardPoints(id) {
  const k = CARDS[id];
  if (k.kind === 'wild') return 25;
  if (k.kind === 'skip') return 15;
  return k.n >= 10 ? 10 : 5;
}
export const handPoints = (ids) => ids.reduce((sum, id) => sum + cardPoints(id), 0);

export function describeGroup(g) {
  if (g.type === 'set') return `Set of ${g.size}`;
  if (g.type === 'run') return `Run of ${g.size}`;
  return `${g.size} of one colour`;
}
export function describeStage(stage) {
  const [a, b] = stage;
  if (stage.length === 2 && a.type === 'set' && b.type === 'set' && a.size === b.size) return `Two sets of ${a.size}`;
  return stage.map((g, i) => (i ? describeGroup(g).toLowerCase() : describeGroup(g))).join(' + ');
}

// ---------------------------------------------------------------- groups

/**
 * Turn loose cards into a table group satisfying `req` ({type,size}), or null.
 * Runs come back ordered low to high; card i stands for start + i.
 */
export function buildGroup(req, ids) {
  if (ids.length < req.size || new Set(ids).size !== ids.length) return null;
  if (ids.some(isSkip)) return null;
  const nums = ids.filter(isNum);
  if (!nums.length) return null;
  const wilds = ids.filter(isWild);
  if (req.type === 'set') {
    const n = CARDS[nums[0]].n;
    return nums.every((id) => CARDS[id].n === n) ? { type: 'set', n, cards: [...nums, ...wilds] } : null;
  }
  if (req.type === 'colour') {
    const c = CARDS[nums[0]].c;
    if (!nums.every((id) => CARDS[id].c === c)) return null;
    nums.sort((a, b) => CARDS[a].n - CARDS[b].n);
    return { type: 'colour', c, cards: [...nums, ...wilds] };
  }
  const len = ids.length;
  if (len > 12) return null;
  const byN = new Map(nums.map((id) => [CARDS[id].n, id]));
  if (byN.size !== nums.length) return null;
  const lo = Math.min(...byN.keys());
  const hi = Math.max(...byN.keys());
  if (hi - lo + 1 > len) return null;
  const start = Math.min(lo, 13 - len);
  const cards = [];
  for (let n = start; n < start + len; n++) cards.push(byN.has(n) ? byN.get(n) : wilds.pop());
  return { type: 'run', start, cards };
}

/**
 * Result of adding `ids` to a table group, or null when they don't fit.
 * `end` ('hi' | 'lo') says which end of a run spare wilds should go on.
 */
export function planHit(group, ids, end = 'hi') {
  if (!ids.length || ids.some(isSkip)) return null;
  const nums = ids.filter(isNum);
  const wilds = ids.filter(isWild);
  if (group.type === 'set') {
    return nums.every((id) => CARDS[id].n === group.n) ? { ...group, cards: [...group.cards, ...ids] } : null;
  }
  if (group.type === 'colour') {
    return nums.every((id) => CARDS[id].c === group.c) ? { ...group, cards: [...group.cards, ...ids] } : null;
  }
  const first = group.start;
  const last = first + group.cards.length - 1;
  const byN = new Map(nums.map((id) => [CARDS[id].n, id]));
  if (byN.size !== nums.length) return null;
  let lo = first;
  let hi = last;
  for (const n of byN.keys()) {
    if (n >= first && n <= last) return null;
    lo = Math.min(lo, n);
    hi = Math.max(hi, n);
  }
  let spare = wilds.length - (first - lo + hi - last - nums.length);
  if (spare < 0) return null;
  while (spare > 0) {
    if (lo === 1 && hi === 12) return null;
    if ((end === 'hi' && hi < 12) || lo === 1) hi++;
    else lo--;
    spare--;
  }
  const pool = [...wilds];
  const pick = (n) => (byN.has(n) ? byN.get(n) : pool.shift());
  const cards = [];
  for (let n = lo; n < first; n++) cards.push(pick(n));
  cards.push(...group.cards);
  for (let n = last + 1; n <= hi; n++) cards.push(pick(n));
  return { ...group, start: lo, cards };
}

// ---------------------------------------------------------------- randomness

/** Seeded generator (mulberry32) over any object with a `seed` field. */
export function random(holder) {
  holder.seed = (holder.seed + 0x6d2b79f5) | 0;
  let t = holder.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle(state, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random(state) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// ---------------------------------------------------------------- match

/**
 * players: [{ name, human?, avatar? }]; ladder: list of stages; handSize: cards dealt;
 * level: computer difficulty; tag: anything the caller wants kept with the match.
 */
export function newMatch({
  players, ladder = FULL_LADDER, handSize = 10, level = 'normal', tag = null, seed = (Math.random() * 2 ** 31) | 0,
}) {
  if (players.length < 2 || players.length > 4) throw new Error('Tenfold needs 2 to 4 players');
  const biggest = Math.max(...ladder.map((s) => s.reduce((sum, g) => sum + g.size, 0)));
  if (!ladder.length || biggest > handSize) throw new Error('Every goal must fit in a hand');
  const state = {
    v: 1, seed, level, tag, handSize,
    ladder: JSON.parse(JSON.stringify(ladder)),
    round: 0,
    players: players.map((p) => ({
      name: p.name, avatar: p.avatar ?? null, human: !!p.human,
      rung: 0, score: 0, hand: [], laid: false, skipped: false, picked: [],
    })),
    deck: [], discard: [], groups: [],
    turn: 0, step: 'draw', stale: false, result: null, winner: null,
  };
  dealRound(state);
  return state;
}

function dealRound(state) {
  state.round++;
  state.deck = shuffle(state, CARDS.map((c) => c.id));
  state.groups = [];
  state.result = null;
  state.stale = false;
  for (const p of state.players) {
    p.hand = state.deck.splice(-state.handSize);
    p.laid = false;
    p.skipped = false;
    p.picked = [];
  }
  // Never open on a Skip: bury it and flip another card.
  while (isSkip(state.deck.at(-1))) state.deck.unshift(state.deck.pop());
  state.discard = [state.deck.pop()];
  state.turn = (state.round - 1) % state.players.length;
  state.step = 'draw';
}

const fail = (error) => ({ ok: false, error });

export function nextRound(state) {
  if (state.step !== 'roundOver') return fail('The round is not finished');
  dealRound(state);
  return { ok: true };
}

/** The stage a player is working on (or the last one once they have finished). */
export function stageOf(state, player) {
  return state.ladder[Math.min(state.players[player].rung, state.ladder.length - 1)];
}

export const canTakeDiscard = (state) => state.discard.length > 0 && !isSkip(state.discard.at(-1));

export function draw(state, from) {
  if (state.step !== 'draw') return fail('You’ve already drawn a card');
  const p = state.players[state.turn];
  let card = null;
  let reshuffled = false;
  if (from === 'discard') {
    if (!state.discard.length) return fail('The discard pile is empty');
    if (!canTakeDiscard(state)) return fail('A Skip can’t be picked up. Draw from the deck');
    card = state.discard.pop();
    p.picked.push(card);
  } else {
    if (!state.deck.length && state.discard.length > 1) {
      // A whole trip through the deck with nothing laid or added: call the round.
      if (state.stale) {
        endRound(state, null);
        return { ok: true, card: null, reshuffled: false, called: true };
      }
      state.stale = true;
      const top = state.discard.pop();
      state.deck = shuffle(state, state.discard);
      state.discard = [top];
      reshuffled = true;
    }
    // If every card is in play there is nothing to draw; the turn simply goes on.
    card = state.deck.length ? state.deck.pop() : null;
  }
  if (card !== null) p.hand.push(card);
  state.step = 'play';
  return { ok: true, card, reshuffled };
}

/** Lay down the current stage. `lists[i]` are the card ids for stage group i. */
export function layDown(state, lists) {
  if (state.step !== 'play') return fail('Draw a card first');
  const p = state.players[state.turn];
  if (p.laid) return fail('You’ve already laid down this round');
  const reqs = stageOf(state, state.turn);
  const all = lists.flat();
  const mine = new Set(all).size === all.length && all.every((id) => p.hand.includes(id));
  const built = lists.length === reqs.length && mine ? reqs.map((req, i) => buildGroup(req, lists[i])) : [null];
  if (built.some((g) => !g)) return fail(`Those cards don’t make: ${describeStage(reqs).toLowerCase()}`);
  p.hand = p.hand.filter((id) => !all.includes(id));
  p.laid = true;
  state.stale = false;
  state.groups.push(...built.map((g) => ({ ...g, owner: state.turn })));
  if (!p.hand.length) endRound(state);
  return { ok: true, cards: all };
}

export function hit(state, groupIndex, ids, end = 'hi') {
  if (state.step !== 'play') return fail('Draw a card first');
  const p = state.players[state.turn];
  if (!p.laid) return fail('Lay down your own cards first, then you can add to others');
  const group = state.groups[groupIndex];
  if (!group || new Set(ids).size !== ids.length || !ids.every((id) => p.hand.includes(id))) return fail('That doesn’t fit there');
  const grown = planHit(group, ids, end);
  if (!grown) return fail(ids.length > 1 ? 'Those cards don’t fit there' : 'That card doesn’t fit there');
  state.groups[groupIndex] = grown;
  state.stale = false;
  p.hand = p.hand.filter((id) => !ids.includes(id));
  if (!p.hand.length) endRound(state);
  return { ok: true, cards: ids };
}

/** Opponents who can be made to miss a turn right now. */
export function skipTargets(state) {
  return state.players.map((_, i) => i).filter((i) => i !== state.turn && !state.players[i].skipped);
}

export function discard(state, id, target = null) {
  if (state.step !== 'play') return fail('Draw a card first');
  const p = state.players[state.turn];
  if (!p.hand.includes(id)) return fail('That card isn’t in your hand');
  let blocked = null;
  if (isSkip(id) && p.hand.length > 1) {
    const targets = skipTargets(state);
    if (targets.length) {
      blocked = targets.length === 1 && target === null ? targets[0] : target;
      if (!targets.includes(blocked)) return fail('Choose who misses a turn');
      state.players[blocked].skipped = true;
    }
  }
  p.hand = p.hand.filter((x) => x !== id);
  state.discard.push(id);
  if (!p.hand.length) {
    endRound(state);
    return { ok: true, card: id, target: null, missed: [] };
  }
  if (isDead(state)) {
    endRound(state, null);
    return { ok: true, card: id, target: null, missed: [], called: true };
  }
  return { ok: true, card: id, target: blocked, missed: passTurn(state) };
}

/** Everyone has laid down and no card left anywhere fits the table: nobody could ever go out. */
function isDead(state) {
  if (!state.players.every((p) => p.laid)) return false;
  const loose = [...state.deck, ...state.discard, ...state.players.flatMap((p) => p.hand)];
  return !loose.some((id) => state.groups.some((g) => planHit(g, [id])));
}

function passTurn(state) {
  const missed = [];
  let i = (state.turn + 1) % state.players.length;
  while (state.players[i].skipped) {
    state.players[i].skipped = false;
    missed.push(i);
    i = (i + 1) % state.players.length;
  }
  state.turn = i;
  state.step = 'draw';
  return missed;
}

/** `out` is the player who emptied their hand, or null when the round was called. */
function endRound(state, out = state.turn) {
  const rows = state.players.map((p) => {
    const points = handPoints(p.hand);
    const from = p.rung;
    p.score += points;
    if (p.laid) p.rung++;
    p.skipped = false;
    return { points, total: p.score, advanced: p.laid, from };
  });
  state.result = { out, rows };
  const finishers = state.players.map((_, i) => i).filter((i) => state.players[i].rung >= state.ladder.length);
  if (!finishers.length) {
    state.step = 'roundOver';
    return;
  }
  // Lowest score wins; a tie goes to whoever went out, then seat order.
  finishers.sort((a, b) => state.players[a].score - state.players[b].score || (b === out) - (a === out) || a - b);
  state.winner = finishers[0];
  state.step = 'matchOver';
}

/** Players in finishing order: winner, then furthest along, then lowest score. */
export function standings(state) {
  return state.players.map((_, i) => i).sort((a, b) =>
    (b === state.winner) - (a === state.winner)
    || state.players[b].rung - state.players[a].rung
    || state.players[a].score - state.players[b].score);
}

/** Apply an action object (used by the AI, the UI and the tests alike). */
export function apply(state, a) {
  switch (a.type) {
    case 'draw': return draw(state, a.from);
    case 'lay': return layDown(state, a.lists);
    case 'hit': return hit(state, a.group, a.cards, a.end);
    case 'discard': return discard(state, a.card, a.target ?? null);
    default: return fail(`Unknown action ${a.type}`);
  }
}

/** Returns a list of problems; empty when the state is sound. */
export function audit(state) {
  const problems = [];
  const all = [...state.deck, ...state.discard, ...state.groups.flatMap((g) => g.cards), ...state.players.flatMap((p) => p.hand)];
  if (all.length !== 108 || new Set(all).size !== 108) problems.push(`card count ${all.length}, unique ${new Set(all).size}`);
  if (all.some((id) => !CARDS[id])) return [...problems, 'unknown card'];
  for (const g of state.groups) {
    if (g.cards.some(isSkip)) problems.push('skip in group');
    if (!g.cards.some(isNum)) problems.push('group without a natural card');
    g.cards.forEach((id, i) => {
      const k = CARDS[id];
      if (k.kind !== 'num') return;
      if (g.type === 'set' && k.n !== g.n) problems.push('bad set');
      if (g.type === 'colour' && k.c !== g.c) problems.push('bad colour group');
      if (g.type === 'run' && k.n !== g.start + i) problems.push('bad run');
    });
    if (g.type === 'run' && (g.start < 1 || g.start + g.cards.length > 13)) problems.push('run out of range');
  }
  return problems;
}

/** Is this something loaded from storage that we can safely resume? */
export function isUsable(state) {
  try {
    return state.v === 1 && ['draw', 'play', 'roundOver', 'matchOver'].includes(state.step)
      && state.players.length >= 2 && !!state.players[state.turn] && Array.isArray(state.ladder[0])
      && audit(state).length === 0;
  } catch { return false; }
}
