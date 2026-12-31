// Journey screens: the world list and each world's winding, illustrated map.
import { icon } from './art.js';
import { random } from './engine.js';
import { WORLDS, LEVELS_PER_WORLD, levelInfo, levelOpen, worldOpen, worldStars, totalStars, currentLevel } from './journey.js';

const STEP = 94;
const TOP = 190;
const HEIGHT = TOP + STEP * (LEVELS_PER_WORLD - 1) + 130;

// ---------------------------------------------------------------- scenery
// Each motif is drawn in a 64×64 box standing on y = 60.
const M = {
  kowhai: '<path d="M29 60c2-14 0-20-4-28M32 60c0-16 4-22 9-28" stroke="#7d5a3c" stroke-width="5" fill="none"/><g fill="#7d9a4a"><circle cx="20" cy="26" r="13"/><circle cx="42" cy="26" r="14"/><circle cx="31" cy="16" r="13"/></g><g fill="#f5c22f"><path d="M12 26q4 12 7 0M22 32q4 12 7 0M34 34q4 12 7 0M45 28q4 12 7 0M20 14q4 12 7 0M34 14q4 12 7 0M29 23q4 11 7 0"/></g>',
  bach: '<path d="M8 34h44v26H8Z" fill="#fbf3e0"/><path d="M3 36 14 20h34l10 16Z" fill="#d5653a"/><path d="M15 42h12v10H15Z" fill="#6fb9c4"/><path d="M34 42h10v18H34Z" fill="#2f7a7c"/><path d="M4 60h52" stroke="#b98a52" stroke-width="4"/>',
  dune: '<path d="M2 60q14-16 30-9t30 9Z" fill="#e2bd78"/><path d="M18 54q-2-14-9-20M22 53q0-18 3-26M27 54q4-14 12-18M42 57q0-10-4-15M46 57q3-10 9-12" stroke="#83954e" stroke-width="3" fill="none" stroke-linecap="round"/>',
  shell: '<path d="M32 58C14 52 10 38 14 32c12-10 24-10 36 0 4 6 0 20-18 26Z" fill="#f3a08f"/><path d="M32 57V26M32 57 21 28M32 57 43 28M32 57 14 36M32 57 50 36" stroke="#d5705f" stroke-width="2.500"/>',
  sail: '<path d="M30 6v40" stroke="#7d5a3c" stroke-width="3"/><path d="M33 8c16 10 18 22 16 32H33Z" fill="#fbf3e0"/><path d="M27 14 12 40h15Z" fill="#d5493a"/><path d="M8 46h48q-6 12-14 12H20Q12 58 8 46Z" fill="#8a5a38"/>',
  waves: '<path d="M4 30q8-8 16 0t16 0 16 0M14 44q8-8 16 0t16 0" stroke="#ffffffa0" stroke-width="3.500" fill="none" stroke-linecap="round"/>',
  ponga: '<path d="M30 60c1-14 1-24 2-34" stroke="#4b3426" stroke-width="6"/><g fill="none" stroke="#6fbf6a" stroke-width="5" stroke-linecap="round"><path d="M32 26Q18 12 4 26M32 26Q46 12 60 26M32 26Q22 4 10 10M32 26Q42 4 54 10M32 26Q24 26 14 40M32 26Q40 26 50 40"/></g><circle cx="32" cy="25" r="4.500" fill="#a8dd83"/>',
  koru: '<g fill="none" stroke="#8fd07a" stroke-width="5" stroke-linecap="round"><path d="M26 60C22 40 24 20 38 18c12-1 14 14 4 15-7 1-9-8-3-9"/><path d="M34 60c0-12 6-20 14-19 7 1 6 10 0 9"/><path d="M22 60c0-14-6-20-12-18-6 2-4 9 1 8"/></g>',
  shrooms: '<path d="M22 40h9v20h-9ZM44 48h7v12h-7Z" fill="#f4e6cf"/><path d="M8 42Q10 22 27 22t19 20Z" fill="#d5653a"/><path d="M36 50q2-12 12-12t12 12Z" fill="#e58a5c"/><g fill="#fff3dd"><circle cx="20" cy="34" r="3"/><circle cx="31" cy="30" r="3.500"/><circle cx="48" cy="44" r="2"/></g>',
  glow: '<g stroke="#bff5e055" stroke-width="1.500"><path d="M10 0v30M22 0v46M34 0v26M46 0v52M57 0v34"/></g><g fill="#c9fff0"><circle cx="10" cy="32" r="3"/><circle cx="22" cy="48" r="3.500"/><circle cx="34" cy="28" r="3"/><circle cx="46" cy="54" r="3.500"/><circle cx="57" cy="36" r="3"/></g><g fill="#7ff0d033"><circle cx="10" cy="32" r="8"/><circle cx="22" cy="48" r="9"/><circle cx="34" cy="28" r="8"/><circle cx="46" cy="54" r="9"/><circle cx="57" cy="36" r="8"/></g>',
  stones: '<g fill="#5d7f78"><ellipse cx="20" cy="50" rx="16" ry="10"/><ellipse cx="46" cy="54" rx="12" ry="7"/></g><path d="M10 47q6-6 14-4" stroke="#8fb0a6" stroke-width="3" fill="none" stroke-linecap="round"/>',
  lamp: '<path d="M32 60V16M32 18h14" stroke="#241f45" stroke-width="4.500" fill="none"/><path d="M20 60h24" stroke="#241f45" stroke-width="5"/><circle cx="46" cy="30" r="17" fill="#ffc86b33"/><path d="M39 22h14l3 9-3 9H39l-3-9Z" fill="#ffc35c"/><path d="M39 22h14M39 40h14" stroke="#d5653a" stroke-width="3"/>',
  stilts: '<path d="M14 44v18M50 44v18M32 44v18" stroke="#2b2450" stroke-width="4"/><path d="M8 26h48v20H8Z" fill="#7a5a86"/><path d="M2 28 18 10h28l16 18Z" fill="#c25a63"/><path d="M16 31h10v9H16ZM36 31h10v9H36Z" fill="#ffd27a"/>',
  junk: '<circle cx="46" cy="28" r="13" fill="#ffc86b33"/><path d="M30 10v36" stroke="#2b2450" stroke-width="3"/><path d="M28 12Q8 22 10 40h18Z" fill="#e58a7a"/><path d="M33 34h10" stroke="#2b2450" stroke-width="2.500"/><circle cx="46" cy="30" r="5" fill="#ffd27a"/><path d="M6 46h52q-6 13-15 13H19Q9 59 6 46Z" fill="#2b2450"/>',
  string: '<path d="M0 14Q32 38 64 14" stroke="#241f45" stroke-width="2.500" fill="none"/><g><ellipse cx="14" cy="30" rx="7" ry="8.500" fill="#ef7d62"/><ellipse cx="32" cy="36" rx="7" ry="8.500" fill="#ffc35c"/><ellipse cx="50" cy="30" rx="7" ry="8.500" fill="#8fd0b8"/></g>',
  ripple: '<path d="M8 34h26M20 44h34M4 54h18" stroke="#ffd9a066" stroke-width="3.500" stroke-linecap="round"/>',
  peak: '<path d="M0 60 26 10 40 34 46 26 64 60Z" fill="#7f8fbd"/><path d="M26 10 17 28l6-3 4 5 5-6 4 3Z" fill="#fff"/><path d="M26 10 40 34 34 60h30L46 26l-6 8Z" fill="#6a78a8" opacity=".6"/><path d="M26 10 36 27l-4-3-5 6Z" fill="#fff"/>',
  pine: '<path d="M29 48h6v12h-6Z" fill="#7d5a3c"/><path d="M32 4 47 26H17ZM32 16 51 40H13ZM32 28 55 52H9Z" fill="#4d8a80"/><path d="M32 4l7 10q-7 5-14 0ZM24 26l8 4 8-4 4 6q-12 8-24 0Z" fill="#fff"/>',
  hut: '<path d="M12 36h40v24H12Z" fill="#a8683c"/><path d="M12 44h40M12 52h40" stroke="#8a5230" stroke-width="2"/><path d="M4 40 32 14l28 26-5 4-23-21L9 44Z" fill="#fff"/><path d="M27 46h10v14H27Z" fill="#ffd27a"/>',
  cloud: '<g fill="#fff"><circle cx="18" cy="40" r="12"/><circle cx="34" cy="32" r="16"/><circle cx="50" cy="41" r="11"/><rect x="14" y="38" width="40" height="14" rx="7"/></g>',
  kite: '<path d="M44 6 58 24 38 38 28 18Z" fill="#d5493a"/><path d="M44 6 38 38M28 18l30 6" stroke="#fff" stroke-width="2"/><path d="M38 38Q22 40 26 50T8 60" stroke="#6f4fb5" stroke-width="2.500" fill="none"/>',
};
const wavy = (x, amp, H, close) => {
  let d = `M${x} -20`;
  for (let y = -20, i = 0; y < H; y += 120, i++) d += `Q${x + (i % 2 ? -amp : amp)} ${y + 60} ${x} ${y + 120}`;
  return d + close;
};
const layers = (H, gap, colours, amp) => {
  let out = '';
  for (let y = gap / 2, i = 0; y < H; y += gap, i++) {
    out += `<path d="M-10 ${y + amp}Q90 ${y - amp} 190 ${y + amp * 0.4}T370 ${y}V${y + gap + 40}H-10Z" fill="${colours[i % colours.length]}"/>`;
  }
  return out;
};
const THEMES = {
  coast: {
    base: (H) => `<rect width="360" height="${H}" fill="#f3dfb0"/>${layers(H, 260, ['#f0d79f', '#f5e3b9'], 26)}
      <path d="${wavy(286, 40, H, 'H400V-20Z')}" fill="#d9f0e6"/><path d="${wavy(296, 40, H, 'H400V-20Z')}" fill="#63bcc0"/><path d="${wavy(334, 34, H, 'H400V-20Z')}" fill="#46a3ad"/>`,
    left: ['kowhai', 'bach', 'dune', 'kowhai', 'shell'], right: ['sail', 'waves', 'waves'], shore: 328, path: ['#c99b55', '#fff6df'], ink: '#17313a',
  },
  hollow: {
    base: (H) => `<rect width="360" height="${H}" fill="#1c4a3d"/>${layers(H, 200, ['#205546', '#194337', '#24604d'], 34)}
      <path d="${wavy(-6, 60, H, 'H-40V-20Z')}" fill="#143a31"/><path d="${wavy(352, 40, H, 'H400V-20Z')}" fill="#2f7f80"/>`,
    left: ['ponga', 'koru', 'shrooms', 'ponga', 'glow'], right: ['glow', 'ponga', 'stones', 'koru'], path: ['#0f2f27', '#b9a06a'], ink: '#fbf3e0',
  },
  harbour: {
    base: (H) => `<rect width="360" height="${H}" fill="#4a4079"/>${layers(H, 170, ['#51467f', '#443a72', '#5a4b84'], 14)}<path d="${wavy(12, 44, H, 'H-40V-20Z')}" fill="#372f60"/>`,
    left: ['stilts', 'lamp', 'junk', 'string', 'ripple'], right: ['junk', 'string', 'ripple', 'stilts', 'lamp'], path: ['#2b2450', '#c98f5a'], ink: '#fbf3e0',
  },
  peaks: {
    base: (H) => `<rect width="360" height="${H}" fill="#c3d3ea"/>${layers(H, 230, ['#d3dff0', '#b6c8e3', '#e3ebf5'], 60)}`,
    left: ['peak', 'pine', 'cloud', 'hut', 'pine'], right: ['cloud', 'pine', 'peak', 'kite', 'cloud'], path: ['#8496bf', '#ffffff'], ink: '#17313a',
  },
};
const motif = (name, x, y, s) => `<svg x="${(x - 32 * s).toFixed(1)}" y="${(y - 40 * s).toFixed(1)}" width="${64 * s}" height="${64 * s}" viewBox="0 0 64 64" overflow="visible">${M[name]}</svg>`;

const nodeX = (i, world) => 154 + 86 * Math.sin(i * 0.92 + world * 1.7);
const nodeY = (i) => HEIGHT - 130 - i * STEP;

function mapPicture(world) {
  const theme = THEMES[WORLDS[world].id];
  const pts = Array.from({ length: LEVELS_PER_WORLD }, (_, i) => [nodeX(i, world), nodeY(i)]);
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1] + 90}L${pts[0].map((v) => v.toFixed(1)).join(' ')}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]];
    d += `C${[p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, ...p2].map((v) => v.toFixed(1)).join(' ')}`;
  }
  const rng = { seed: 40 + world };
  let scenery = '';
  let l = 0;
  let r = 0;
  for (let i = LEVELS_PER_WORLD - 1; i >= -1; i--) {
    const x = nodeX(i, world);
    const y = nodeY(i) + random(rng) * 26 - 8;
    const s = 1.15 + random(rng) * 0.5;
    if (x > 132) scenery += motif(theme.left[l++ % theme.left.length], Math.max(34, x - 118 - random(rng) * 26), y, s);
    if (x < 204) scenery += motif(theme.right[r++ % theme.right.length], theme.shore ?? Math.min(328, x + 122 + random(rng) * 26), y, s);
  }
  return `<svg class="map-art" viewBox="0 0 360 ${HEIGHT}" aria-hidden="true">${theme.base(HEIGHT)}${scenery}
    <path d="${d}" fill="none" stroke="${theme.path[0]}" stroke-width="22" stroke-linecap="round" opacity=".55" transform="translate(0 4)"/>
    <path d="${d}" fill="none" stroke="${theme.path[1]}" stroke-width="15" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="${theme.path[0]}" stroke-width="2.500" stroke-dasharray="3 11" stroke-linecap="round"/></svg>`;
}
function postcard(world) {
  const t = THEMES[WORLDS[world].id];
  return `<svg viewBox="0 0 360 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g transform="translate(0 -60)">${t.base(260)}</g>
    ${motif(t.left[0], 58, 78, 1.7)}${motif(t.left[1], 160, 88, 1.35)}${motif(t.right[0], 300, 74, 1.6)}${motif(t.right[1], 232, 92, 1.1)}</svg>`;
}
const stars = (n) => `<span class="stars" aria-hidden="true">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}">${icon('star')}</i>`).join('')}</span>`;

// ---------------------------------------------------------------- screens
export function showWorlds(root, { progress, onPick, onExit, toast }) {
  const total = totalStars(progress);
  root.innerHTML = `<header class="bar"><button class="round-btn" data-exit aria-label="Back">${icon('back')}</button><h1>Journey</h1>
    <span class="best-chip">${icon('star')}<b>${total}</b></span></header>
    <div class="worlds">${WORLDS.map((w, i) => {
    const open = worldOpen(progress, i);
    return `<button class="world ${open ? '' : 'locked'}" data-w="${i}">${postcard(i)}
        <span class="world-text"><b>${w.name}</b><span>${w.blurb}</span></span>
        <span class="world-stars">${icon(open ? 'star' : 'lock')}${open ? `${worldStars(progress, i)} / ${LEVELS_PER_WORLD * 3}` : `${w.need} stars to open`}</span></button>`;
  }).join('')}</div>`;
  root.querySelector('[data-exit]').onclick = onExit;
  root.querySelectorAll('.world').forEach((b) => {
    b.onclick = () => {
      const i = Number(b.dataset.w);
      if (worldOpen(progress, i)) onPick(i);
      else toast(`Collect ${WORLDS[i].need - total} more stars to open ${WORLDS[i].name}`);
    };
  });
}

export function showMap(root, world, { progress, onLevel, onExit, toast }) {
  const w = WORLDS[world];
  const now = currentLevel(progress);
  const nodes = Array.from({ length: LEVELS_PER_WORLD }, (_, i) => {
    const index = world * LEVELS_PER_WORLD + i;
    const { boss } = levelInfo(index);
    const open = levelOpen(progress, index);
    const got = progress.stars[index] || 0;
    const label = `Level ${index + 1}${boss ? ', boss' : ''}, ${got ? `${got} of 3 stars` : open ? 'ready to play' : 'locked'}`;
    return `<button class="node ${boss ? 'boss' : ''} ${got ? 'done' : open ? 'open' : 'shut'} ${index === now ? 'now' : ''}" data-l="${index}" aria-label="${label}"
      style="left:${(nodeX(i, world) / 3.6).toFixed(2)}%;top:${((nodeY(i) / HEIGHT) * 100).toFixed(3)}%"><span class="medal">${boss ? icon('crown') : ''}<b>${index + 1}</b></span>${got ? stars(got) : ''}</button>`;
  }).join('');
  root.innerHTML = `<header class="bar over"><button class="round-btn" data-exit aria-label="All worlds">${icon('back')}</button><h1>${w.name}</h1>
    <span class="best-chip">${icon('star')}<b>${worldStars(progress, world)}</b>/${LEVELS_PER_WORLD * 3}</span></header>
    <div class="map-scroll"><div class="map" style="aspect-ratio:360/${HEIGHT}">${mapPicture(world)}${nodes}</div></div>`;
  root.querySelector('[data-exit]').onclick = onExit;
  root.querySelector('.map').addEventListener('click', (e) => {
    const b = e.target.closest('.node');
    if (!b) return;
    const index = Number(b.dataset.l);
    if (levelOpen(progress, index)) onLevel(index);
    else toast(`Win level ${index} first`);
  });
  const scroll = root.querySelector('.map-scroll');
  const focus = root.querySelector('.node.now') || root.querySelector(progress.stars[world * LEVELS_PER_WORLD] ? '.node:nth-last-child(1)' : '.node');
  scroll.scrollTop = focus.offsetTop - scroll.clientHeight * 0.55;
}
