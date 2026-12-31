// Merge Garden: join two matching plants to grow the next one.
// The rules at the top are pure (tested in Node); mount() below is the screen.
import { icon, plant, PLANTS } from './art.js';

export const COLS = 5;
export const ROWS = 5;
const TOP = PLANTS.length; // tiers are 1..TOP

export const targetTier = (goal) => Math.min(TOP, 3 + goal);
/** The seed packet improves with the goal, so later goals don't need hundreds of taps. */
export const baseTier = (goal) => Math.max(1, targetTier(goal) - 5);

/** cells: tier in each square, 0 = empty. */
export function newGarden(rnd = Math.random) {
  const cells = new Array(COLS * ROWS).fill(0);
  for (let i = 0; i < 6; i++) cells[Math.floor(rnd() * cells.length)] = 1;
  return { cells, goal: 1, score: 0 };
}
export function spawn(garden, rnd = Math.random) {
  const free = garden.cells.map((_, i) => i).filter((i) => !garden.cells[i]);
  if (!free.length) return null;
  const at = free[Math.floor(rnd() * free.length)];
  const cells = [...garden.cells];
  cells[at] = baseTier(garden.goal) + (rnd() < 0.2 ? 1 : 0);
  return { garden: { ...garden, cells }, at };
}
/** Move the plant at `from` onto its match at `to`; null if they don't match. */
export function merge(garden, from, to) {
  const tier = garden.cells[from];
  if (from === to || !tier || tier !== garden.cells[to] || tier >= TOP) return null;
  let cells = [...garden.cells];
  cells[from] = 0;
  cells[to] = tier + 1;
  let { goal } = garden;
  let score = garden.score + 5 * 2 ** tier;
  const done = tier + 1 >= targetTier(goal);
  if (done) {
    // The finished plant is picked, and anything too small for the next goal grows up.
    cells[to] = 0;
    score += 100 * goal;
    goal++;
    cells = cells.map((t) => (t ? Math.max(t, baseTier(goal)) : 0));
  }
  return { garden: { ...garden, cells, goal, score }, tier: tier + 1, done };
}
export function relocate(garden, from, to) {
  const cells = [...garden.cells];
  [cells[from], cells[to]] = [cells[to], cells[from]];
  return { ...garden, cells };
}
export function findPair(garden) {
  for (let i = 0; i < garden.cells.length; i++) {
    const j = garden.cells[i] ? garden.cells.indexOf(garden.cells[i], i + 1) : -1;
    if (j > 0) return [i, j];
  }
  return null;
}
const usable = (g) => g && Array.isArray(g.cells) && g.cells.length === COLS * ROWS && g.goal >= 1
  && g.cells.every((t) => Number.isInteger(t) && t >= 0 && t < targetTier(g.goal));

/** ctx: { root, sound, buzz, best(score?), load(), save(garden), dialog, toast, exit } */
export function mount(ctx) {
  const saved = ctx.load();
  let garden = usable(saved) ? saved : newGarden();
  let picked = null;
  const { root } = ctx;
  root.innerHTML = `
    <header class="bar"><button class="round-btn" data-exit aria-label="Back">${icon('back')}</button>
      <h1>Merge Garden</h1><span class="best-chip">Best <b data-best></b></span></header>
    <div class="garden-goal"><span class="plant-pic" data-goal-pic></span><div><span data-goal-no></span><b data-goal-name></b></div>
      <div class="garden-score"><b data-score></b><span>Points</span></div></div>
    <div class="garden-board" style="--cols:${COLS}"></div>
    <button class="btn main seed-btn" data-spawn><span class="plant-pic" data-seed-pic></span>Plant a seed</button>
    <div class="garden-foot"><button class="btn quiet" data-fresh>New garden</button><button class="btn quiet" data-help>Growing chart</button></div>
    <p class="mini-tip">Drag a plant onto its twin, or tap one then the other.</p>`;
  const $ = (s) => root.querySelector(s);
  const board = $('.garden-board');
  board.innerHTML = garden.cells.map((_, i) => `<button class="plot" data-i="${i}"></button>`).join('');
  const plots = [...board.children];

  function render(popAt = null, fresh = null) {
    plots.forEach((el, i) => {
      const t = garden.cells[i];
      if (el.dataset.tier !== String(t)) { el.dataset.tier = t; el.innerHTML = t ? `<span class="plant-pic">${plant(t)}</span>` : ''; }
      el.setAttribute('aria-label', t ? PLANTS[t - 1] : 'Empty soil');
      el.classList.toggle('picked', i === picked);
      el.classList.toggle('twin', picked !== null && i !== picked && t > 0 && t === garden.cells[picked]);
      el.classList.remove('grew', 'sprang');
    });
    void board.offsetWidth;
    if (popAt !== null) plots[popAt].classList.add('grew');
    if (fresh !== null) plots[fresh].classList.add('sprang');
    const target = targetTier(garden.goal);
    $('[data-best]').textContent = ctx.best().toLocaleString();
    $('[data-goal-pic]').innerHTML = plant(target);
    $('[data-goal-no]').textContent = `Goal ${garden.goal}: grow a`;
    $('[data-goal-name]').textContent = PLANTS[target - 1];
    $('[data-score]').textContent = garden.score.toLocaleString();
    $('[data-seed-pic]').innerHTML = plant(baseTier(garden.goal));
  }
  function commit(next) { garden = next; ctx.save(garden); ctx.best(garden.score); }

  function join(from, to) {
    const res = merge(garden, from, to);
    if (!res) return false;
    commit(res.garden);
    picked = null;
    render(to);
    ctx.sound(res.done ? 'win' : 'merge', res.tier);
    ctx.buzz(res.done ? 30 : 10);
    if (res.done) ctx.toast(`${PLANTS[res.tier - 1]} grown! Next: ${PLANTS[targetTier(garden.goal) - 1].toLowerCase()}`);
    return true;
  }
  function tap(i) {
    const t = garden.cells[i];
    if (picked === null) { if (t) picked = i; } else if (picked === i) picked = null;
    else if (join(picked, i)) return;
    else if (t) picked = i;
    else { commit(relocate(garden, picked, i)); picked = null; }
    ctx.sound('tap');
    render();
  }

  let drag = null;
  board.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.plot');
    if (!el || drag || !garden.cells[el.dataset.i]) return;
    drag = { from: Number(el.dataset.i), id: e.pointerId, x: e.clientX, y: e.clientY, pic: el.firstElementChild, moved: false };
  });
  const move = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    if (!drag.moved) { drag.moved = true; picked = drag.from; render(); drag.pic.classList.add('dragging'); }
    drag.pic.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`;
  };
  let swallowClick = false;
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { from, moved, pic } = drag;
    drag = null;
    if (!moved) return;
    pic.classList.remove('dragging');
    pic.style.transform = '';
    picked = null;
    swallowClick = true;
    setTimeout(() => { swallowClick = false; }, 60);
    const to = e.type === 'pointerup' ? document.elementFromPoint(e.clientX, e.clientY)?.closest('.plot') : null;
    const i = to ? Number(to.dataset.i) : from;
    if (i !== from && !join(from, i)) commit(relocate(garden, from, i));
    if (i === from || garden.cells[i]) render();
  };
  board.addEventListener('click', (e) => {
    const el = e.target.closest('.plot');
    if (el && !swallowClick) tap(Number(el.dataset.i));
  });
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', drop);

  $('[data-spawn]').onclick = () => {
    const res = spawn(garden);
    if (!res) { ctx.toast('The garden is full. Join a pair to make room'); picked = findPair(garden)[0]; render(); return; }
    commit(res.garden);
    picked = null;
    ctx.sound('card');
    ctx.buzz(6);
    render(null, res.at);
  };
  $('[data-fresh]').onclick = async () => {
    const ok = await ctx.dialog({ title: 'Start a new garden?', body: '<p class="center">Your best score is kept. The plants here are cleared.</p>',
      buttons: [{ label: 'New garden', value: true, main: true }, { label: 'Keep growing', value: false }] });
    if (ok) { picked = null; commit(newGarden()); render(); }
  };
  $('[data-help]').onclick = () => ctx.dialog({ title: 'Growing chart',
    body: `<ol class="plant-chart">${PLANTS.map((name, i) => `<li><span class="plant-pic">${plant(i + 1)}</span>${name}</li>`).join('')}</ol>`,
    buttons: [{ label: 'Got it', value: true, main: true }] });
  $('[data-exit]').onclick = ctx.exit;
  render();
  return {
    get garden() { return garden; },
    unmount() {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
    },
  };
}
