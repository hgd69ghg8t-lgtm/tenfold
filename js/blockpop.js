// Block Pop: tap groups of two or more matching blocks before your moves run out.
// The rules at the top are pure (tested in Node); mount() below is the screen.
import { suitGlyph, icon } from './art.js';

export const COLS = 8;
export const ROWS = 9;
const KINDS = ['coral', 'amber', 'mint', 'violet'];

/** Grids are columns of values, bottom block first; short columns are normal. */
export function groupAt(grid, x, y) {
  const kind = grid[x]?.[y];
  if (kind === undefined) return [];
  const seen = new Set([`${x},${y}`]);
  const group = [[x, y]];
  for (const [cx, cy] of group) {
    for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
      const key = `${nx},${ny}`;
      if (grid[nx]?.[ny] === kind && !seen.has(key)) { seen.add(key); group.push([nx, ny]); }
    }
  }
  return group;
}
/** Take cells out; what is above falls, and empty columns close up. */
export function removeCells(grid, cells) {
  const gone = new Set(cells.map(([x, y]) => `${x},${y}`));
  return grid.map((col, x) => col.filter((_, y) => !gone.has(`${x},${y}`))).filter((col) => col.length);
}
export function pop(grid, x, y) {
  const group = groupAt(grid, x, y);
  return group.length < 2 ? null : { grid: removeCells(grid, group), cleared: group.length };
}
export const points = (n) => n * (n - 1) * 5;
export const hasMoves = (grid) => grid.some((col, x) => col.some((_, y) => groupAt(grid, x, y).length > 1));

export const targetFor = (round) => 500 + Math.min(round - 1, 12) * 50;
export function newRound(round = 1, total = 0, rnd = Math.random) {
  let grid;
  do {
    grid = Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => Math.floor(rnd() * KINDS.length)));
  } while (!hasMoves(grid));
  return { round, total, score: 0, moves: 12, target: targetFor(round), grid, over: false, won: false };
}
/** Returns the next game, or null when that block can't be popped. Spare moves are worth 20 each. */
export function playMove(game, x, y) {
  const res = game.over ? null : pop(game.grid, x, y);
  if (!res) return null;
  const gained = points(res.cleared);
  const g = { ...game, grid: res.grid, moves: game.moves - 1, score: game.score + gained, total: game.total + gained };
  g.won = g.score >= g.target;
  g.over = g.won || g.moves === 0 || !hasMoves(g.grid);
  if (g.won) g.total += g.moves * 20;
  return g;
}

/** ctx: { root, sound, buzz, best(score?) -> best, dialog, exit } */
export function mount(ctx) {
  let game;
  let ids; // same shape as game.grid, holding block element ids
  let nextId = 0;
  let locked = false;
  const { root } = ctx;
  root.innerHTML = `
    <header class="bar"><button class="round-btn" data-exit aria-label="Back">${icon('back')}</button>
      <h1>Block Pop</h1><span class="best-chip">Best <b data-best></b></span></header>
    <div class="mini-stats"><div><b data-round></b><span>Round</span></div><div class="wide"><b data-score></b><span data-target></span>
      <i class="meter"><i data-meter></i></i></div><div><b data-moves></b><span>Moves</span></div></div>
    <div class="pop-wrap"><div class="pop-board" role="group" aria-label="Blocks" style="--cols:${COLS};--rows:${ROWS}"></div></div>
    <p class="mini-tip">Tap two or more matching blocks that touch. Bigger groups score much more.</p>`;
  const $ = (s) => root.querySelector(s);
  const board = $('.pop-board');
  const els = new Map();
  $('[data-exit]').onclick = ctx.exit;

  function stats() {
    $('[data-best]').textContent = ctx.best().toLocaleString();
    $('[data-round]').textContent = game.round;
    $('[data-score]').textContent = game.score;
    $('[data-target]').textContent = `Goal ${game.target}`;
    $('[data-moves]').textContent = game.moves;
    $('[data-meter]').style.transform = `scaleX(${Math.min(1, game.score / game.target)})`;
  }
  function place() {
    const off = (COLS - ids.length) / 2; // keep the pile centred as columns close up
    ids.forEach((col, x) => col.forEach((id, y) => {
      const el = els.get(id);
      el.style.setProperty('--x', x + off);
      el.style.setProperty('--y', ROWS - 1 - y);
    }));
  }
  function start(round, total) {
    game = newRound(round, total);
    board.innerHTML = '';
    els.clear();
    ids = game.grid.map((col, x) => col.map((kind, y) => {
      const id = nextId++;
      const el = document.createElement('button');
      el.className = `block ${KINDS[kind]}`;
      el.dataset.id = id;
      el.setAttribute('aria-label', `${KINDS[kind]} block`);
      el.innerHTML = suitGlyph(KINDS[kind]);
      el.style.animationDelay = `${(x + (ROWS - y)) * 12}ms`;
      els.set(id, el);
      board.append(el);
      return id;
    }));
    locked = false;
    place();
    stats();
  }
  const locate = (id) => {
    for (let x = 0; x < ids.length; x++) { const y = ids[x].indexOf(id); if (y >= 0) return [x, y]; }
    return null;
  };
  board.addEventListener('click', (e) => {
    const el = e.target.closest('.block');
    const at = el && locate(Number(el.dataset.id));
    if (!at || locked) return;
    const group = groupAt(game.grid, ...at);
    const next = playMove(game, ...at);
    if (!next) { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); return; }
    const gained = points(group.length);
    for (const [x, y] of group) {
      const gone = els.get(ids[x][y]);
      els.delete(ids[x][y]);
      gone.classList.add('gone');
      setTimeout(() => gone.remove(), 220);
    }
    const float = document.createElement('span');
    float.className = 'float-score';
    float.textContent = `+${gained}`;
    float.style.left = `${el.offsetLeft + el.offsetWidth / 2}px`;
    float.style.top = `${el.offsetTop}px`;
    board.append(float);
    setTimeout(() => float.remove(), 900);
    ids = removeCells(ids, group);
    game = next;
    ctx.sound(group.length > 5 ? 'lay' : 'pop', group.length);
    ctx.buzz(group.length > 5 ? 20 : 8);
    place();
    stats();
    if (game.over) finish();
  });
  async function finish() {
    locked = true;
    const record = game.total > ctx.best();
    ctx.best(game.total);
    await new Promise((r) => setTimeout(r, 650));
    if (!root.isConnected || !root.contains(board)) return;
    stats();
    ctx.sound(game.won ? 'win' : 'lose');
    const pick = await ctx.dialog({
      title: game.won ? `Round ${game.round} cleared!` : 'So close!',
      body: `<p class="big-number">${game.total.toLocaleString()}<span>points so far</span></p>
        <p class="center">${game.won ? `${game.moves} spare ${game.moves === 1 ? 'move' : 'moves'} added ${game.moves * 20} points.` : `You needed ${game.target - game.score} more this round. Try again as often as you like.`}${record ? ' <b>New best score!</b>' : ''}</p>`,
      buttons: [{ label: game.won ? 'Next round' : 'Play again', value: 'go', main: true }, { label: 'Leave', value: 'exit' }],
    });
    if (pick === 'go') start(game.won ? game.round + 1 : 1, game.won ? game.total : 0);
    else ctx.exit();
  }
  start(1, 0);
  return { get game() { return game; } };
}
