// node tests/run.js — no dependencies.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../js/engine.js';
import { findArrangements, partition, bestHits } from '../js/solver.js';
import { nextAction, evaluate } from '../js/ai.js';
import * as J from '../js/journey.js';
import * as B from '../js/blockpop.js';
import * as M from '../js/mergegarden.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log(`  ok  ${name}`); };
const { set, run, colour } = E;

// cards('c5 v5 w w s') -> distinct ids
function cards(text) {
  const used = new Set();
  return text.split(/\s+/).filter(Boolean).map((t) => {
    const card = E.CARDS.find((k) => !used.has(k.id) && (
      t === 'w' ? k.kind === 'wild' : t === 's' ? k.kind === 'skip'
        : k.kind === 'num' && k.c[0] === t[0] && k.n === Number(t.slice(1))));
    used.add(card.id);
    return card.id;
  });
}
const rng = (seed) => { const h = { seed }; return () => E.random(h); };

console.log('Packaging');
test('the offline list names every shipped file, and only real ones', () => {
  const at = (p) => new URL(`../${p}`, import.meta.url);
  const listed = fs.readFileSync(at('sw.js'), 'utf8').match(/FILES = \[([^\]]*)\]/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  for (const f of listed) assert.ok(fs.existsSync(at(f)), `${f} is missing`);
  for (const dir of ['js', 'css', 'icons']) for (const f of fs.readdirSync(at(dir))) assert.ok(listed.includes(`${dir}/${f}`), `${dir}/${f} is not cached`);
});

console.log('Rules');
test('deck is 96 numbers, 8 wilds, 4 skips', () => {
  assert.equal(E.CARDS.length, 108);
  assert.equal(E.CARDS.filter((c) => c.kind === 'num').length, 96);
  assert.equal(E.CARDS.filter((c) => c.kind === 'wild').length, 8);
  assert.equal(E.CARDS.filter((c) => c.kind === 'skip').length, 4);
});
test('sets', () => {
  assert.ok(E.buildGroup(set(3), cards('c5 v5 a5')));
  assert.ok(E.buildGroup(set(3), cards('c5 w w')));
  assert.ok(E.buildGroup(set(3), cards('c5 v5 a5 m5')), 'oversize allowed');
  assert.equal(E.buildGroup(set(3), cards('c5 v5 a6')), null);
  assert.equal(E.buildGroup(set(3), cards('w w w')), null, 'needs a natural');
  assert.equal(E.buildGroup(set(3), cards('c5 v5 s')), null, 'no skips');
  assert.equal(E.buildGroup(set(3), cards('c5 v5')), null);
});
test('runs, including wild placement', () => {
  const gap = E.buildGroup(run(4), cards('c7 a4 w m6'));
  assert.equal(gap.start, 4);
  assert.ok(E.isWild(gap.cards[1]));
  const top = E.buildGroup(run(4), cards('c12 a11 w w'));
  assert.equal(top.start, 9);
  assert.equal(E.buildGroup(run(4), cards('c12 a1 w m2')), null, 'no wrapping');
  assert.equal(E.buildGroup(run(4), cards('c4 a4 m5 v6')), null, 'no repeats');
  assert.equal(E.buildGroup(run(4), cards('c1 a6 w w')), null, 'gap too big');
});
test('colour groups', () => {
  assert.ok(E.buildGroup(colour(4), cards('c1 c1 c9 w')));
  assert.equal(E.buildGroup(colour(4), cards('c1 c1 c9 a2')), null);
});
test('hits on sets and colours', () => {
  const s = E.buildGroup(set(3), cards('c5 v5 a5'));
  assert.ok(E.planHit(s, cards('m5')));
  assert.ok(E.planHit(s, cards('w')));
  assert.equal(E.planHit(s, cards('m6')), null);
  assert.equal(E.planHit(s, cards('s')), null);
  const c = E.buildGroup(colour(3), cards('c1 c4 c9'));
  assert.ok(E.planHit(c, cards('c4')));
  assert.equal(E.planHit(c, cards('m4')), null);
});
test('hits on runs: either end, chains, wild ends', () => {
  const r = E.buildGroup(run(4), cards('c4 a5 m6 v7'));
  assert.equal(E.planHit(r, cards('c3')).start, 3);
  assert.equal(E.planHit(r, cards('c8')).cards.length, 5);
  assert.equal(E.planHit(r, cards('c9')), null);
  assert.equal(E.planHit(r, cards('c5')), null);
  assert.equal(E.planHit(r, cards('c9 w')).cards.length, 6, 'wild bridges the gap');
  assert.equal(E.planHit(r, cards('c3 c8')).start, 3);
  assert.equal(E.planHit(r, cards('w'), 'lo').start, 3);
  assert.equal(E.planHit(r, cards('w'), 'hi').start, 4);
  const low = E.buildGroup(run(3), cards('c1 a2 m3'));
  assert.equal(E.planHit(low, cards('w'), 'lo').start, 1, 'falls back to the open end');
  const full = E.buildGroup(run(12), cards('c1 c2 c3 c4 c5 c6 c7 c8 c9 c10 c11 c12'));
  assert.equal(E.planHit(full, cards('w')), null);
});
test('scoring', () => {
  assert.equal(E.handPoints(cards('c1 c9 a10 v12 s w')), 5 + 5 + 10 + 10 + 15 + 25);
  assert.equal(E.handPoints([]), 0);
});
test('stage data', () => {
  assert.equal(E.STAGES.length, 10);
  assert.equal(E.SHORT_LADDER.length, 5);
  assert.equal(E.describeStage(E.STAGES[0]), 'Two sets of 3');
  assert.equal(E.describeStage(E.STAGES[1]), 'Set of 3 + run of 4');
});

console.log('Turns');
const table = (n = 3, opts = {}) => E.newMatch({ players: Array.from({ length: n }, (_, i) => ({ name: `P${i}` })), seed: 42, ...opts });
/** Force a player's hand by swapping cards out of wherever they are. */
export function forceHand(state, player, ids) {
  const p = state.players[player];
  for (const zone of [state.deck, state.discard, ...state.players.map((x) => x.hand)]) {
    for (let i = zone.length - 1; i >= 0; i--) if (ids.includes(zone[i])) zone.splice(i, 1);
  }
  state.deck.unshift(...p.hand);
  p.hand = [...ids];
  if (!state.discard.length) state.discard.push(state.deck.pop());
}
test('order of play is enforced', () => {
  const s = table();
  assert.equal(E.discard(s, s.players[0].hand[0]).ok, false);
  assert.ok(E.draw(s, 'deck').ok);
  assert.equal(E.draw(s, 'deck').ok, false);
  assert.equal(E.discard(s, s.players[1].hand[0]).ok, false);
  assert.ok(E.discard(s, s.players[0].hand[0], 1).ok);
  assert.deepEqual(E.audit(s), []);
});
test('no hitting before laying down; no taking a Skip', () => {
  const s = table();
  const hand = cards('c5 v5 a5 c8 v8 a8 m5 c1 c2 s');
  forceHand(s, 0, hand);
  E.draw(s, 'deck');
  assert.ok(E.layDown(s, [hand.slice(0, 3), hand.slice(3, 6)]).ok);
  assert.equal(E.layDown(s, [hand.slice(0, 3), hand.slice(3, 6)]).ok, false);
  assert.equal(E.hit(s, 1, [hand[6]]).ok, false);
  assert.ok(E.hit(s, 0, [hand[6]]).ok);
  assert.equal(E.discard(s, hand[9]).ok, false, 'must choose a target with 3 players');
  const r = E.discard(s, hand[9], 1);
  assert.deepEqual([r.missed, s.turn], [[1], 2]);
  assert.equal(E.draw(s, 'discard').ok, false);
  forceHand(s, 2, cards('c12 m12 m11 a11 v11 a10 v10 c10 m9 w'));
  E.draw(s, 'deck');
  assert.equal(E.hit(s, 0, [E.CARDS.findIndex((c) => c.kind === 'wild')]).ok, false);
  assert.deepEqual(E.audit(s), []);
});
test('two players: a Skip gives you another turn', () => {
  const s = table(2);
  forceHand(s, 0, cards('s c1 c2 c3 c4 c5 c6 c7 c8 c9'));
  E.draw(s, 'deck');
  E.discard(s, cards('s')[0]);
  assert.equal(s.turn, 0);
  assert.equal(s.players[1].skipped, false);
});
test('round end: only those who laid down advance', () => {
  const s = table(3);
  const h = cards('c5 v5 a5 c8 v8 a8');
  forceHand(s, 0, h);
  E.draw(s, 'deck');
  E.layDown(s, [h.slice(0, 3), h.slice(3)]);
  E.discard(s, s.players[0].hand[0]);
  assert.equal(s.step, 'roundOver');
  assert.deepEqual(s.players.map((p) => p.rung), [1, 0, 0]);
  assert.equal(s.players[0].score, 0);
  assert.equal(s.players[1].score, E.handPoints(s.players[1].hand));
  assert.ok(E.nextRound(s).ok);
  assert.equal(s.turn, 1);
  assert.deepEqual(E.audit(s), []);
});
test('several finishers: lowest score wins', () => {
  const s = table(2, { ladder: [[set(3)]] });
  s.players[0].score = 100;
  const h = cards('c5 v5 a5');
  s.players[1].laid = true;
  forceHand(s, 0, h);
  forceHand(s, 1, cards('m1'));
  E.draw(s, 'deck');
  E.layDown(s, [h]);
  E.discard(s, s.players[0].hand[0]);
  assert.equal(s.step, 'matchOver');
  assert.equal(s.winner, 1);
});
test('empty deck reshuffles the discards, keeping the top card', () => {
  const s = table();
  s.discard.unshift(...s.deck.splice(0));
  const top = s.discard.at(-1);
  const r = E.draw(s, 'deck');
  assert.ok(r.ok && r.reshuffled);
  assert.deepEqual(s.discard, [top]);
  assert.deepEqual(E.audit(s), []);
});

test('a round nobody can finish is called', () => {
  const s = table(2);
  forceHand(s, 0, cards('c1 a1 m1'));
  forceHand(s, 1, cards('v2 m2'));
  s.players.forEach((p) => { p.laid = true; });
  // Every 5 and every wild is already on the table, so nothing can ever be added.
  const fives = E.CARDS.filter((c) => c.n === 5 || c.kind === 'wild').map((c) => c.id);
  for (const z of [s.deck, s.discard]) for (let i = z.length - 1; i >= 0; i--) if (fives.includes(z[i])) z.splice(i, 1);
  s.groups = [{ type: 'set', n: 5, cards: fives, owner: 0 }];
  if (!s.discard.length) s.discard.push(s.deck.pop());
  E.draw(s, 'deck');
  assert.ok(E.discard(s, s.players[0].hand[0], 1).called);
  assert.equal(s.step, 'roundOver');
  assert.equal(s.result.out, null);
  assert.deepEqual(E.audit(s), []);
});
test('two idle trips through the deck also call the round', () => {
  const s = table(2);
  let guard = 0;
  while (s.step !== 'roundOver') {
    assert.ok(++guard < 1000);
    if (s.step === 'draw') E.draw(s, 'deck');
    else E.discard(s, s.players[s.turn].hand[0]);
  }
  assert.equal(s.result.out, null);
});

console.log('Solver');
const allGoals = [...E.STAGES, ...Array.from({ length: J.LEVEL_COUNT }, (_, i) => J.levelInfo(i).ladder).flat()];
test('agrees with brute force on 1500 random hands', () => {
  const r = rng(5);
  let solvable = 0;
  for (let i = 0; i < 1500; i++) {
    const pool = E.CARDS.map((c) => c.id).sort(() => r() - 0.5);
    const hand = [...cards('w w w').slice(0, i % 4), ...pool.filter((id) => E.isNum(id) || id === 107).slice(0, 8)];
    const stage = allGoals[i % allGoals.length];
    const size = stage.reduce((n, g) => n + g.size, 0);
    let brute = false;
    for (let m = 1; m < 1 << hand.length && !brute; m++) {
      const pick = hand.filter((_, k) => m & (1 << k));
      if (pick.length === size && partition(pick, stage)) brute = true;
    }
    const found = findArrangements(hand, stage);
    assert.equal(found.length > 0, brute, `${JSON.stringify(stage)} ${hand}`);
    assert.equal(evaluate(hand, stage).missing === 0, brute, 'evaluate agrees');
    for (const lists of found) lists.forEach((ids, k) => assert.ok(E.buildGroup(stage[k], ids)));
    if (brute) solvable++;
  }
  assert.ok(solvable > 100);
});
test('best hits use a wild to open the way', () => {
  const g = E.buildGroup(run(3), cards('c4 a5 m6'));
  assert.equal(bestHits([g], cards('w v8')).rest.length, 0);
});

console.log('Simulation');
function play(state, levels, seed) {
  const r = rng(seed);
  let steps = 0;
  while (state.step !== 'matchOver') {
    assert.ok(++steps < 40000, 'match never finished');
    if (state.step === 'roundOver') { E.nextRound(state); continue; }
    const who = state.turn;
    const before = JSON.stringify(state);
    const action = nextAction(state, levels[who % levels.length], r);
    assert.equal(JSON.stringify(state), before, 'AI must not change the state');
    const res = E.apply(state, action);
    assert.ok(res.ok, `${res.error}: ${JSON.stringify(action)}`);
    assert.deepEqual(E.audit(state), []);
  }
  assert.ok(state.players[state.winner].rung >= state.ladder.length);
  return steps;
}
test('240 full matches finish with 108 cards and only legal moves', () => {
  let rounds = 0;
  for (let i = 0; i < 240; i++) {
    let s = table(2 + (i % 3), { seed: i * 31 + 1, ladder: i % 4 === 3 ? E.SHORT_LADDER : E.FULL_LADDER });
    s = JSON.parse(JSON.stringify(s));
    play(s, [['easy'], ['normal'], ['hard'], ['easy', 'normal', 'hard']][i % 4], i);
    rounds += s.round;
  }
  console.log(`      average ${(rounds / 240).toFixed(1)} rounds a match`);
});
test('difficulty levels are ordered', () => {
  const wins = (a, b, n = 160) => {
    let w = 0;
    for (let i = 0; i < n; i++) {
      const s = table(2, { seed: i * 17 + 3, ladder: E.SHORT_LADDER });
      play(s, i % 2 ? [a, b] : [b, a], i);
      if (s.winner === (i % 2 ? 0 : 1)) w++;
    }
    return w / n;
  };
  const ne = wins('normal', 'easy');
  const he = wins('hard', 'easy');
  const hn = wins('hard', 'normal');
  console.log(`      normal beats easy ${(ne * 100).toFixed(0)}%, hard beats easy ${(he * 100).toFixed(0)}%, hard beats normal ${(hn * 100).toFixed(0)}%`);
  assert.ok(ne > 0.6 && he > 0.6);
});

console.log('Journey');
test('120 sound levels; every 5th is a boss', () => {
  assert.equal(J.LEVEL_COUNT, 120);
  for (let i = 0; i < J.LEVEL_COUNT; i++) {
    const L = J.levelInfo(i);
    assert.deepEqual(L, J.levelInfo(i));
    assert.ok(L.ladder.length >= 1 && L.ladder.length <= 3);
    assert.ok(L.opponents.length >= 1 && L.opponents.length <= 3);
    assert.equal(new Set(L.opponents).size, L.opponents.length);
    assert.equal(L.boss, (i + 1) % 5 === 0);
    assert.ok(L.handSize >= 8 && L.handSize <= 10);
  }
});
test('worlds and levels unlock; one star each is always enough', () => {
  const progress = { stars: {} };
  assert.equal(J.currentLevel(progress), 0);
  assert.equal(J.levelOpen(progress, 1), false);
  for (let i = 0; i < J.LEVEL_COUNT; i++) {
    assert.ok(J.levelOpen(progress, i), `level ${i + 1} reachable`);
    progress.stars[i] = 1;
  }
  assert.equal(J.currentLevel(progress), null);
});
test('opponents ease off after repeated losses', () => {
  assert.equal(J.startLevel(119).level, 'hard');
  assert.equal(J.startLevel(119, { losses: 3 }).level, 'normal');
  assert.equal(J.startLevel(119, { losses: 6 }).level, 'easy');
});
test('480 AI-vs-AI games across every level', () => {
  const tally = [0, 1, 2, 3].map(() => ({ games: 0, wins: 0, stars: 0, rounds: 0 }));
  for (let i = 0; i < 480; i++) {
    const L = J.levelInfo(i % 120);
    const s = J.startLevel(i % 120, { seed: i * 13 + 5 });
    play(s, ['normal', L.level, L.level, L.level], i);
    const t = tally[L.world];
    const stars = J.starCount(s);
    assert.equal(stars > 0, s.winner === 0);
    t.games++; t.rounds += s.round; t.stars += stars; if (stars) t.wins++;
  }
  tally.forEach((t, w) => console.log(`      ${J.WORLDS[w].name}: a normal player wins ${Math.round((100 * t.wins) / t.games)}%, ${(t.stars / Math.max(1, t.wins)).toFixed(1)} stars a win, ${(t.rounds / t.games).toFixed(1)} deals`));
});

console.log('Block Pop');
test('groups are orthogonal and same-coloured', () => {
  // columns, bottom to top
  const g = [[1, 1, 2], [1, 2, 2], [3, 1, 2]];
  assert.equal(B.groupAt(g, 0, 0).length, 3);
  assert.equal(B.groupAt(g, 0, 2).length, 4);
  assert.equal(B.groupAt(g, 2, 0).length, 1);
  assert.deepEqual(B.groupAt(g, 5, 5), []);
});
test('gravity and column collapse', () => {
  const g = [[1, 1, 2], [1], [3, 1]];
  const { grid, cleared } = B.pop(g, 0, 0);
  assert.equal(cleared, 3);
  assert.deepEqual(grid, [[2], [3, 1]]);
  assert.deepEqual(g, [[1, 1, 2], [1], [3, 1]], 'input untouched');
  assert.equal(B.pop(g, 2, 0), null, 'single blocks do not pop');
});
test('move detection and scoring', () => {
  assert.equal(B.hasMoves([[1, 2], [2, 1]]), false);
  assert.equal(B.hasMoves([[1, 2], [1, 3]]), true);
  assert.ok(B.points(6) > 2 * B.points(3), 'big groups pay more');
});
test('targets are beatable by simple play', () => {
  for (const round of [1, 4, 8]) {
    let won = 0;
    for (let i = 0; i < 100; i++) {
      const r = rng(i * 7 + round);
      let game = B.newRound(round, 0, r);
      while (!game.over) {
        const seen = new Set();
        let best = null;
        game.grid.forEach((col, x) => col.forEach((_, y) => {
          if (seen.has(`${x},${y}`)) return;
          const grp = B.groupAt(game.grid, x, y);
          grp.forEach(([a, b]) => seen.add(`${a},${b}`));
          if (grp.length > 1 && (!best || grp.length > best.n)) best = { x, y, n: grp.length };
        }));
        game = B.playMove(game, best.x, best.y);
      }
      if (game.won) won++;
    }
    console.log(`      round ${round}: always popping the biggest group wins ${won}%`);
    assert.ok(won > 15);
  }
});

console.log('Merge Garden');
test('merging and spawning', () => {
  const r = rng(9);
  let g = M.newGarden(r);
  g.cells.fill(0);
  g.cells[0] = 1; g.cells[1] = 1; g.cells[2] = 2;
  assert.equal(M.merge(g, 0, 2), null);
  assert.equal(M.merge(g, 0, 0), null);
  g = M.merge(g, 0, 1).garden;
  assert.deepEqual(g.cells.slice(0, 3), [0, 2, 2]);
  const full = { ...g, cells: g.cells.map(() => 1) };
  assert.equal(M.spawn(full, r), null);
});
test('a full board always has a pair, and goals keep coming', () => {
  const r = rng(11);
  let g = M.newGarden(r);
  for (let i = 0; i < 6000 && g.goal < 8; i++) {
    const s = M.spawn(g, r);
    if (s) { g = s.garden; continue; }
    const pair = M.findPair(g);
    assert.ok(pair, 'never stuck');
    g = M.merge(g, ...pair).garden;
  }
  assert.ok(g.goal >= 8);
});

console.log(`\n${passed} tests passed`);
