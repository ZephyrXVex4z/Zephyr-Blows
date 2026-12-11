// 05 — Interactive cards
import { $, $$, num, registerDemo, clamp, lerp } from '../core/utils.js';
import { addTask } from '../core/loop.js';
import { settings, env } from '../core/state.js';

export function initCards() { tilt(); neon(); aborder(); flip(); expand(); reveal(); light(); }

/* Shared pointer/drag tilt for any [data-tilt] element. Uses its demo's #tilt-max when present. */
function tilt() {
  const maxEl = $('#tilt-max'), glare = $('#tilt-glare');
  glare.addEventListener('change', () => $('#card-tilt .tilt-card').classList.toggle('no-glare', !glare.checked));
  $$('[data-tilt]').forEach((card) => {
    const stage = card.parentElement; stage.style.touchAction = 'none';
    const s = { x: 0, y: 0, tx: 0, ty: 0, on: false, down: false };
    const pt = (e) => { const r = card.getBoundingClientRect(); s.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); s.ty = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1); s.on = true; };
    stage.addEventListener('pointerdown', (e) => { s.down = true; stage.setPointerCapture(e.pointerId); pt(e); });
    stage.addEventListener('pointermove', (e) => { if (s.down || e.pointerType === 'mouse') pt(e); });
    const off = () => { s.down = false; s.on = false; s.tx = 0; s.ty = 0; };
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => stage.addEventListener(ev, off));
    card.style.transformStyle = 'preserve-3d';
    const holo = card.hasAttribute('data-holo');
    const last = {}; // dedupe writes: only touch the style when a value actually changes
    const put = (k, v) => { if (last[k] !== v) { last[k] = v; if (k === 't') card.style.transform = v; else card.style.setProperty(k, v); } };
    addTask('tilt', (dt, time) => {
      // idle sway so cards feel alive on touch devices before interaction
      const ix = s.on ? s.tx : Math.sin(time * 0.7) * 0.25, iy = s.on ? s.ty : Math.cos(time * 0.9) * 0.2;
      s.x = lerp(s.x, ix, 0.12); s.y = lerp(s.y, iy, 0.12);
      const m = (card.closest('#card-tilt') ? num(maxEl) : 14) * settings.get('intensity');
      put('t', `perspective(1000px) rotateY(${(s.x * m).toFixed(2)}deg) rotateX(${(-s.y * m).toFixed(2)}deg) ${s.on ? 'scale(1.03)' : ''}`);
      put('--gx', (50 + s.x * 50).toFixed(2) + '%'); put('--gy', (50 + s.y * 50).toFixed(2) + '%');
      put('--go', s.on ? '1' : '0.35');
      if (holo) { put('--hx', (50 + s.x * 45).toFixed(2) + '%'); put('--hy', (50 + s.y * 45).toFixed(2) + '%'); }
    }, { el: card, respectReduced: false });
    const demo = card.closest('.demo');
    if (demo && demo.id) registerDemo(demo.id, { reset() { off(); card.classList.remove('no-glare'); } });
  });
}

function neon() {
  const card = $('#neon-card'), fl = $('#neon-flicker');
  const apply = () => card.classList.toggle('flicker', fl.checked);
  fl.addEventListener('change', apply); apply();
  registerDemo('card-neon', { reset: apply });
}

function aborder() {
  const card = $('#aborder-card'), sel = $('#aborder-style');
  sel.addEventListener('change', () => (card.dataset.style = sel.value));
  registerDemo('card-aborder', { reset() { card.dataset.style = 'spin'; } });
}

function flip() {
  const card = $('#flip-card'), axis = $('#flip-axis'), hov = $('#flip-hover');
  card.dataset.axis = 'y';
  card.addEventListener('click', () => card.setAttribute('aria-pressed', String(card.getAttribute('aria-pressed') !== 'true')));
  axis.addEventListener('change', () => (card.dataset.axis = axis.value));
  hov.addEventListener('change', () => card.classList.toggle('hover-flip', hov.checked));
  registerDemo('card-flip', { reset() { card.setAttribute('aria-pressed', 'false'); card.dataset.axis = 'y'; card.classList.remove('hover-flip'); } });
}

/* FLIP: First, Last, Invert, Play */
function expand() {
  const card = $('#exp-card'), ease = $('#exp-ease');
  const toggle = (force) => {
    const first = card.getBoundingClientRect();
    const open = force ?? !card.classList.contains('is-open');
    card.classList.toggle('is-open', open); card.setAttribute('aria-expanded', String(open));
    const last = card.getBoundingClientRect();
    if (!env.motionOK) return;
    const dx = first.left - last.left, dy = first.top - last.top, sx = first.width / last.width, sy = first.height / last.height;
    card.animate([{ transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 650 / settings.get('speed'), easing: ease.value });
    // counter-scale the content so text does not stretch
    $$('.fx-kicker, strong, .exp-more', card).forEach((c) => c.animate([{ transformOrigin: '0 0', transform: `scale(${1 / sx}, ${1 / sy})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 650 / settings.get('speed'), easing: ease.value }));
  };
  card.addEventListener('click', () => toggle());
  card.addEventListener('keydown', (e) => { if (e.key === 'Escape' && card.classList.contains('is-open')) toggle(false); });
  registerDemo('card-expand', { reset: () => card.classList.contains('is-open') && toggle(false) });
}

function reveal() {
  const card = $('#reveal-card'), sel = $('#reveal-style');
  card.addEventListener('click', () => { const on = !card.classList.contains('is-on'); card.classList.toggle('is-on', on); card.setAttribute('aria-pressed', String(on)); });
  sel.addEventListener('change', () => (card.dataset.style = sel.value));
  registerDemo('card-reveal', { reset() { card.classList.remove('is-on'); card.setAttribute('aria-pressed', 'false'); card.dataset.style = 'slide'; } });
}

function light() {
  const st = $('#light-stage'), H = $('#light-h'), soft = $('#light-soft');
  const blocks = $$('.lit-block', st).map((el) => ({ el, fx: parseFloat(el.style.getPropertyValue('--x')) / 100, fy: parseFloat(el.style.getPropertyValue('--y')) / 100, sh: '', la: '' }));
  let W = st.clientWidth, Hh = st.clientHeight; // cached stage size (ResizeObserver) — no layout reads per frame
  new ResizeObserver(() => { W = st.clientWidth; Hh = st.clientHeight; }).observe(st);
  let tx = 0.5, ty = 0.3, x = 0.5, y = 0.3, user = false, down = false;
  const pt = (e) => { const r = st.getBoundingClientRect(); tx = clamp((e.clientX - r.left) / r.width, 0, 1); ty = clamp((e.clientY - r.top) / r.height, 0, 1); user = true; };
  st.addEventListener('pointerdown', (e) => { down = true; st.setPointerCapture(e.pointerId); pt(e); });
  st.addEventListener('pointermove', (e) => { if (down || e.pointerType === 'mouse') pt(e); });
  st.addEventListener('pointerup', () => (down = false));
  st.addEventListener('pointerleave', () => { if (!down) user = false; });
  addTask('light', (dt, time) => {
    if (!user) { tx = 0.5 + Math.cos(time * 0.6) * 0.38; ty = 0.45 + Math.sin(time * 0.9) * 0.35; }
    x = lerp(x, tx, 0.12); y = lerp(y, ty, 0.12);
    st.style.setProperty('--lx', (x * 100).toFixed(2) + '%'); st.style.setProperty('--ly', (y * 100).toFixed(2) + '%');
    const h = num(H), sf = num(soft), sk = settings.get('shadow');
    for (const b of blocks) {
      const dx = (b.fx - x) * W, dy = (b.fy - y) * Hh, d = Math.hypot(dx, dy) || 1;
      const len = Math.min(80, d * 0.25) * h * sk;
      const ox = (dx / d) * len, oy = (dy / d) * len;
      const sh = `${ox.toFixed(1)}px ${oy.toFixed(1)}px ${(sf + len * 0.4).toFixed(1)}px rgba(0,0,0,${(0.55 - Math.min(0.3, d / 1400)).toFixed(2)})`;
      const la = `${(Math.atan2(-dy, -dx) * 180 / Math.PI + 90).toFixed(1)}deg`;
      if (sh !== b.sh) { b.sh = sh; b.el.style.setProperty('--shadow', sh); }
      if (la !== b.la) { b.la = la; b.el.style.setProperty('--la', la); }
    }
  }, { el: st, respectReduced: false });
  registerDemo('card-light', { reset() { user = false; } });
}
