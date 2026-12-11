// Global settings store: single source of truth for every global control.
// Modules subscribe to changes; CSS reads mirrored custom properties.

const STORAGE_KEY = 'effectlab:settings:v1';

export const DEFAULTS = Object.freeze({
  theme: 'phosphor',
  accent: '#c6ff4a',
  speed: 1,          // animation speed multiplier (0.25 – 3)
  intensity: 1,      // effect intensity multiplier (0 – 2)
  blur: 18,          // glass blur in px
  glow: 1,           // glow strength multiplier (0 – 2)
  shadow: 1,         // shadow depth multiplier (0 – 2)
  cursor: true,      // custom cursor + trail
  ambient: true,     // ambient page background
  grain: true,       // noise overlay
  reducedMotion: false,
  lowPower: false,
});

export const THEMES = {
  phosphor: { label: 'Phosphor', accent: '#c6ff4a' },
  ember: { label: 'Ember', accent: '#ff7a45' },
  glacier: { label: 'Glacier', accent: '#5ee7ff' },
  daylight: { label: 'Daylight', accent: '#2f6b00' },
};

const memoryStore = {};
function safeLoad() {
  // Settings live in memory for the session (the preview sandbox has no persistent storage).
  return memoryStore[STORAGE_KEY] || null;
}
function safeSave(data) {
  memoryStore[STORAGE_KEY] = { ...data };
}

const systemReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = window.matchMedia('(pointer: coarse)').matches;
const lowCores = (navigator.hardwareConcurrency || 8) <= 4;

const initial = { ...DEFAULTS, ...(safeLoad() || {}) };
if (systemReduced && !safeLoad()) initial.reducedMotion = true;
if (coarse && !safeLoad()) initial.cursor = false;
if (lowCores && !safeLoad()) initial.lowPower = true;

const state = { ...initial };
const listeners = new Set();

export const settings = {
  get(key) { return state[key]; },
  all() { return { ...state }; },
  set(patch) {
    const changed = {};
    for (const [k, v] of Object.entries(patch)) {
      if (state[k] !== v) { state[k] = v; changed[k] = v; }
    }
    if (!Object.keys(changed).length) return;
    applyToDOM(changed);
    safeSave(state);
    listeners.forEach((fn) => fn(changed, state));
  },
  reset() { this.set({ ...DEFAULTS }); },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

export const env = {
  coarse,
  hover: window.matchMedia('(hover: hover)').matches,
  systemReduced,
  get motionOK() { return !state.reducedMotion; },
  get dpr() { return Math.min(window.devicePixelRatio || 1, state.lowPower ? 1 : 2); },
  /** Scale a particle / element count to device + settings. */
  budget(n) {
    let f = state.lowPower ? 0.4 : 1;
    if (coarse) f *= 0.6;
    return Math.max(4, Math.round(n * f));
  },
};

function applyToDOM(changed) {
  const root = document.documentElement;
  const s = root.style;
  if ('theme' in changed) root.dataset.theme = state.theme;
  if ('accent' in changed) s.setProperty('--accent', state.accent);
  if ('speed' in changed) s.setProperty('--speed', state.speed);
  if ('intensity' in changed) s.setProperty('--intensity', state.intensity);
  if ('blur' in changed) s.setProperty('--glass-blur', state.blur + 'px');
  if ('glow' in changed) s.setProperty('--glow', state.glow);
  if ('shadow' in changed) s.setProperty('--shadow-k', state.shadow);
  if ('reducedMotion' in changed) root.classList.toggle('reduce-motion', state.reducedMotion);
  if ('lowPower' in changed) root.classList.toggle('low-power', state.lowPower);
  if ('cursor' in changed) root.classList.toggle('has-custom-cursor', state.cursor && env.hover);
  if ('ambient' in changed) root.classList.toggle('no-ambient', !state.ambient);
  if ('grain' in changed) root.classList.toggle('no-grain', !state.grain);
}

applyToDOM(Object.fromEntries(Object.keys(state).map((k) => [k, state[k]])));

/** Read a CSS custom property from :root (resolved). */
export function cssVar(name, el = document.documentElement) {
  return getComputedStyle(el).getPropertyValue(name).trim();
}
