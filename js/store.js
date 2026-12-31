// Everything remembered between visits lives in localStorage under "tenfold.*".
const PREFIX = 'tenfold.';
export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}
export function save(key, value) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch { /* private browsing or full storage: the game still plays */ }
}
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export const NO_STATS = { played: 0, won: 0, best: null, bestShort: null };

export const settings = {
  sound: true, buzz: true, speed: 'normal', sort: 'number', foes: 2, level: 'normal', short: false, ...obj(load('settings')),
};
export const stats = { ...NO_STATS, ...obj(load('stats')) };
const savedProgress = obj(load('progress'));
export const progress = { stars: obj(savedProgress.stars), losses: obj(savedProgress.losses) };
export const minis = { blockpop: 0, garden: 0, ...obj(load('minis')) };

export const saveSettings = () => save('settings', settings);
export const saveStats = () => save('stats', stats);
export const saveProgress = () => save('progress', progress);
export const saveMinis = () => save('minis', minis);
