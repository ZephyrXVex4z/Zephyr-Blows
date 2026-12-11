// Small shared helpers: DOM, math, canvas sizing, demo registry & control binding.
import { env } from './state.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const mapRange = (v, a, b, c, d) => c + ((v - a) * (d - c)) / (b - a);

export function hexToRgb(hex) {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
export const rgba = (hex, a) => { const { r, g, b } = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };

/** Convert any CSS color string to hex using a canvas (handles rgb(), names, oklch fallbacks). */
const _cc = document.createElement('canvas').getContext('2d');
export function toHex(color) {
  _cc.fillStyle = '#000'; _cc.fillStyle = color; const v = _cc.fillStyle;
  return v.startsWith('#') ? v : '#ffffff';
}

/**
 * Keeps a canvas sized to its CSS box at a capped device-pixel-ratio.
 * Returns a live object { ctx, w, h, dpr } updated on resize.
 */
export function fitCanvas(canvas, { context = '2d', onResize } = {}) {
  const info = { canvas, ctx: context ? canvas.getContext(context) : null, w: 0, h: 0, dpr: 1 };
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = env.dpr;
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    if (w === info.w && h === info.h && dpr === info.dpr) return;
    info.w = w; info.h = h; info.dpr = dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (info.ctx && context === '2d') info.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    onResize && onResize(info);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  info.resize = resize;
  return info;
}

/** Pointer position relative to an element (works for mouse, pen and touch). */
export function localPoint(e, el) {
  const r = el.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

// ---------- Demo registry ----------
const registry = new Map();
/** Register reset logic for a demo element id. */
export function registerDemo(id, api) { registry.set(id, api); }

/** Remember default values for every control inside demos so reset can restore them. */
export function snapshotControls(root = document) {
  $$('input, select, textarea', root).forEach((el) => {
    if (el.dataset.default !== undefined) return;
    el.dataset.default = el.type === 'checkbox' || el.type === 'radio' ? String(el.checked) : el.value;
  });
}

export function resetControls(root) {
  $$('input, select, textarea', root).forEach((el) => {
    if (el.dataset.default === undefined || el.closest('[data-no-reset]')) return;
    if (el.type === 'checkbox' || el.type === 'radio') {
      const v = el.dataset.default === 'true';
      if (el.checked !== v) { el.checked = v; el.dispatchEvent(new Event('change', { bubbles: true })); }
    } else if (el.value !== el.dataset.default) {
      el.value = el.dataset.default;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
}

export function resetDemo(demoEl) {
  resetControls(demoEl);
  const api = registry.get(demoEl.id);
  api && api.reset && api.reset();
  demoEl.classList.remove('is-resetting');
  void demoEl.offsetWidth;
  demoEl.classList.add('is-resetting');
}

/**
 * Generic CSS-var binding: <input data-var="--x" data-unit="px"> sets the var
 * on the closest .demo (or on data-target element). Also updates <output for=…>.
 */
export function bindCssVarControls(root = document) {
  $$('[data-var]', root).forEach((input) => {
    const name = input.dataset.var;
    let targets;
    if (input.dataset.target) targets = $$(input.dataset.target);
    else {
      // The demo plus any descendant that re-declares the variable (otherwise the
      // nested declaration would shadow the value set on the demo).
      const demo = input.closest('.demo');
      targets = demo ? [demo] : [];
      if (demo) $$('*', demo).forEach((el) => {
        if (el.closest('.demo__controls')) return;
        const own = getComputedStyle(el).getPropertyValue(name).trim();
        const parent = el.parentElement ? getComputedStyle(el.parentElement).getPropertyValue(name).trim() : '';
        if (own && own !== parent) targets.push(el);
      });
    }
    const apply = () => {
      const unit = input.dataset.unit || '';
      const val = input.type === 'checkbox' ? (input.checked ? 1 : 0) : input.value;
      targets.forEach((t) => t.style.setProperty(name, val + unit));
    };
    input.addEventListener('input', apply);
    input.addEventListener('change', apply);
    apply();
  });
}

/** Mirror every range value into its labelled <output>. */
export function bindOutputs(root = document) {
  $$('input[type="range"]', root).forEach((input) => {
    const out = input.id ? root.querySelector(`output[for="${input.id}"]`) : null;
    if (!out) return;
    const fmt = () => { out.textContent = input.value + (input.dataset.suffix || ''); };
    input.addEventListener('input', fmt);
    fmt();
  });
}

/** Number value of an input, with fallback. */
export const num = (el, fallback = 0) => (el ? parseFloat(el.value) : fallback);

export function onInput(el, fn) {
  if (!el) return;
  el.addEventListener('input', fn);
  el.addEventListener('change', fn);
}

export function once(fn) { let done = false; return (...a) => { if (!done) { done = true; fn(...a); } }; }

/** Run fn when el first approaches viewport (lazy init for heavy demos). */
export function whenNear(el, fn, margin = '300px') {
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
  }, { rootMargin: margin });
  io.observe(el);
}
