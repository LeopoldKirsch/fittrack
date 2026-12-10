// Set/rest stopwatch: a band above the tab bar, shown on every tab while a workout is active.
// Count-up only. Starts paused at 0:00; Restart resets to 0:00 and keeps running.
// State is timestamp-based so it survives screen lock, app switching and reloads.

import { icon } from './ui.js';

const KEY = 'ft.chrono';
const ACTIVE_KEY = 'ft.active';

const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null');
  } catch {
    return null;
  }
};

// { workout: <active.startedAt>, acc: ms banked while paused, since: ts when running | null }
let st = null;
let el = null;
let tick = null;

const save = () => localStorage.setItem(KEY, JSON.stringify(st));
const elapsed = () => st.acc + (st.since ? Date.now() - st.since : 0);

function fmt(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0');
}

function paint() {
  if (!el || !st) return;
  el.querySelector('.chrono-time').textContent = fmt(elapsed());
  const running = !!st.since;
  el.classList.toggle('running', running);
  const btn = el.querySelector('[data-chrono="toggle"]');
  btn.innerHTML = icon(running ? 'pause' : 'play');
  btn.setAttribute('aria-label', running ? 'Pause' : 'Play');
}

function loop() {
  clearInterval(tick);
  tick = st && st.since ? setInterval(paint, 250) : null;
  paint();
}

function build() {
  el = document.createElement('div');
  el.id = 'chrono';
  el.setAttribute('role', 'timer');
  el.innerHTML = `
    <span class="chrono-label">Timer</span>
    <span class="chrono-time">0:00</span>
    <button class="chrono-btn" data-chrono="restart" aria-label="Restart">${icon('restart')}</button>
    <button class="chrono-btn primary" data-chrono="toggle" aria-label="Play">${icon('play')}</button>`;
  el.onclick = (e) => {
    const b = e.target.closest('[data-chrono]');
    if (!b || !st) return;
    if (b.dataset.chrono === 'toggle') {
      if (st.since) {
        st.acc += Date.now() - st.since;
        st.since = null;
      } else {
        st.since = Date.now();
      }
    } else {
      st.acc = 0;
      st.since = Date.now();
    }
    save();
    loop();
  };
  document.getElementById('tabs').before(el);
}

// Call after every render: shows/hides the band to match the active workout.
export function update() {
  const a = read(ACTIVE_KEY);
  const show = !!a && !a.editId; // not when editing a past workout
  document.body.classList.toggle('has-chrono', show);
  if (!show) {
    if (st || localStorage.getItem(KEY)) localStorage.removeItem(KEY);
    st = null;
    if (el) el.hidden = true;
    clearInterval(tick);
    return;
  }
  const saved = read(KEY);
  st = saved && saved.workout === a.startedAt ? saved : { workout: a.startedAt, acc: 0, since: null };
  if (st !== saved) save();
  if (!el) build();
  el.hidden = false;
  loop();
}

// Repaint immediately when coming back to the app.
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && paint());
