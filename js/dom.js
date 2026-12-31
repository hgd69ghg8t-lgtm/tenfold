// Shared screen helpers: dialogs, toasts, motion.
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Bottom-sheet dialog. Resolves with the pressed button's value, or null when
 * dismissed. buttons: [{ label, value, main?, quiet? }]. `onMount(el, close)` for extras.
 */
export function dialog({ title, body = '', buttons = [], cls = '', fixed = false, onMount }) {
  return new Promise((resolve) => {
    const el = document.createElement('dialog');
    el.className = `sheet ${cls}`;
    el.innerHTML = `<div class="sheet-in"><h2 tabindex="-1" autofocus>${title}</h2><div class="sheet-body">${body}</div>
      <div class="sheet-buttons">${buttons.map((b, i) => `<button class="btn ${b.main ? 'main' : ''} ${b.quiet ? 'quiet' : ''}" data-b="${i}">${b.label}</button>`).join('')}</div></div>`;
    let done = false;
    const close = (value = null) => {
      if (done) return;
      done = true;
      el.close();
      el.remove();
      resolve(value);
    };
    el.addEventListener('cancel', (e) => { e.preventDefault(); if (!fixed) close(); });
    el.addEventListener('close', () => close());
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-b]');
      if (b) close(buttons[b.dataset.b].value);
      else if (e.target === el && !fixed) close();
    });
    document.body.append(el);
    onMount?.(el, close);
    el.showModal();
  });
}
export const closeDialogs = () => $$('dialog').forEach((d) => d.close());

let toastTimer;
export function toast(text, ms = 2400) {
  const el = $('#toast');
  el.textContent = text;
  const strip = $('.screen.game .banner'); // sit just above the prompt, never on it
  el.style.bottom = strip ? `${innerHeight - strip.getBoundingClientRect().top + 8}px` : '';
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

export function confetti(host, count = 70) {
  if (calm()) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = Array.from({ length: count }, (_, i) => `<i class="${['coral', 'amber', 'mint', 'violet'][i % 4]}" style="left:${Math.random() * 100}%;--d:${(Math.random() * 2).toFixed(2)}s;--t:${(2.4 + Math.random() * 2).toFixed(2)}s;--s:${(Math.random() * 120 - 60).toFixed(0)}px;--r:${Math.floor(Math.random() * 900)}deg"></i>`).join('');
  host.append(box);
  setTimeout(() => box.remove(), 7000);
}
