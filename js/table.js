// The card table: draws a match, takes taps, runs the computer players.
import * as E from './engine.js';
import { findArrangements, partition } from './solver.js';
import { nextAction } from './ai.js';
import { avatar, icon, suitGlyph, cardBack, wildArt, skipArt, fanMeter } from './art.js';
import { $, $$, wait, calm, dialog, toast, confetti } from './dom.js';
import { sound, buzz } from './sound.js';
import { settings, saveSettings } from './store.js';
import { starChecks } from './journey.js';

const { CARDS, isWild, isSkip } = E;
const ME = 0;
let G = null; // the match
let host; // screen callbacks
let root;
let picked = new Set();
let hint = null;
let busy = false;
let fresh = null; // the card just drawn
let epoch = 0; // bumping this stops any running computer turn
let banner = '';

const fast = () => settings.speed === 'fast';
const pace = () => (fast() ? 260 : 750);
const flight = () => (calm() ? 0 : fast() ? 170 : 320);
const journey = () => G.tag?.mode === 'journey';
const word = () => (journey() ? 'Goal' : 'Stage');
const myTurn = () => G.turn === ME && (G.step === 'draw' || G.step === 'play');
const nameOf = (i) => (i === ME ? 'You' : G.players[i].name);
/** verb('win', i): "You win" / "Moss wins" */
const says = (i, verb, others = `${verb}s`) => `${nameOf(i)} ${i === ME ? verb : others}`;

// ---------------------------------------------------------------- cards
function cardLabel(id) {
  const k = CARDS[id];
  return k.kind === 'num' ? `${k.c} ${k.n}` : k.kind === 'wild' ? 'Wild' : 'Skip';
}
/** `as` is the number a wild stands for in a run or set. */
function card(id, { tag = 'span', cls = '', as = null } = {}) {
  const k = CARDS[id];
  const attrs = `data-id="${id}" ${tag === 'button' ? `aria-label="${cardLabel(id)}"` : ''}`;
  if (k.kind === 'num') return `<${tag} class="card ${k.c} ${k.n > 9 ? 'two' : ''} ${cls}" ${attrs}><b>${k.n}</b><i class="hem">${suitGlyph(k.c)}</i></${tag}>`;
  if (k.kind === 'wild') return `<${tag} class="card wild ${as !== null ? 'as' : ''} ${as > 9 ? 'two' : ''} ${cls}" ${attrs}>${as !== null ? `<b>${as}</b>` : ''}${wildArt()}<em>Wild</em></${tag}>`;
  return `<${tag} class="card skip ${cls}" ${attrs}>${skipArt()}<em>Skip</em></${tag}>`;
}
const backCard = (cls = '') => `<span class="card back ${cls}">${cardBack()}</span>`;
function groupCards(g) {
  return g.cards.map((id, i) => card(id, { cls: 'mini', as: isWild(id) ? (g.type === 'run' ? g.start + i : g.type === 'set' ? g.n : '') : null })).join('');
}
function groupName(g) {
  if (g.type === 'set') return `Set of ${g.n}s`;
  if (g.type === 'run') return `Run ${g.start} to ${g.start + g.cards.length - 1}`;
  return `All ${g.c}`;
}
function sorted(ids) {
  const rank = { coral: 0, amber: 1, mint: 2, violet: 3 };
  const key = (id) => {
    const k = CARDS[id];
    if (k.kind !== 'num') return (k.kind === 'wild' ? 9000 : 9900) + id / 200;
    return settings.sort === 'colour' ? rank[k.c] * 100 + k.n : k.n * 100 + rank[k.c];
  };
  return [...ids].sort((a, b) => key(a) - key(b));
}

// ---------------------------------------------------------------- drawing the table
function progressText(i) {
  // Players move up the moment a round ends; the table still shows what they just played.
  const rung = G.result ? G.result.rows[i].from : G.players[i].rung;
  return `${word()} ${Math.min(rung + 1, G.ladder.length)}${journey() ? `/${G.ladder.length}` : ''}`;
}
function prompt() {
  if (banner) return banner;
  if (hint) return hint.text;
  if (G.step === 'roundOver' || G.step === 'matchOver') return 'Round over';
  if (!myTurn()) return `${G.players[G.turn].name} is thinking…`;
  if (G.step === 'draw') return E.canTakeDiscard(G) ? 'Your turn: draw a card' : 'Your turn: draw from the deck';
  const me = G.players[ME];
  if (!me.laid) return canLay() ? 'You’ve got it! Tap Lay down' : 'Pick a card to discard';
  if (picked.size && G.groups.some((_, i) => fits(i))) return 'Tap a glowing group, or discard';
  return 'Add to a group, or discard';
}
const fits = (gi) => G.step === 'play' && myTurn() && G.players[ME].laid && picked.size > 0 && !!E.planHit(G.groups[gi], [...picked]);
let layCache = { key: '', lists: [] };
function arrangements() {
  const { hand } = G.players[ME];
  const key = `${G.round}|${G.players[ME].rung}|${hand.join()}|${G.groups.map((g) => g.cards.length).join()}`;
  if (layCache.key !== key) layCache = { key, lists: findArrangements(hand, E.stageOf(G, ME), G.groups) };
  return layCache.lists;
}
const canLay = () => myTurn() && G.step === 'play' && !G.players[ME].laid && arrangements().length > 0;

function render() {
  const foes = G.players.map((p, i) => ({ p, i })).filter(({ i }) => i !== ME);
  $('[data-title]', root).textContent = journey() ? `Level ${G.tag.level + 1}` : `Round ${G.round}`;
  $('.foes', root).innerHTML = foes.map(({ p, i }) => `<button class="foe ${G.turn === i ? 'active' : ''} ${p.laid ? 'laid' : ''} ${p.skipped ? 'skipped' : ''}" data-p="${i}"
      aria-label="${p.name}, ${progressText(i)}, ${p.hand.length} cards${p.laid ? ', has laid down' : ''}${p.skipped ? ', misses next turn' : ''}">
      <span class="face-wrap" data-anchor="${i}">${avatar(p.avatar)}${p.laid ? `<i class="tick">${icon('check')}</i>` : ''}</span>
      <span class="foe-text"><b>${p.name}</b><span>${p.skipped ? 'Skipped' : progressText(i)}</span></span>
      <span class="count" title="Cards in hand">${p.hand.length}</span></button>`).join('');

  const top = G.discard.at(-1);
  $('.pile.deck', root).innerHTML = `${G.deck.length > 1 ? backCard('under') : ''}${G.deck.length ? backCard() : '<span class="card empty"></span>'}<span class="pile-tag">Deck</span>`;
  $('.pile.disc', root).innerHTML = `${G.discard.length > 1 ? card(G.discard.at(-2), { cls: 'under' }).replace('data-id', 'data-old') : ''}${top === undefined ? '<span class="card empty"></span>' : card(top)}<span class="pile-tag">Discard</span>`;

  $('.zones', root).innerHTML = G.players.map((p, i) => {
    const mine = G.groups.map((g, gi) => ({ g, gi })).filter(({ g }) => g.owner === i);
    const slots = mine.length
      ? mine.map(({ g, gi }) => `<button class="group" data-g="${gi}" aria-label="${nameOf(i)}: ${groupName(g)}, ${g.cards.length} cards">${groupCards(g)}</button>`).join('')
      : E.stageOf(G, i).map((g) => `<span class="slot">${E.describeGroup(g)}</span>`).join('');
    return `<section class="zone ${mine.length ? 'filled' : ''} ${i === ME ? 'me' : ''}"><h3>${avatar(p.avatar)}<b>${nameOf(i)}</b> ${progressText(i)}${p.laid ? icon('check') : ''}</h3><div class="slots">${slots}</div></section>`;
  }).join('');

  const me = G.players[ME];
  $('.stage-meter', root).innerHTML = fanMeter(G.ladder.length, me.rung + (me.laid && me.rung < G.ladder.length ? 1 : 0));
  $('[data-need]', root).innerHTML = `<b>${progressText(ME)}</b> ${E.describeStage(E.stageOf(G, ME))}`;

  const ids = sorted(me.hand);
  picked = new Set([...picked].filter((id) => ids.includes(id)));
  const perRow = ids.length > 6 ? Math.ceil(ids.length / 2) : 6;
  const rows = ids.length > 6 ? [ids.slice(0, perRow), ids.slice(perRow)] : [ids];
  const handEl = $('.hand', root);
  handEl.classList.toggle('few', ids.length <= 5);
  handEl.classList.toggle('one', rows.length === 1); // a short hand gives its space to the table
  handEl.innerHTML = rows.map((r) => `<div class="hand-row">${r.map((id) => card(id, { tag: 'button', cls: id === fresh ? 'fresh' : '' })).join('')}</div>`).join('');
  controls();
}

/** Bring a group the player could use into view if the table has scrolled past it. */
function revealTarget() {
  const useful = hint?.group !== undefined ? $$('.group.hinted', root) : $$('.group.target', root);
  const view = box($('.zones', root));
  const seen = useful.some((el) => { const b = box(el); return b.top >= view.top - 4 && b.bottom <= view.bottom + 4; });
  if (useful.length && !seen) useful[0].closest('.zone').scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
}

/** Things that change with a tap, without rebuilding the cards. */
function controls() {
  const me = G.players[ME];
  const drawing = myTurn() && G.step === 'draw' && !busy;
  const playing = myTurn() && G.step === 'play' && !busy;
  $$('.hand .card', root).forEach((el) => {
    const on = picked.has(Number(el.dataset.id));
    el.classList.toggle('sel', on);
    el.setAttribute('aria-pressed', on);
    el.classList.toggle('hinted', !!hint?.cards?.includes(Number(el.dataset.id)));
  });
  $$('.group', root).forEach((el) => {
    const gi = Number(el.dataset.g);
    el.classList.toggle('target', !busy && fits(gi));
    el.classList.toggle('hinted', hint?.group === gi);
  });
  $('.pile.deck', root).classList.toggle('ready', drawing);
  $('.pile.disc', root).classList.toggle('ready', (drawing && E.canTakeDiscard(G)) || (playing && picked.size === 1));
  $('.pile.deck', root).classList.toggle('hinted', hint?.spot === 'deck');
  $('.pile.disc', root).classList.toggle('hinted', hint?.spot === 'disc');
  const lay = $('[data-lay]', root);
  lay.hidden = me.laid;
  lay.classList.toggle('main', !busy && canLay());
  lay.classList.toggle('dim', busy || !canLay());
  const disc = $('[data-discard]', root);
  disc.classList.toggle('main', playing && picked.size === 1);
  disc.classList.toggle('dim', !(playing && picked.size === 1));
  $('[data-hint]', root).classList.toggle('dim', !myTurn() || busy);
  $('[data-sort]', root).setAttribute('aria-label', `Sorted by ${settings.sort}. Tap to change`);
  $('[data-sort] span', root).textContent = settings.sort === 'colour' ? 'Colour' : 'Number';
  const text = $('[data-prompt]', root);
  if (text.textContent !== prompt()) text.textContent = prompt();
  $('.banner', root).classList.toggle('mine', myTurn() && !busy);
}

// ---------------------------------------------------------------- motion
const box = (el) => el?.getBoundingClientRect();
const anchor = (i) => (i === ME ? box($('.hand', root)) : box($(`[data-anchor="${i}"]`, root)));
async function glide(node, from, to, { delay = 0, fade = false } = {}) {
  const ms = flight();
  if (!ms || !from || !to || !to.width) return;
  const fx = $('#fx');
  Object.assign(node.style, { left: `${to.left}px`, top: `${to.top}px`, visibility: 'hidden' });
  node.style.setProperty('--w', `${to.width}px`);
  fx.append(node);
  const dx = from.left + from.width / 2 - to.left - to.width / 2;
  const dy = from.top + from.height / 2 - to.top - to.height / 2;
  const s = Math.max(0.2, from.width / to.width);
  if (delay) await wait(delay);
  node.style.visibility = '';
  node.animate([
    { transform: `translate(${dx}px,${dy}px) scale(${s})`, opacity: 1 },
    { transform: `translate(${dx * 0.4}px,${dy * 0.4 - 14}px) scale(${(1 + s) / 2}) rotate(${dx > 0 ? 4 : -4}deg)`, opacity: 1, offset: 0.55 },
    { transform: 'none', opacity: fade ? 0.2 : 1 },
  ], { duration: ms, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' });
  await wait(ms); // a timer, not .finished: that can hang in a hidden tab
  node.remove();
}
async function flyInto(el, from, opts) {
  if (!el || !from || !flight()) return;
  const twin = el.cloneNode(true);
  twin.classList.remove('sel', 'hinted', 'fresh', 'under');
  el.style.visibility = 'hidden';
  await glide(twin, from, box(el), opts);
  el.style.visibility = '';
}
const element = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild; };
function slideHand(before) {
  if (!flight()) return;
  $$('.hand .card', root).forEach((el) => {
    const old = before.get(Number(el.dataset.id));
    const now = box(el);
    if (!old || (Math.abs(old.left - now.left) < 1 && Math.abs(old.top - now.top) < 1)) return;
    el.animate([{ transform: `translate(${old.left - now.left}px,${old.top - now.top}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
  });
}

// ---------------------------------------------------------------- playing an action
async function perform(action) {
  const who = G.turn;
  const era = epoch;
  const mine = who === ME;
  const handBefore = new Map($$('.hand .card', root).map((el) => [Number(el.dataset.id), box(el)]));
  const from = {
    seat: anchor(who), deck: box($('.pile.deck .card:not(.under)', root)), disc: box($('.pile.disc .card:not(.under)', root)),
  };
  const seat = { left: from.seat.left + from.seat.width / 2 - 14, top: from.seat.top + 4, width: 28, height: 40 };
  const res = E.apply(G, action);
  if (!res.ok) return res;
  hint = null;
  fresh = mine && action.type === 'draw' ? res.card : null;
  if (mine) picked.clear();
  host.onChange(G);
  render();
  slideHand(handBefore);
  const small = { left: seat.left, top: seat.top, width: 28, height: 40 };

  if (action.type === 'draw') {
    if (res.called) banner = 'No one can go out, so the round is called';
    else if (!mine) banner = `${G.players[who].name} ${action.from === 'deck' ? 'draws from the deck' : 'takes the discard'}`;
    controls();
    if (res.reshuffled) toast('Deck finished: discards shuffled back in');
    sound('card');
    if (res.card !== null) {
      if (mine) await flyInto($(`.hand [data-id="${res.card}"]`, root), action.from === 'deck' ? from.deck : from.disc);
      else await glide(element(action.from === 'deck' ? backCard() : card(res.card)), action.from === 'deck' ? from.deck : from.disc, small, { fade: true });
    }
  } else if (action.type === 'lay' || action.type === 'hit') {
    const first = $(`.zones [data-id="${res.cards[0]}"]`, root);
    first?.closest('.zone').scrollIntoView({ block: 'nearest' });
    if (!mine) banner = action.type === 'lay' ? `${G.players[who].name} lays down` : `${G.players[who].name} adds a card`;
    controls();
    sound(action.type === 'lay' ? 'lay' : 'drop');
    buzz(mine ? (action.type === 'lay' ? [20, 40, 30] : 12) : 0);
    await Promise.all(res.cards.map((id, i) => flyInto($(`.zones [data-id="${id}"]`, root), mine ? handBefore.get(id) : seat, { delay: i * (fast() ? 20 : 45) })));
    if (action.type === 'lay' && era === epoch) await ribbon(who);
  } else {
    if (!mine) banner = `${G.players[who].name} discards`;
    controls();
    sound('drop');
    if (mine) buzz(10);
    await flyInto($('.pile.disc .card:not(.under)', root), mine ? handBefore.get(action.card) : seat);
    if (res.called) toast('Nobody can go out, so the round is called');
    if (res.target !== null && era === epoch) {
      sound('skip');
      if (res.target === ME) buzz(40);
      toast(`${nameOf(who)} played a Skip: ${says(res.target, 'miss', 'misses')} a turn`);
      if (res.target === ME || mine) await wait(fast() ? 500 : 1000);
    }
  }
  banner = '';
  return res;
}
async function ribbon(who) {
  const el = element(`<div class="ribbon" aria-hidden="true"><span>${avatar(G.players[who].avatar)}</span><b>${word()} complete!</b></div>`);
  root.append(el);
  if (who === ME) confetti(root, 28);
  await wait(calm() ? 500 : fast() ? 650 : 1150);
  el.remove();
}

/** Runs computer turns until it is the player's turn or the round ends. */
async function run() {
  const era = ++epoch;
  busy = true;
  while (era === epoch) {
    if (G.step === 'roundOver' || G.step === 'matchOver') {
      picked.clear();
      render();
      await wait(fast() ? 350 : 700);
      if (era === epoch) endOfRound();
      return;
    }
    if (G.turn === ME) {
      busy = false;
      render();
      return;
    }
    controls();
    await wait(pace());
    if (era !== epoch) return;
    let res = await perform(nextAction(G, G.level));
    if (era !== epoch) return;
    if (!res.ok) { // can't happen per the tests, but never leave the table stuck
      res = G.step === 'draw' ? await perform({ type: 'draw', from: 'deck' })
        : await perform({ type: 'discard', card: G.players[G.turn].hand[0], target: E.skipTargets(G)[0] });
    }
  }
}
async function act(action) {
  if (busy || !myTurn()) return;
  busy = true;
  const era = epoch;
  const res = await perform(action);
  if (era !== epoch) return;
  busy = false;
  if (!res.ok) { complain(res.error); controls(); return; }
  run();
}
function complain(text) { sound('nope'); buzz(25); toast(text); }

// ---------------------------------------------------------------- the player's moves
function ready(step) {
  if (busy || !myTurn()) { toast('Not your turn just yet'); return false; }
  if (step === 'play' && G.step === 'draw') { complain('Draw a card first'); return false; }
  return true;
}
function tapCard(id) {
  if (picked.has(id)) picked.delete(id); else picked.add(id);
  hint = null;
  fresh = null;
  sound('tap');
  controls();
  revealTarget();
}
function tapPile(from) {
  if (!ready()) return;
  if (G.step === 'draw') {
    if (from === 'discard' && !E.canTakeDiscard(G)) { complain('A Skip can’t be picked up. Draw from the deck'); return; }
    act({ type: 'draw', from });
  } else if (from === 'discard') discardPicked();
  else toast('You’ve already drawn. Discard a card to finish your turn');
}
async function discardPicked() {
  if (!ready('play')) return;
  if (picked.size !== 1) { complain(picked.size ? 'Discard just one card: tap the others to put them back' : 'Tap a card in your hand first'); return; }
  const [id] = picked;
  const { hand } = G.players[ME];
  let target = null;
  if (isSkip(id) && hand.length > 1) {
    const targets = E.skipTargets(G);
    if (targets.length > 1) {
      target = await dialog({
        title: 'Who misses a turn?',
        cls: 'chooser',
        body: `<div class="skip-list">${targets.map((i) => `<button class="skip-pick" data-t="${i}">${avatar(G.players[i].avatar)}<b>${G.players[i].name}</b><span>${progressText(i)} · ${G.players[i].hand.length} cards${G.players[i].laid ? ' · laid down' : ''}</span></button>`).join('')}</div>`,
        buttons: [{ label: 'Keep my Skip', value: null, quiet: true }],
        onMount: (el, close) => $$('[data-t]', el).forEach((b) => { b.onclick = () => close(Number(b.dataset.t)); }),
      });
      if (target === null) return;
    }
  } else if (isWild(id) && hand.length > 1) {
    const sure = await dialog({ title: 'Discard a Wild?', body: '<p class="center">Wilds can stand in for any card, and the next player could pick it up.</p>',
      buttons: [{ label: 'Keep it', value: false, main: true }, { label: 'Discard it', value: true }] });
    if (!sure) return;
  }
  act({ type: 'discard', card: id, target });
}
async function tapGroup(gi) {
  if (!ready('play')) return;
  if (!G.players[ME].laid) { complain(`Lay down your own ${word().toLowerCase()} first, then you can add cards here`); return; }
  if (!picked.size) { complain('Tap a card in your hand first, then a group'); return; }
  const ids = [...picked];
  const hi = E.planHit(G.groups[gi], ids, 'hi');
  const lo = E.planHit(G.groups[gi], ids, 'lo');
  if (!hi) { complain(ids.length > 1 ? 'Those cards don’t fit there' : 'That card doesn’t fit there'); return; }
  let end = 'hi';
  if (hint?.end && hint.group === gi) end = hint.end; // the hint already chose
  else if (hi.start !== lo.start) {
    end = await dialog({ title: 'Which end?', body: '<p class="center">Your Wild can go on either end of this run.</p>',
      buttons: [{ label: `As ${lo.start}, at the start`, value: 'lo' }, { label: `As ${hi.start + hi.cards.length - 1}, at the end`, value: 'hi' }, { label: 'Cancel', value: null, quiet: true }] });
    if (!end) return;
  }
  act({ type: 'hit', group: gi, cards: ids, end });
}
async function layDown() {
  if (!ready('play')) return;
  const stage = E.stageOf(G, ME);
  const need = E.describeStage(stage).toLowerCase();
  const options = arrangements();
  const own = picked.size ? partition([...picked], stage) : null;
  if (!own && !options.length) {
    complain(picked.size ? `Those cards don’t make: ${need}` : `Not there yet. You need: ${need}`);
    return;
  }
  const list = own ? [own, ...options] : options;
  let at = 0;
  const groupsHtml = () => list[at].map((ids, i) => {
    const g = E.buildGroup(stage[i], ids);
    return `<div class="lay-group"><h3>${E.describeGroup(stage[i])}</h3><div class="group">${groupCards(g)}</div></div>`;
  }).join('');
  const missed = picked.size && !own ? '<p class="center note">The cards you picked don’t quite make it, but these do:</p>' : '';
  const yes = await dialog({
    title: `Lay down your ${word().toLowerCase()}?`,
    body: `${missed}<div class="lay-list">${groupsHtml()}</div>${list.length > 1 ? '<button class="btn quiet other">Show another way</button>' : ''}`,
    buttons: [{ label: 'Lay down', value: true, main: true }, { label: 'Not yet', value: false }],
    onMount: (el) => { const b = $('.other', el); if (b) b.onclick = () => { at = (at + 1) % list.length; $('.lay-list', el).innerHTML = groupsHtml(); sound('tap'); }; },
  });
  if (yes) act({ type: 'lay', lists: list[at] });
}
function showHint() {
  if (!ready()) return;
  const a = nextAction(G, 'hard');
  picked.clear();
  let text;
  if (a.type === 'draw') {
    hint = { spot: a.from === 'deck' ? 'deck' : 'disc' };
    text = a.from === 'deck' ? 'Try the deck: the discard won’t help you' : 'Take the discard: it helps your hand';
  } else if (a.type === 'lay') {
    hint = {};
    text = 'You can lay down now!';
  } else if (a.type === 'hit') {
    hint = { cards: a.cards, group: a.group, end: a.end };
    a.cards.forEach((id) => picked.add(id));
    text = `Add your ${cardLabel(a.cards[0])} to the glowing group`;
  } else {
    hint = { cards: [a.card], spot: 'disc' };
    picked.add(a.card);
    text = isSkip(a.card) ? `Play your Skip${G.players.length > 2 ? ` on ${G.players[a.target].name}` : ''}` : `Discard the ${cardLabel(a.card)}: it helps you least`;
  }
  hint.text = text;
  sound('tap');
  controls();
  revealTarget();
}

// ---------------------------------------------------------------- end of round / match
function scoreRows(order) {
  const done = G.ladder.length;
  return `<div class="score-head"><span>This round</span><span>Total</span></div>${order.map((i) => {
    const p = G.players[i];
    const r = G.result.rows[i];
    const next = p.rung >= done ? (done === 1 ? 'Finished the goal' : `Finished every ${word().toLowerCase()}`)
      : `${r.advanced ? 'Now on' : 'Still on'} ${word().toLowerCase()} ${p.rung + 1}: ${E.describeStage(G.ladder[p.rung]).toLowerCase()}`;
    return `<div class="score-row ${r.advanced ? 'up' : ''}">${avatar(p.avatar)}<div><b>${nameOf(i)}</b><span>${next}</span></div>
      <span class="pts">+${r.points}</span><span class="total">${p.score}</span></div>`;
  }).join('')}`;
}
async function endOfRound() {
  const { out } = G.result;
  const over = G.step === 'matchOver';
  if (over) {
    host.onOver(G);
    if (journey()) { levelResult(); return; }
  }
  const era = epoch;
  sound(G.players[ME].laid ? 'lay' : 'drop');
  const pick = await dialog({
    title: out === null ? 'Round called' : `${says(out, 'go', 'goes')} out!`,
    cls: 'summary',
    fixed: true,
    body: `<p class="center">${G.result.rows[ME].advanced ? `Lovely, you finished your ${word().toLowerCase()}.` : `You’ll get another go at this ${word().toLowerCase()}.`} Lower scores are better.</p>${scoreRows(G.players.map((_, i) => i))}`,
    buttons: [{ label: over ? 'See the result' : 'Next round', value: 'next', main: true }, { label: 'Home', value: 'home', quiet: true }],
  });
  if (era !== epoch) return;
  if (pick !== 'next') { host.onExit(); return; }
  if (over) { matchResult(); return; }
  deal(() => E.nextRound(G));
}
async function matchResult() {
  const era = epoch;
  const won = G.winner === ME;
  sound(won ? 'win' : 'lose');
  const pick = await dialog({
    title: won ? 'You won!' : `${G.players[G.winner].name} wins this one`,
    cls: 'final',
    fixed: true,
    body: `<div class="winner ${won ? 'party' : ''}">${avatar(G.players[G.winner].avatar)}</div>
      <p class="center">${won ? `All ${G.ladder.length} stages done with ${G.players[ME].score} points.` : `You reached stage ${Math.min(G.players[ME].rung + 1, G.ladder.length)}. Fancy a rematch?`}</p>${scoreRows(E.standings(G))}`,
    buttons: [{ label: 'Play again', value: 'again', main: true }, { label: 'Home', value: 'home', quiet: true }],
    onMount: (el) => { if (won) confetti(el, 90); },
  });
  if (era !== epoch) return;
  if (pick === 'again') host.onAgain(G); else host.onExit();
}
async function levelResult() {
  const checks = starChecks(G);
  const n = checks.filter((c) => c.got).length;
  const { boss, last } = host.levelInfo(G);
  const era = epoch;
  const won = n > 0;
  sound(won ? 'win' : 'lose');
  const buttons = won
    ? [...(last ? [] : [{ label: 'Next level', value: 'next', main: true }]), ...(boss ? [{ label: 'Bonus: play Block Pop', value: 'bonus' }] : []), { label: n < 3 ? 'Replay for more stars' : 'Play it again', value: 'again' }]
    : [{ label: 'Try again', value: 'again', main: true }];
  const pick = await dialog({
    title: won ? `Level ${G.tag.level + 1} complete!` : `${G.players[G.winner].name} got there first`,
    cls: 'final level',
    fixed: true,
    body: `<div class="big-stars" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}" style="--n:${i}">${icon('star')}</i>`).join('')}</div>
      ${won ? '' : '<p class="center">No harm done. Have as many goes as you like.</p>'}
      <ul class="checks">${checks.map((c) => `<li class="${c.got ? 'got' : ''}">${icon(c.got ? 'check' : 'star')}${c.label}</li>`).join('')}</ul>${scoreRows(E.standings(G))}`,
    buttons: [...buttons, { label: 'Map', value: 'map', quiet: true }],
    onMount: (el) => {
      if (won) confetti(el, 70);
      for (let i = 0; i < n; i++) setTimeout(() => el.isConnected && sound('star', i), 350 + i * 260);
    },
  });
  if (era === epoch) host.onLevelPick(pick, G);
}

// ---------------------------------------------------------------- opening the table
async function deal(prepare) {
  const era = ++epoch;
  busy = true;
  prepare?.();
  picked.clear();
  hint = null;
  fresh = null;
  host.onChange(G);
  banner = 'Dealing…';
  render();
  const from = box($('.pile.deck .card:not(.under)', root));
  sound('card');
  await Promise.all($$('.hand .card', root).map((el, i) => flyInto(el, from, { delay: i * (fast() ? 15 : 40) })));
  if (era !== epoch) return;
  banner = '';
  run();
}
async function menu() {
  const pick = await dialog({
    title: journey() ? `Level ${G.tag.level + 1}` : `Round ${G.round}`,
    body: `<div class="score-head"><span>Total</span></div>${E.standings(G).map((i) => `<div class="score-row">${avatar(G.players[i].avatar)}<div><b>${nameOf(i)}</b><span>${progressText(i)}: ${E.describeStage(E.stageOf(G, i)).toLowerCase()}</span></div><span class="total">${G.players[i].score}</span></div>`).join('')}`,
    buttons: [{ label: 'Keep playing', value: null, main: true }, { label: 'How to play', value: 'help' }, { label: 'Settings', value: 'settings' },
      { label: journey() ? 'Restart level' : 'Start a new game', value: 'restart' }, { label: 'Save and leave', value: 'leave', quiet: true }],
  });
  if (pick === 'help') host.onHelp();
  if (pick === 'settings') { await host.onSettings(); if (G) render(); }
  if (pick === 'leave') host.onExit();
  if (pick === 'restart') host.onRestart(G);
}

/** Opens `state` on screen. `isNew` plays the deal; otherwise picks up exactly where it was. */
export function openTable(el, state, callbacks, isNew) {
  G = state;
  host = callbacks;
  root = el;
  picked = new Set();
  hint = null;
  fresh = null;
  banner = '';
  root.innerHTML = `<header class="bar"><button class="round-btn" data-menu aria-label="Menu">${icon('menu')}</button><h1 data-title></h1><button class="round-btn" data-help aria-label="How to play">${icon('help')}</button></header>
    <div class="foes n${G.players.length - 1}"></div>
    <div class="felt"><div class="piles"><button class="pile deck" aria-label="Draw from the deck"></button><button class="pile disc" aria-label="Discard pile"></button></div>
      <div class="zones"></div></div>
    <div class="banner"><span class="stage-meter"></span><div><p data-need></p><p class="prompt" data-prompt aria-live="polite"></p></div></div>
    <div class="hand" role="group" aria-label="Your cards"></div>
    <div class="actions"><button class="btn tool" data-sort>${icon('sort')}<span></span></button><button class="btn tool" data-hint>${icon('bulb')}<span>Hint</span></button>
      <button class="btn" data-lay>Lay down</button><button class="btn" data-discard>Discard</button></div>`;
  $('[data-menu]', root).onclick = menu;
  $('[data-help]', root).onclick = () => host.onHelp();
  $('.pile.deck', root).onclick = () => tapPile('deck');
  $('.pile.disc', root).onclick = () => tapPile('discard');
  $('[data-lay]', root).onclick = layDown;
  $('[data-discard]', root).onclick = discardPicked;
  $('[data-hint]', root).onclick = showHint;
  $('[data-sort]', root).onclick = () => {
    settings.sort = settings.sort === 'colour' ? 'number' : 'colour';
    saveSettings();
    const before = new Map($$('.hand .card', root).map((c) => [Number(c.dataset.id), box(c)]));
    sound('tap');
    render();
    slideHand(before);
  };
  $('.hand', root).onclick = (e) => { const c = e.target.closest('.card'); if (c) tapCard(Number(c.dataset.id)); };
  $('.zones', root).onclick = (e) => {
    const g = e.target.closest('.group');
    if (g) tapGroup(Number(g.dataset.g));
    else if (e.target.closest('.zone')) toast('Laid-down cards go here');
  };
  $('.foes', root).onclick = (e) => {
    const f = e.target.closest('.foe');
    if (!f) return;
    const i = Number(f.dataset.p);
    toast(`${G.players[i].name} needs: ${E.describeStage(E.stageOf(G, i)).toLowerCase()} · ${G.players[i].score} points`);
  };
  if (isNew) deal();
  else if (G.step === 'matchOver' && !journey()) { epoch++; busy = true; render(); matchResult(); } else { render(); run(); }
}
export function closeTable() { epoch++; G = null; }
export const table = { get state() { return G; }, refresh: () => { picked.clear(); render(); run(); } };
export { card, backCard };
