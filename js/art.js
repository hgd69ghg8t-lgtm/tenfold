// Every picture in the game, as inline SVG strings. No files, no fonts, no DOM.
import { COLOURS } from './engine.js';

export const HUE = {
  coral: ['#d5493a', '#a93327'], amber: ['#c47a08', '#965a00'], mint: ['#1b8a66', '#11684c'], violet: ['#6f4fb5', '#523793'],
};

const GLYPH = {
  coral: '<path d="M12 21C5.5 16 3 12.6 3 8.9 3 6 5.2 4 7.7 4 9.5 4 11.1 5 12 6.6 12.9 5 14.5 4 16.3 4 18.8 4 21 6 21 8.9 21 12.6 18.5 16 12 21Z"/>',
  amber: '<path d="M12 2 20 12 12 22 4 12Z"/>',
  mint: '<path d="M4 20C3 9 9 3 21 3 21 15 15 21 4 20Z"/><path d="M5 19 15 9" stroke="#0003" stroke-width="1.8" fill="none"/>',
  violet: '<path d="M15.5 2.500A10 10 0 1 0 21.5 16 8.5 8.5 0 0 1 15.5 2.500Z"/>',
};
/** Heart, kite, leaf, moon: a shape for each colour so hue is never the only cue. */
export const suitGlyph = (c) => `<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">${GLYPH[c]}</svg>`;

const polar = (cx, cy, r, deg) => {
  const a = (deg * Math.PI) / 180;
  return `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy - r * Math.sin(a)).toFixed(1)}`;
};
/** The folded paper fan: logo, card back and progress meter in one. */
export function fan(total, filled = total, { cx = 50, cy = 52, r = 48, spread = 180, rainbow = true } = {}) {
  let out = '';
  const step = spread / total;
  const start = 90 + spread / 2;
  for (let i = 0; i < total; i++) {
    const a = start - i * step;
    const [light, dark] = i < filled ? (rainbow ? HUE[COLOURS[Math.floor((i * 4) / total)]] : ['#ffd27a', '#e8ac45']) : ['#ffffff26', '#ffffff14'];
    out += `<path d="M${cx} ${cy}L${polar(cx, cy, r, a)} ${polar(cx, cy, r * 0.93, a - step / 2)}Z" fill="${light}"/>`
      + `<path d="M${cx} ${cy}L${polar(cx, cy, r * 0.93, a - step / 2)} ${polar(cx, cy, r, a - step)}Z" fill="${dark}"/>`;
  }
  return out;
}
export const fanMeter = (total, filled) => `<svg class="fan-meter" viewBox="0 0 100 54" aria-hidden="true">${fan(total, filled, { rainbow: false })}</svg>`;

export const emblem = () => `<svg class="emblem" viewBox="0 0 100 56" aria-hidden="true">${fan(10)}<circle cx="50" cy="51" r="4.5" fill="#fbf3e0"/></svg>`;

export const wordmark = () => `<svg class="wordmark" viewBox="0 -2 292 80" role="img" aria-label="Tenfold">
  <g fill="none" stroke="#fbf3e0" stroke-width="12" stroke-linejoin="round">
    <path d="M12 12V56Q12 69 25 69H30"/><path d="M36 50H76A20 20 0 1 0 70 64"/><path d="M92 75V30M92 50A18 18 0 0 1 128 50V75"/>
    <path d="M150 75V24Q150 8 166 8H172"/><circle cx="194" cy="50" r="20"/><path d="M230 4V75"/><circle cx="262" cy="50" r="20"/><path d="M282 4V75"/>
  </g>
  <g fill="none" stroke="#ffd27a" stroke-width="12"><path d="M0 33H28"/><path d="M138 33H168"/></g></svg>`;

export const cardBack = () => `<svg class="back-art" viewBox="0 0 50 70" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="50" height="70" fill="#22565a"/>
  <g opacity=".95">${fan(10, 10, { cx: 25, cy: 46, r: 19 })}</g><rect x="3.5" y="3.5" width="43" height="63" rx="5" fill="none" stroke="#fbf3e0" stroke-width="1.2" opacity=".7"/></svg>`;
export const wildArt = () => `<svg class="wild-art" viewBox="0 0 100 100" aria-hidden="true">${fan(8, 8, { cx: 50, cy: 50, r: 46, spread: 360 })}<circle cx="50" cy="50" r="9" fill="#fbf3e0"/></svg>`;
export const skipArt = () => '<svg class="skip-art" viewBox="0 0 48 40" aria-hidden="true"><path d="M6 27C10 7 32 5 38 22" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M29 21 40 26 44 14Z" fill="currentColor"/><circle cx="22" cy="31" r="5" fill="currentColor"/></svg>';

// ---------------------------------------------------------------- icons
const ICONS = {
  back: '<path d="M15 5 8 12l7 7"/>',
  menu: '<path d="M5 7h14M5 12h14M5 17h14"/>',
  bulb: '<path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.800c.7.6 1.1 1.2 1.1 2.200h5c0-1 .4-1.6 1.1-2.200A6 6 0 0 0 12 3Z"/>',
  sort: '<path d="M7 5v14M7 19l-3-3M7 19l3-3M13 7h7M13 12h5M13 17h3"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  check: '<path d="m5 13 4.5 4.500L19 7"/>',
  star: '<path d="m12 3 2.7 5.7 6.300.8-4.6 4.3 1.2 6.200L12 17l-5.6 3 1.2-6.200L3 9.500l6.3-.8Z" fill="currentColor" stroke-linejoin="round"/>',
  crown: '<path d="M4 18h16l1.3-10-5.3 4L12 5l-4 7-5.3-4Z" fill="currentColor" stroke-linejoin="round"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.600l2.2 2.200M16.2 16.200l2.2 2.200M18.4 5.600l-2.2 2.200M7.8 16.200l-2.2 2.2"/>',
  help: '<path d="M9 9.200A3 3 0 1 1 13.5 12c-1 .6-1.5 1.1-1.5 2.300M12 18v.1"/>',
  map: '<path d="m4 7 5-2 6 2 5-2v12l-5 2-6-2-5 2ZM9 5v12M15 7v12"/>',
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

// ---------------------------------------------------------------- characters
const eyes = (y = 34, dx = 8, r = 2.8, fill = '#17313a') => `<circle cx="${32 - dx}" cy="${y}" r="${r}" fill="${fill}"/><circle cx="${32 + dx}" cy="${y}" r="${r}" fill="${fill}"/>`;
const blush = (y = 41, dx = 14) => `<g fill="#e8705c" opacity=".45"><circle cx="${32 - dx}" cy="${y}" r="3.5"/><circle cx="${32 + dx}" cy="${y}" r="3.5"/></g>`;
const smile = (y = 42, w = 4) => `<path d="M${32 - w} ${y}q${w} ${w} ${w * 2} 0" fill="none" stroke="#17313a" stroke-width="2" stroke-linecap="round"/>`;
const FACES = {
  You: ['#f3a08f', `<g fill="#fff6e6"><path d="M20 28C12 6 22 2 28 24Z"/><path d="M44 28C52 6 42 2 36 24Z"/><circle cx="32" cy="38" r="18"/></g><path d="M21 20c-2-7 0-10 3-3M43 20c2-7 0-10-3-3" stroke="#f3a08f" stroke-width="3" fill="none" stroke-linecap="round"/>${eyes(36)}${blush(42)}<path d="M30 40h4l-2 2.500Z" fill="#d5493a"/>${smile(44, 3)}`],
  Pip: ['#bfe3e0', `<path d="M32 18c-3-8 2-12 3-6 4-5 6 0 0 7Z" fill="#c47a08"/><circle cx="32" cy="37" r="19" fill="#f3bd4b"/><path d="M18 46c6 8 22 8 28 0-3 14-25 14-28 0Z" fill="#fff0c8"/>${eyes(33, 9)}<path d="M26 38h12l-6 7Z" fill="#d5653a"/>${blush(41, 15)}`],
  Moss: ['#f4e3b5', `<g fill="#5fa35a"><circle cx="21" cy="22" r="9"/><circle cx="43" cy="22" r="9"/><ellipse cx="32" cy="39" rx="22" ry="17"/></g><g fill="#fff"><circle cx="21" cy="22" r="5.5"/><circle cx="43" cy="22" r="5.5"/></g>${eyes(22, 11, 3)}<path d="M19 40q13 11 26 0" fill="none" stroke="#24502c" stroke-width="2.6" stroke-linecap="round"/>${blush(38, 17)}`],
  Biscuit: ['#cfd9f0', `<g fill="#9b6a43"><circle cx="17" cy="21" r="7.5"/><circle cx="47" cy="21" r="7.5"/><circle cx="32" cy="36" r="20"/></g><g fill="#d9ab7d"><circle cx="17" cy="21" r="3.5"/><circle cx="47" cy="21" r="3.5"/><ellipse cx="32" cy="43" rx="10" ry="8"/></g>${eyes(32)}<ellipse cx="32" cy="39.5" rx="3.5" ry="2.5" fill="#3c2415"/>${smile(43, 3.5)}`],
  Juno: ['#f6d3a4', `<g fill="#6d6f8f"><path d="M14 34 15 11 29 21Z"/><path d="M50 34 49 11 35 21Z"/><ellipse cx="32" cy="38" rx="20" ry="17"/></g><path d="M18 18l1 8 5-4ZM46 18l-1 8-5-4Z" fill="#e9a5a0"/>${eyes(35, 9, 3.2, '#f8e08a')}${eyes(35, 9, 1.5)}<path d="M30 41h4l-2 2.500Z" fill="#e9a5a0"/>${smile(44, 3)}<path d="M8 38l9 2M8 45l9-1M56 38l-9 2M56 45l-9-1" stroke="#fff9" stroke-width="1.5"/>`],
  Olive: ['#e5c9e8', `<path d="M13 16q7 4 19 4t19-4q3 40-19 42Q10 56 13 16Z" fill="#8a8143"/><path d="M22 47q10-6 20 0-2 11-10 11t-10-11Z" fill="#d8cf94"/><g fill="#fff6e0"><circle cx="23" cy="32" r="9"/><circle cx="41" cy="32" r="9"/></g>${eyes(32, 9, 4)}<path d="M29 37h6l-3 7Z" fill="#e39a2c"/>`],
  Rusty: ['#bfe0c6', `<g fill="#d96f34"><path d="M12 36 13 9 30 21Z"/><path d="M52 36 51 9 34 21Z"/><path d="M10 32q22-22 44 0-6 24-22 26Q16 56 10 32Z"/></g><path d="M11 36q12 0 21 14 9-14 21-14-6 20-21 22-15-2-21-22Z" fill="#fff3e2"/>${eyes(35, 9)}<circle cx="32" cy="50" r="3.2" fill="#3c2415"/>`],
  Dot: ['#d7ecb0', `<path d="M24 14q-4-8-9-7M40 14q4-8 9-7" stroke="#2c2f3a" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="32" cy="36" r="21" fill="#cf4437"/><path d="M12 30a21 21 0 0 1 40 0q-20 9-40 0Z" fill="#2c2f3a"/><path d="M32 35v22" stroke="#2c2f3a" stroke-width="2"/><g fill="#2c2f3a"><circle cx="22" cy="43" r="4"/><circle cx="42" cy="43" r="4"/><circle cx="26" cy="52" r="2.5"/><circle cx="38" cy="52" r="2.5"/></g><g fill="#fff"><circle cx="25" cy="25" r="5"/><circle cx="39" cy="25" r="5"/></g>${eyes(25, 7, 2.5)}`],
  Tui: ['#f6c6b4', `<path d="M12 40Q10 14 32 14t20 26q-2 18-20 18T12 40Z" fill="#1d4a55"/><path d="M14 44q8-6 10-18-12 4-10 18ZM50 44q-8-6-10-18 12 4 10 18Z" fill="#2f7a7c"/><g fill="#fff"><circle cx="28.5" cy="50" r="4.5"/><circle cx="35.5" cy="50" r="4.5"/></g>${eyes(29, 9, 4, '#fff')}${eyes(29, 9, 2)}<path d="M28 33h8q-1 9-6 11 1-5-2-11Z" fill="#30323b"/>`],
};
export const avatar = (name) => {
  const [bg, body] = FACES[name] || FACES.Pip;
  return `<svg class="face" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${bg}"/>${body}</svg>`;
};

// ---------------------------------------------------------------- Merge Garden plants
export const PLANTS = ['Seed', 'Sprout', 'Seedling', 'Bud', 'Daisy', 'Tulip', 'Berry bush', 'Lemon tree', 'Blossom tree'];
const stem = (h) => `<path d="M24 44V${h}" stroke="#3f8a4f" stroke-width="3.5" stroke-linecap="round"/>`;
const leaf = (x, y, flip, s = 1) => `<path transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})" d="M0 0C2-9 9-11 15-10 14-3 8 2 0 0Z" fill="#5fb066"/>`;
const mound = '<ellipse cx="24" cy="44" rx="12" ry="3" fill="#0003"/>';
const ring = (n, cx, cy, r, pr, fill) => Array.from({ length: n }, (_, i) => `<circle cx="${(cx + r * Math.cos((i * 2 * Math.PI) / n)).toFixed(1)}" cy="${(cy + r * Math.sin((i * 2 * Math.PI) / n)).toFixed(1)}" r="${pr}" fill="${fill}"/>`).join('');
const trunk = '<path d="M21 44 22 28h4l1 16Z" fill="#8a5a38"/>';
const DRAW = [
  `${mound}<path d="M24 20c8 6 9 14 5 19-3 3.5-7 3.5-10 0-4-5-3-13 5-19Z" fill="#b9824c"/><path d="M22 27c-3 4-3 8-1 10" stroke="#e6bd8a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
  mound + stem(30) + leaf(24, 32, false, 0.85) + leaf(24, 32, true, 0.85),
  mound + stem(18) + leaf(24, 36, false) + leaf(24, 32, true) + leaf(24, 22, false, 0.8) + leaf(24, 22, true, 0.8),
  `${mound}${stem(20)}${leaf(24, 38, false)}${leaf(24, 36, true)}<path d="M24 4c8 6 8 15 0 19-8-4-8-13 0-19Z" fill="#e58aa0"/><path d="M17 17c3 7 11 7 14 0-1 8-4 9-7 9s-6-1-7-9Z" fill="#5fb066"/>`,
  `${mound}${stem(22)}${leaf(24, 40, false)}${leaf(24, 38, true)}${ring(8, 24, 16, 8.5, 4.3, '#fffaf0')}<circle cx="24" cy="16" r="5" fill="#f3b93a"/>`,
  `${mound}${stem(22)}<path d="M24 42C14 38 10 30 11 22 19 26 23 33 24 42ZM24 42C34 38 38 30 37 22 29 26 25 33 24 42Z" fill="#5fb066"/><path d="M14 5l5 5 5-7 5 7 5-5c2 12-2 19-10 19S12 17 14 5Z" fill="#8a63cf"/><path d="M24 3l5 7c0 7-2 12-5 14-3-2-5-7-5-14Z" fill="#a883e6"/>`,
  `${mound}<path d="M8 36c-5-10 3-17 7-17 2-9 16-9 18 0 7 0 12 8 7 17-3 9-29 9-32 0Z" fill="#3f8a4f"/><path d="M14 30c-2-6 3-8 6-8" stroke="#6fbc74" stroke-width="3" fill="none" stroke-linecap="round"/><g fill="#d5493a"><circle cx="17" cy="33" r="3.3"/><circle cx="27" cy="25" r="3.3"/><circle cx="34" cy="33" r="3.3"/><circle cx="25" cy="37" r="3.3"/></g>`,
  `${mound}${trunk}<g fill="#4b9a55"><circle cx="15" cy="21" r="10"/><circle cx="33" cy="21" r="10"/><circle cx="24" cy="13" r="11"/></g><g fill="#ffd84d"><ellipse cx="15" cy="23" rx="3.2" ry="4"/><ellipse cx="25" cy="14" rx="3.2" ry="4"/><ellipse cx="34" cy="22" rx="3.2" ry="4"/></g>`,
  `${mound}${trunk}<g fill="#f2a3b6"><circle cx="13" cy="22" r="9.5"/><circle cx="35" cy="22" r="9.5"/><circle cx="24" cy="12" r="11"/><circle cx="24" cy="24" r="9"/></g>${ring(6, 24, 17, 11, 2.6, '#fff3f0')}<circle cx="24" cy="16" r="2.8" fill="#ffd27a"/>`,
];
export const plant = (tier) => `<svg viewBox="0 0 48 48" aria-hidden="true">${DRAW[tier - 1]}</svg>`;
