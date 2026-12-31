// Small synthesised sounds. No audio files.
import { settings } from './store.js';

let ac = null;
let noise = null;
function context() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ac) {
    ac = new AC();
    noise = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
  return ac;
}
// Phones only allow sound after a touch.
window.addEventListener('pointerdown', () => { if (settings.sound) context(); }, { passive: true });

function tone(freq, at = 0, len = 0.16, vol = 0.12, type = 'triangle', slide = 1) {
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide !== 1) osc.frequency.exponentialRampToValueAtTime(freq * slide, t + len);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + len + 0.02);
}
function swish(freq, len = 0.09, vol = 0.16) {
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const gain = ac.createGain();
  src.buffer = noise;
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t);
  filter.frequency.exponentialRampToValueAtTime(freq * 0.5, t + len);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t, 0, len);
}
const scale = (notes, gap, ...rest) => notes.forEach((n, i) => tone(n, i * gap, ...rest));
const SOUNDS = {
  tap: () => tone(520, 0, 0.05, 0.05),
  card: () => swish(3200),
  drop: () => { swish(1500, 0.07, 0.14); tone(170, 0, 0.07, 0.12, 'sine', 0.7); },
  pop: (n) => tone(330 + n * 45, 0, 0.11, 0.12, 'sine', 1.6),
  merge: (n) => scale([330 + n * 40, 495 + n * 60], 0.06, 0.16, 0.1),
  lay: () => scale([392, 494, 587, 784], 0.07, 0.22, 0.1),
  skip: () => tone(420, 0, 0.28, 0.11, 'triangle', 0.45),
  nope: () => tone(190, 0, 0.12, 0.1, 'triangle', 0.85),
  star: (n) => scale([523 + n * 130, 784 + n * 160], 0.05, 0.3, 0.1),
  win: () => scale([392, 523, 659, 784, 1047], 0.1, 0.36, 0.11),
  lose: () => scale([392, 349, 294], 0.15, 0.3, 0.09),
};
export function sound(name, arg = 0) {
  if (!settings.sound || document.hidden) return;
  try { if (context()) SOUNDS[name](arg); } catch { /* never let a sound break the game */ }
}
export function buzz(ms) {
  if (settings.buzz && navigator.vibrate) { try { navigator.vibrate(ms); } catch { /* unsupported */ } }
}
