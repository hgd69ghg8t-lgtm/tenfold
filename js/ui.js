// App shell: home, menus, settings, Journey flow, mini-games.
import './version.js';
import * as E from './engine.js';
import * as J from './journey.js';
import { emblem, wordmark, icon, avatar, plant } from './art.js';
import { $, dialog, toast, closeDialogs } from './dom.js';
import { sound, buzz } from './sound.js';
import { load, save, settings, stats, progress, minis, NO_STATS, saveSettings, saveStats, saveProgress, saveMinis } from './store.js';
import { openTable, closeTable, table, card, backCard } from './table.js';
import { showWorlds, showMap } from './map.js';
import * as BlockPop from './blockpop.js';
import * as MergeGarden from './mergegarden.js';

const VERSION = `Tenfold v${self.TENFOLD_VERSION}`;
const screen = $('#screen');
let mini = null;

function show(name) {
  closeTable();
  mini?.unmount?.();
  mini = null;
  closeDialogs();
  document.body.dataset.screen = name;
  screen.innerHTML = '';
  screen.className = `screen ${name}`;
  screen.scrollTop = 0;
}
/** A saved match, or null if there is none worth resuming. */
function resume(key) {
  const g = load(key, null);
  return g && E.isUsable(g) && (key === 'classic' ? g.step !== 'matchOver' : Number.isInteger(g.tag?.level)) ? g : null;
}

// ---------------------------------------------------------------- home
function home() {
  show('home');
  const next = J.currentLevel(progress);
  const open = resume('level');
  const level = open && open.step !== 'matchOver' ? open.tag.level : next;
  const classic = resume('classic');
  screen.innerHTML = `
    <div class="home-top">${emblem()}<h1>${wordmark()}</h1><p>A cosy game of sets, runs and lucky wilds</p></div>
    <nav class="home-menu">
      <button class="btn main big" data-go="journey"><b>${Object.keys(progress.stars).length || open ? 'Continue' : 'Play'}</b><span>${level === null ? 'Every level won! Pick any to replay' : `Journey, level ${level + 1}`}</span></button>
      <div class="home-pair"><button class="btn big" data-go="classic"><b>Classic</b><span>${classic ? `Resume round ${classic.round}` : 'The full ten stages'}</span></button>
      <button class="btn big" data-go="minis"><b>Mini games</b><span>Pop and merge</span></button></div>
      <div class="home-pair small"><button class="btn quiet" data-go="map">${icon('map')}Worlds</button><button class="btn quiet" data-go="help">${icon('help')}How to play</button><button class="btn quiet" data-go="settings">${icon('gear')}Settings</button></div>
    </nav>
    <dl class="home-stats"><div><dt>Stars</dt><dd>${J.totalStars(progress)}</dd></div><div><dt>Classic wins</dt><dd>${stats.won}<small> of ${stats.played}</small></dd></div>
      <div><dt>Best score</dt><dd>${stats.best ?? stats.bestShort ?? '–'}</dd></div></dl>
    <p class="version">${VERSION}</p>`;
  const go = {
    journey: () => (level === null ? worlds() : openLevel(level)),
    classic: classicMenu, minis: miniMenu, map: worlds, help, settings: async () => { await settingsSheet(); if (document.body.dataset.screen === 'home') home(); },
  };
  screen.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { sound('tap'); go[b.dataset.go](); }; });
}

const segment = (name, options, value) => `<div class="segment" role="radiogroup" aria-label="${name}" data-seg="${name}">${options.map(([v, label]) => `<button role="radio" aria-checked="${v === value}" data-v="${v}">${label}</button>`).join('')}</div>`;
/** Wires .segment controls: onPick(name, rawValue). */
function wireSegments(el, onPick) {
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.segment button');
    if (!b) return;
    b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', x === b));
    onPick(b.parentElement.dataset.seg, b.dataset.v);
    sound('tap');
  });
}

// ---------------------------------------------------------------- classic
async function classicMenu() {
  const saved = resume('classic');
  const pick = await dialog({
    title: 'Classic',
    body: `<div class="field"><span>Opponents</span>${segment('foes', [['1', '1'], ['2', '2'], ['3', '3']], String(settings.foes))}</div>
      <div class="field"><span>Difficulty</span>${segment('level', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], settings.level)}</div>
      <div class="field"><span>Length</span>${segment('short', [['false', 'Ten stages'], ['true', 'Short, five']], String(settings.short))}</div>`,
    buttons: [...(saved ? [{ label: `Resume round ${saved.round}`, value: 'resume', main: true }] : []), { label: 'New game', value: 'new', main: !saved }, { label: 'Back', value: null, quiet: true }],
    onMount: (el) => wireSegments(el, (name, v) => {
      settings[name] = name === 'foes' ? Number(v) : name === 'short' ? v === 'true' : v;
      saveSettings();
    }),
  });
  if (pick === 'resume') playClassic(saved, false);
  if (pick === 'new') { await firstTime(); newClassic(!!saved); }
}
async function newClassic(ask) {
  if (ask && !await dialog({ title: 'Start a new game?', body: '<p class="center">The game you have going will be replaced.</p>', buttons: [{ label: 'New game', value: true, main: true }, { label: 'Keep it', value: false }] })) return;
  const foes = [...J.CAST].sort(() => Math.random() - 0.5).slice(0, settings.foes);
  playClassic(E.newMatch({
    players: [{ name: 'You', human: true, avatar: 'You' }, ...foes.map((name) => ({ name, avatar: name }))],
    ladder: settings.short ? E.SHORT_LADDER : E.FULL_LADDER, level: settings.level, tag: { mode: 'classic', short: settings.short },
  }), true);
}
const tableHooks = { onHelp: help, onSettings: settingsSheet };
function playClassic(state, isNew) {
  show('game');
  openTable(screen, state, {
    ...tableHooks,
    onChange: (g) => save('classic', g),
    onOver: (g) => {
      if (g.tag.counted) return;
      g.tag.counted = true;
      stats.played++;
      if (g.winner === 0) {
        const key = g.tag.short ? 'bestShort' : 'best';
        stats.won++;
        stats[key] = Math.min(stats[key] ?? Infinity, g.players[0].score);
      }
      saveStats();
      save('classic', g);
    },
    onAgain: () => newClassic(false),
    onRestart: () => newClassic(true),
    onExit: home,
  }, isNew);
}

// ---------------------------------------------------------------- journey
function worlds() {
  show('worlds');
  showWorlds(screen, { progress, onPick: worldMap, onExit: home, toast });
}
function worldMap(world) {
  show('mapview');
  showMap(screen, world, { progress, onLevel: openLevel, onExit: worlds, toast });
}
async function openLevel(index) {
  const saved = resume('level');
  if (saved && saved.tag.level === index && saved.step !== 'matchOver') { playLevel(saved, false); return; }
  const L = J.levelInfo(index);
  const gentle = (progress.losses[index] || 0) >= J.EASE_AFTER;
  const go = await dialog({
    title: `${L.boss ? 'Boss level' : 'Level'} ${L.number}`,
    body: `<div class="faces">${L.opponents.map((n) => `<span>${avatar(n)}<b>${n}</b></span>`).join('')}</div>
      <ol class="goal-list">${L.ladder.map((s) => `<li>${E.describeStage(s)}</li>`).join('')}</ol>
      <p class="center">${L.ladder.length > 1 ? 'Finish every goal, in order, before the others do.' : 'Finish the goal and play out your cards first.'}${gentle ? ' <b>The others are going easy on you.</b>' : ''}</p>`,
    buttons: [{ label: 'Play', value: true, main: true }, { label: 'Back', value: false, quiet: true }],
  });
  if (go) { await firstTime(); freshLevel(index); }
}
const freshLevel = (index) => playLevel(J.startLevel(index, { losses: progress.losses[index] || 0 }), true);
function playLevel(state, isNew) {
  const index = state.tag.level;
  show('game');
  openTable(screen, state, {
    ...tableHooks,
    levelInfo: () => ({ boss: J.levelInfo(index).boss, last: index + 1 >= J.LEVEL_COUNT }),
    onChange: (g) => save('level', g),
    onOver: (g) => {
      if (g.tag.counted) return;
      g.tag.counted = true;
      const before = J.WORLDS.map((_, w) => J.worldOpen(progress, w));
      const n = J.starCount(g);
      if (n) {
        progress.stars[index] = Math.max(n, progress.stars[index] || 0);
        delete progress.losses[index];
      } else progress.losses[index] = (progress.losses[index] || 0) + 1;
      saveProgress();
      save('level', g);
      const opened = J.WORLDS.find((_, w) => !before[w] && J.worldOpen(progress, w));
      if (opened) setTimeout(() => toast(`New world open: ${opened.name}!`, 4000), 900);
    },
    onLevelPick: (pick) => {
      save('level', null);
      const next = index + 1;
      if (pick === 'again') freshLevel(index);
      else if (pick === 'bonus') playMini('blockpop', () => worldMap(Math.floor(index / J.LEVELS_PER_WORLD)));
      else {
        const world = Math.floor((pick === 'next' && J.levelOpen(progress, next) ? next : index) / J.LEVELS_PER_WORLD);
        worldMap(world);
        if (pick === 'next' && J.levelOpen(progress, next)) openLevel(next);
      }
    },
    onRestart: () => freshLevel(index),
    onExit: () => worldMap(Math.floor(index / J.LEVELS_PER_WORLD)),
  }, isNew);
}

// ---------------------------------------------------------------- mini games
async function miniMenu() {
  const pick = await dialog({
    title: 'Mini games',
    body: `<div class="mini-list"><button data-m="blockpop"><span class="mini-pic pops"><i class="coral"></i><i class="coral"></i><i class="mint"></i><i class="violet"></i><i class="coral"></i><i class="amber"></i></span><b>Block Pop</b><span>Clear big groups of blocks. Best: ${minis.blockpop.toLocaleString()}</span></button>
      <button data-m="garden"><span class="mini-pic">${plant(9)}</span><b>Merge Garden</b><span>Join pairs, grow trees. Best: ${minis.garden.toLocaleString()}</span></button></div>`,
    buttons: [{ label: 'Back', value: null, quiet: true }],
    onMount: (el, close) => el.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => close(b.dataset.m); }),
  });
  if (pick) playMini(pick, home);
}
function playMini(name, exit) {
  show(`mini ${name}`);
  mini = (name === 'blockpop' ? BlockPop : MergeGarden).mount({
    root: screen, sound, buzz, dialog, toast, exit,
    best: (score) => {
      if (score > minis[name]) { minis[name] = score; saveMinis(); }
      return minis[name];
    },
    load: () => load('gardenState', null),
    save: (g) => save('gardenState', g),
  });
}

// ---------------------------------------------------------------- help and settings
/** A four-card walk-through. Shown once before the first game, and from How to play. */
function tutorial() {
  const c = (kind, n, colour) => card(E.CARDS.find((k) => k.kind === kind && (kind !== 'num' || (k.n === n && k.c === colour))).id, { cls: 'mini' });
  const row = (...list) => `<div class="group">${list.join('')}</div>`;
  const steps = [
    ['Collect your goal', `${row(c('num', 7, 'coral'), c('num', 7, 'mint'), c('num', 7, 'violet'))}`, 'Your goal sits above your hand, like <b>Set of 3</b>: three cards with the same number.'],
    ['Start by drawing', `${row(backCard('mini'))}<i class="tut-or">or</i>${row(c('num', 4, 'amber'))}`, 'Every turn, tap the <b>deck</b> for a surprise or the <b>discard pile</b> for the card you can see.'],
    ['Lay down, then add on', `${row(c('num', 4, 'amber'), c('num', 5, 'mint'), c('num', 6, 'coral'))}<i class="tut-or">+</i>${row(c('num', 7, 'violet'))}`, 'When <b>Lay down</b> lights up, tap it. After that, tap a spare card and then any glowing group to add it.'],
    ['Discard to finish', `${row(c('num', 12, 'mint'))}<i class="tut-or">&rarr;</i>${row(c('skip'))}${row(c('wild'))}`, 'End each turn by tapping a card, then <b>Discard</b>. Empty your hand first to win. A <b>Wild</b> is any card; a <b>Skip</b> makes someone miss a turn.'],
  ];
  save('tutorialSeen', true);
  return dialog({
    title: 'Quick tutorial',
    cls: 'tut',
    body: '<div class="tut-step" aria-live="polite"></div><div class="tut-dots" aria-hidden="true"></div>',
    onMount: (el, close) => {
      let i = 0;
      const bar = el.querySelector('.sheet-buttons');
      const draw = () => {
        const [head, art, text] = steps[i];
        el.querySelector('.tut-step').innerHTML = `<h3>${i + 1}. ${head}</h3><div class="tut-art">${art}</div><p>${text}</p>`;
        el.querySelector('.tut-dots').innerHTML = steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
        const last = i === steps.length - 1;
        bar.innerHTML = `<button class="btn main" data-t="next">${last ? 'Let’s play' : 'Next'}</button><button class="btn quiet" data-t="${i ? 'back' : 'skip'}">${i ? 'Back' : 'Skip tutorial'}</button>`;
      };
      bar.addEventListener('click', (e) => {
        const t = e.target.closest('[data-t]')?.dataset.t;
        if (!t) return;
        sound('tap');
        if (t === 'skip' || (t === 'next' && i === steps.length - 1)) { close(true); return; }
        i += t === 'next' ? 1 : -1;
        draw();
      });
      draw();
    },
  });
}
/** Runs the tutorial before somebody's very first game. */
const firstTime = async () => { if (!load('tutorialSeen', false)) await tutorial(); };
function help() {
  const c = (kind, n, colour) => card(E.CARDS.find((k) => k.kind === kind && (kind !== 'num' || (k.n === n && k.c === colour))).id, { cls: 'mini' });
  const row = (...list) => `<div class="group">${list.join('')}</div>`;
  return dialog({
    title: 'How to play',
    cls: 'help',
    body: `<p>Collect the cards your goal asks for, lay them down, then be first to empty your hand.</p>
      <h3>On your turn</h3><ol><li><b>Draw</b> one card: tap the deck or the discard pile.</li><li><b>Lay down</b> when you have your goal. The button lights up for you.</li>
      <li><b>Add cards</b> to any group on the table once you’ve laid down. Tap your card, then a glowing group.</li><li><b>Discard</b> one card to finish.</li></ol>
      <h3>Groups</h3>
      <div class="help-row">${row(c('num', 7, 'coral'), c('num', 7, 'mint'), c('num', 7, 'violet'))}<p><b>Set</b>: the same number</p></div>
      <div class="help-row">${row(c('num', 4, 'amber'), c('num', 5, 'mint'), c('num', 6, 'coral'), c('num', 7, 'violet'))}<p><b>Run</b>: numbers in order, any colours</p></div>
      <div class="help-row">${row(c('num', 2, 'violet'), c('num', 5, 'violet'), c('num', 9, 'violet'))}<p><b>One colour</b>: any numbers</p></div>
      <h3>Special cards</h3>
      <div class="help-row">${row(c('wild'))}<p><b>Wild</b> stands in for any card. Each group needs at least one ordinary card.</p></div>
      <div class="help-row">${row(c('skip'))}<p><b>Skip</b>: discard it and an opponent misses a turn.</p></div>
      <h3>End of a round</h3><p>The round ends when someone runs out of cards. Everyone who laid down moves to their next goal; everyone else tries the same one again. Cards left in your hand cost points: 5 for 1 to 9, 10 for 10 to 12, 15 for a Skip and 25 for a Wild. Low scores are good.</p>
      <p>First to finish every goal wins. If two players finish together, the lower score wins.</p>
      <h3>Journey stars</h3><p>One star for winning, one for playing your very last card, and one for finishing before anyone else does. You can replay any level, any time.</p>`,
    buttons: [{ label: 'Got it', value: true, main: true }, { label: 'Show the quick tutorial', value: 'tutorial', quiet: true }],
  }).then((v) => (v === 'tutorial' ? tutorial() : v));
}
async function settingsSheet() {
  const onOff = [['true', 'On'], ['false', 'Off']];
  const pick = await dialog({
    title: 'Settings',
    body: `<div class="field"><span>Sound</span>${segment('sound', onOff, String(settings.sound))}</div>
      <div class="field"><span>Vibration</span>${segment('buzz', onOff, String(settings.buzz))}</div>
      <div class="field"><span>Speed</span>${segment('speed', [['normal', 'Normal'], ['fast', 'Fast']], settings.speed)}</div>
      <div class="field"><span>Sort cards by</span>${segment('sort', [['number', 'Number'], ['colour', 'Colour']], settings.sort)}</div>
      <div class="field"><span>Short Classic game</span>${segment('short', onOff, String(settings.short))}</div>
      <p class="version">${VERSION}</p>`,
    buttons: [{ label: 'Done', value: null, main: true }, { label: 'Reset stats', value: 'reset', quiet: true }],
    onMount: (el) => wireSegments(el, (name, v) => { settings[name] = v === 'true' ? true : v === 'false' ? false : v; saveSettings(); }),
  });
  if (pick !== 'reset') return;
  const what = await dialog({
    title: 'Reset stats?',
    body: '<p class="center">This can’t be undone.</p>',
    buttons: [{ label: 'Keep everything', value: null, main: true }, { label: 'Reset Classic wins and best scores', value: 'stats' }, { label: 'Reset those and all Journey stars', value: 'all' }],
  });
  if (!what) return;
  Object.assign(stats, NO_STATS);
  Object.assign(minis, { blockpop: 0, garden: 0 });
  saveStats();
  saveMinis();
  if (what === 'all') {
    progress.stars = {};
    progress.losses = {};
    saveProgress();
    save('level', null);
  }
  toast('Done, a fresh start');
}

// ---------------------------------------------------------------- start
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault()); // iOS pinch
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}
if (new URLSearchParams(location.search).has('debug')) {
  window.tenfold = { E, J, table, progress, saveProgress, home, worlds, worldMap, freshLevel, playMini, get mini() { return mini; } };
}
home();
