// Journey mode data: worlds, 120 generated levels, stars. Pure logic, no DOM.
import { set, run, colour, newMatch, random } from './engine.js';

export const LEVELS_PER_WORLD = 30;

/** `need` = total stars that open the world. One star a level is always enough. */
export const WORLDS = [
  { id: 'coast', name: 'Kōwhai Coast', blurb: 'Golden blossom and slow tides', need: 0 },
  { id: 'hollow', name: 'Glow-worm Hollow', blurb: 'Tall ferns and tiny lights', need: 25 },
  { id: 'harbour', name: 'Lantern Harbour', blurb: 'Little boats at dusk', need: 55 },
  { id: 'peaks', name: 'Cloud Peaks', blurb: 'Clear air above the weather', need: 85 },
];
export const LEVEL_COUNT = WORLDS.length * LEVELS_PER_WORLD;

/** Goals grouped by how hard they are to collect. */
const TIERS = [
  [[set(3)], [run(3)], [colour(3)]],
  [[run(4)], [colour(4)], [set(2), set(2)]],
  [[run(5)], [colour(5)], [set(3), set(2)], [set(2), run(3)]],
  [[set(3), run(3)], [set(4)], [run(6)], [colour(6)], [set(3), set(3)]],
  [[set(3), run(4)], [run(7)], [set(4), run(3)], [set(4), set(3)], [colour(7)]],
  [[set(4), run(4)], [run(8)], [set(4), set(4)], [set(3), run(5)], [set(5), set(2)]],
  [[run(9)], [set(5), set(3)], [set(4), run(5)], [colour(8)]],
];

export const CAST = ['Pip', 'Moss', 'Biscuit', 'Juno', 'Olive', 'Rusty', 'Dot', 'Tui'];

/** Everything about level `index` (0-based). Same answer every time. */
export function levelInfo(index) {
  const world = Math.floor(index / LEVELS_PER_WORLD);
  const inWorld = index % LEVELS_PER_WORLD;
  const boss = (inWorld + 1) % 5 === 0;
  const rng = { seed: 7919 * (index + 3) };
  const pick = (list) => list[Math.floor(random(rng) * list.length)];

  // Each world starts a touch easier than the last one ended.
  const ramp = world * 1.35 + (inWorld / LEVELS_PER_WORLD) * 1.9;
  let goals = index < 3 ? 1 : boss ? (index < 10 ? 2 : 3) : pick([1, 2, 2, index > 40 ? 3 : 2]);
  if (index >= 60 && !boss) goals = Math.min(goals, 2); // late goals are long; keep levels short
  const top = Math.min(TIERS.length - 1, Math.round(ramp + (boss ? 0.6 : 0)));
  const ladder = [];
  for (let g = 0; g < goals; g++) {
    const tier = TIERS[Math.max(0, top - (goals - 1 - g))];
    const fresh = tier.filter((s) => !ladder.some((x) => JSON.stringify(x) === JSON.stringify(s)));
    ladder.push(index === g && index < 3 ? TIERS[0][index] : pick(fresh.length ? fresh : tier));
  }
  if (index < 3) ladder[0] = TIERS[0][index];

  const opponents = index < 4 ? 1 : boss ? Math.min(3, 2 + (world > 1)) : 1 + Math.floor(random(rng) * Math.min(3, 1.6 + world * 0.6));
  // Casual-friendly: clever opponents only turn up at the bosses of the last two worlds.
  const level = boss ? (world >= 2 ? 'hard' : index < 14 ? 'easy' : 'normal') : index < 50 ? 'easy' : 'normal';
  const largest = Math.max(...ladder.map((s) => s.reduce((n, g) => n + g.size, 0)));
  const handSize = Math.min(10, Math.max(world === 0 ? 8 : world === 1 ? 9 : 10, largest + 1));

  const cast = [...CAST];
  const foes = Array.from({ length: opponents }, () => cast.splice(Math.floor(random(rng) * cast.length), 1)[0]);
  return { index, number: index + 1, world, inWorld, boss, ladder, opponents: foes, level, handSize };
}

/** After this many losses in a row on a level, its opponents ease off. */
export const EASE_AFTER = 3;

export function startLevel(index, { seed, losses = 0 } = {}) {
  const info = levelInfo(index);
  const level = losses < EASE_AFTER ? info.level : info.level === 'hard' && losses < EASE_AFTER * 2 ? 'normal' : 'easy';
  return newMatch({
    players: [{ name: 'You', human: true, avatar: 'You' }, ...info.opponents.map((name) => ({ name, avatar: name }))],
    ladder: info.ladder, handSize: info.handSize, level, tag: { mode: 'journey', level: index }, seed,
  });
}

/** Star checklist for a finished level, from the point of view of `player`. */
export function starChecks(state, player = 0) {
  const won = state.winner === player;
  return [
    { label: 'Win the level', got: won },
    { label: 'Play your very last card', got: won && state.result.out === player },
    { label: 'Finish before anyone else does', got: won && state.players.every((p, i) => i === player || p.rung < state.ladder.length) },
  ];
}
export const starCount = (state, player = 0) => starChecks(state, player).filter((c) => c.got).length;

// Progress is { stars: { [levelIndex]: 1..3 } }.
export const totalStars = (progress) => Object.values(progress.stars).reduce((a, b) => a + b, 0);
export function worldStars(progress, world) {
  let sum = 0;
  for (let i = 0; i < LEVELS_PER_WORLD; i++) sum += progress.stars[world * LEVELS_PER_WORLD + i] || 0;
  return sum;
}
export const worldOpen = (progress, world) => totalStars(progress) >= WORLDS[world].need;
export function levelOpen(progress, index) {
  const world = Math.floor(index / LEVELS_PER_WORLD);
  return worldOpen(progress, world) && (index % LEVELS_PER_WORLD === 0 || !!progress.stars[index - 1]);
}
/** The level the Play button should offer: the first open one without stars. */
export function currentLevel(progress) {
  for (let i = 0; i < LEVEL_COUNT; i++) if (!progress.stars[i] && levelOpen(progress, i)) return i;
  return null;
}
