// 03 — Cursor lab + global custom cursor & trail
import { $, $$, num, fitCanvas, registerDemo, rand, lerp, clamp, toHex, hexToRgb, onInput } from '../core/utils.js';
import { addTask } from '../core/loop.js';
import { settings, env, cssVar } from '../core/state.js';

const accentRGB = () => { const { r, g, b } = hexToRgb(toHex(cssVar('--accent'))); return `${r},${g},${b}`; };

export function initCursor() {
  globalCursor(); trailDemo(); particlesDemo(); magnetic(); spotlight(); proximity(); distort(); glowBorder(); cursorStyle();
}

/* ---------- Global cursor (dot + lagging ring + light trail) ---------- */
function globalCursor() {
  const root = $('.cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('.cursor__label');
  const tc = $('#cursor-trail');
  const view = fitCanvas(tc);
  const m = { x: innerWidth / 2, y: innerHeight / 2 }, r = { x: m.x, y: m.y };
  const hist = [];
  let seen = false;
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    m.x = e.clientX; m.y = e.clientY; seen = true;
    const t = e.target.closest ? e.target : null;
    const interactive = t && t.closest('a, button, [role=button], input, select, label, summary, [data-tilt], .magnetic');
    root.classList.toggle('is-hover', !!interactive);
    const styled = t && t.closest('[data-cursor]');
    root.dataset.style = styled ? styled.dataset.cursor : '';
    const lab = t && t.closest('[data-cursor-label]');
    label.textContent = lab ? lab.dataset.cursorLabel : (styled && styled.dataset.cursor === 'label' ? 'Lab' : '');
  }, { passive: true });
  window.addEventListener('pointerdown', () => root.classList.add('is-down'));
  window.addEventListener('pointerup', () => root.classList.remove('is-down'));
  document.addEventListener('pointerleave', () => root.classList.add('is-hidden'));
  document.addEventListener('pointerenter', () => root.classList.remove('is-hidden'));
  let rgb = accentRGB(), idle = false;
  settings.subscribe((c) => { if ('accent' in c || 'theme' in c) requestAnimationFrame(() => (rgb = accentRGB())); });
  addTask('cursor', () => {
    if (!settings.get('cursor') || !env.hover) { if (hist.length) { hist.length = 0; view.ctx.clearRect(0, 0, view.w, view.h); } return; }
    // Idle: pointer still, ring settled and trail fully collapsed -> skip writes and redraws.
    const settled = Math.abs(r.x - m.x) < 0.1 && Math.abs(r.y - m.y) < 0.1;
    const last = hist[hist.length - 1];
    const still = !last || (last.x === m.x && last.y === m.y);
    if (settled && still && seen && hist.length && hist[0].x === m.x && hist[0].y === m.y) {
      if (!idle) { idle = true; dot.style.transform = `translate(${m.x}px, ${m.y}px)`; ring.style.transform = `translate(${m.x}px, ${m.y}px)`; view.ctx.clearRect(0, 0, view.w, view.h); }
      return;
    }
    idle = false;
    r.x = lerp(r.x, m.x, 0.18); r.y = lerp(r.y, m.y, 0.18);
    dot.style.transform = `translate(${m.x}px, ${m.y}px)`;
    ring.style.transform = `translate(${r.x}px, ${r.y}px)`;
    if (!seen) return;
    hist.push({ x: m.x, y: m.y }); if (hist.length > 18) hist.shift();
    const ctx = view.ctx; ctx.clearRect(0, 0, view.w, view.h);
    const k = settings.get('intensity');
    if (k <= 0 || root.dataset.style === 'blend') return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < hist.length; i++) {
      const p = i / hist.length;
      ctx.strokeStyle = `rgba(${rgb},${p * 0.45 * Math.min(k, 1.5)})`;
      ctx.lineWidth = p * 5;
      ctx.beginPath(); ctx.moveTo(hist[i - 1].x, hist[i - 1].y); ctx.lineTo(hist[i].x, hist[i].y); ctx.stroke();
    }
  }, { ignoreSpeed: true, respectReduced: false });
}

function cursorStyle() {
  const stage = $('#cs-stage'), sel = $('#cs-style'), note = $('#cs-note');
  const names = { ring: 'anillo', dot: 'punto', cross: 'mira', blend: 'fusión', label: 'etiqueta' };
  const apply = () => { stage.dataset.cursor = sel.value; note.textContent = (env.hover ? 'Estilo: ' : 'Cursor solo con ratón · estilo: ') + names[sel.value]; };
  sel.addEventListener('change', apply); apply();
  registerDemo('demo-cursorstyle', { reset: apply });
}

/* ---------- CU·02 trail ---------- */
function trailDemo() {
  const c = $('#trail-canvas'), view = fitCanvas(c);
  const mode = $('#trail-mode'), len = $('#trail-len'), wid = $('#trail-width');
  let pts = []; let target = null; let idle = 0;
  c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); target = { x: e.clientX - r.left, y: e.clientY - r.top }; idle = 0; });
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); });
  let rgb = accentRGB();
  settings.subscribe(() => requestAnimationFrame(() => (rgb = accentRGB())));
  addTask('trail', (dt, time) => {
    const { ctx, w, h } = view; idle += dt;
    // autopilot lissajous when idle so the demo is alive
    const p = idle > 1.5 || !target ? { x: w / 2 + Math.sin(time * 1.3) * w * 0.32, y: h / 2 + Math.sin(time * 2.1) * h * 0.28 } : target;
    pts.push({ ...p }); const L = num(len); while (pts.length > L) pts.shift();
    ctx.clearRect(0, 0, w, h);
    const W = num(wid), m = mode.value;
    if (m === 'dots') {
      pts.forEach((q, i) => { const t = i / pts.length; ctx.fillStyle = `rgba(${rgb},${t})`; ctx.beginPath(); ctx.arc(q.x, q.y, W * 0.5 * t + 1, 0, 7); ctx.fill(); });
      return;
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (m === 'neon') { ctx.shadowBlur = 18 * settings.get('glow'); ctx.shadowColor = `rgb(${rgb})`; }
    for (let i = 2; i < pts.length; i++) {
      const t = i / pts.length;
      const a = pts[i - 2], b = pts[i - 1], q = pts[i];
      const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, m2 = { x: (b.x + q.x) / 2, y: (b.y + q.y) / 2 };
      ctx.strokeStyle = m === 'neon' ? `rgba(255,255,255,${t})` : `rgba(${rgb},${t})`;
      ctx.lineWidth = (m === 'neon' ? W * 0.4 : W) * t;
      ctx.beginPath(); ctx.moveTo(m1.x, m1.y); ctx.quadraticCurveTo(b.x, b.y, m2.x, m2.y); ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }, { el: c });
  registerDemo('demo-trail', { reset() { pts = []; target = null; } });
}

/* ---------- CU·03 particles following pointer ---------- */
function particlesDemo() {
  const c = $('#cp-canvas'), view = fitCanvas(c);
  const type = $('#cp-type'), rate = $('#cp-rate'), grav = $('#cp-grav');
  let ps = []; let p = null, prev = null, idle = 10;
  const COLORS = () => [cssVar('--accent'), cssVar('--accent-2'), cssVar('--accent-3'), '#ffffff'];
  let cols = COLORS(); settings.subscribe(() => requestAnimationFrame(() => (cols = COLORS())));
  const emit = (x, y, n, vx = 0, vy = 0, burst = false) => {
    for (let i = 0; i < n; i++) {
      if (ps.length > env.budget(900)) ps.shift();
      const a = rand(0, Math.PI * 2), s = burst ? rand(80, 420) : rand(10, 90);
      ps.push({ x, y, vx: Math.cos(a) * s + vx * 0.3, vy: Math.sin(a) * s + vy * 0.3, life: 1, max: rand(0.6, 1.6), r: rand(1.5, 4.5), c: cols[(Math.random() * cols.length) | 0], rot: rand(0, 6), vr: rand(-8, 8) });
    }
  };
  c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); prev = p; p = { x: e.clientX - r.left, y: e.clientY - r.top }; idle = 0; });
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); const r = c.getBoundingClientRect(); emit(e.clientX - r.left, e.clientY - r.top, 60, 0, 0, true); });
  addTask('cparticles', (dt, time) => {
    const { ctx, w, h } = view; idle += dt;
    const src = idle > 1.5 || !p ? { x: w / 2 + Math.cos(time) * w * 0.3, y: h / 2 + Math.sin(time * 1.7) * h * 0.25 } : p;
    const vx = prev && idle < 1.5 ? (p.x - prev.x) / Math.max(dt, 0.001) : 0, vy = prev && idle < 1.5 ? (p.y - prev.y) / Math.max(dt, 0.001) : 0;
    emit(src.x, src.y, num(rate), clamp(vx, -800, 800), clamp(vy, -800, 800));
    const g = num(grav), t = type.value;
    ctx.clearRect(0, 0, w, h);
    for (let i = ps.length - 1; i >= 0; i--) {
      const q = ps[i];
      q.life -= dt / q.max; if (q.life <= 0) { ps.splice(i, 1); continue; }
      q.vy += (t === 'bubbles' ? -Math.abs(g) * 0.4 : g) * dt; q.vx *= 0.985; q.vy *= 0.985;
      if (t === 'bubbles') q.vx += Math.sin(time * 4 + q.rot) * 4;
      q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
      ctx.globalAlpha = Math.min(1, q.life * 1.5);
      if (t === 'sparks') { ctx.strokeStyle = q.c; ctx.lineWidth = q.r * 0.6; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.04, q.y - q.vy * 0.04); ctx.stroke(); }
      else if (t === 'bubbles') { ctx.strokeStyle = q.c; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * 2.2 * (1.4 - q.life * 0.4), 0, 7); ctx.stroke(); }
      else { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.fillStyle = q.c; ctx.fillRect(-q.r, -q.r * 0.5, q.r * 2, q.r); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
  }, { el: c });
  registerDemo('demo-cparticles', { reset() { ps = []; } });
}

/* ---------- CU·04 magnetic buttons (also used by hero CTAs) ---------- */
function magnetic() {
  const strength = $('#mag-strength'), radius = $('#mag-radius');
  const items = $$('.magnetic').map((el) => ({ el, inner: el.querySelector('span, svg'), x: 0, y: 0, tx: 0, ty: 0, cx: 0, cy: 0, half: 0, on: false, idle: true }));
  let mx = -9999, my = -9999, moved = true, dirty = true;
  // Rects are cached and only re-measured after scroll/resize, so the task never forces layout.
  const invalidate = () => { dirty = true; moved = true; };
  window.addEventListener('scroll', invalidate, { passive: true });
  window.addEventListener('resize', invalidate, { passive: true });
  window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; moved = true; }, { passive: true });
  window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') { mx = my = -9999; moved = true; } });
  const measure = () => {
    for (const it of items) {
      const r = it.el.getBoundingClientRect();
      it.on = r.bottom > 0 && r.top < innerHeight && r.width > 0;
      it.cx = r.left + r.width / 2 - it.x; it.cy = r.top + r.height / 2 - it.y; it.half = Math.max(r.width, r.height) / 2;
    }
    dirty = false;
  };
  addTask('magnetic', () => {
    if (!moved && items.every((it) => it.idle)) return; // nothing to do this frame
    if (dirty) measure();
    moved = false;
    const S = num(strength) * settings.get('intensity'), R = num(radius);
    for (const it of items) {
      if (!it.on) continue;
      const dx = mx - it.cx, dy = my - it.cy; const d = Math.hypot(dx, dy);
      const reach = R + it.half;
      if (d < reach) { const f = 1 - d / reach; it.tx = dx * S * (0.4 + f * 0.6); it.ty = dy * S * (0.4 + f * 0.6); } else { it.tx = 0; it.ty = 0; }
      it.x = lerp(it.x, it.tx, 0.16); it.y = lerp(it.y, it.ty, 0.16);
      if (Math.abs(it.x) < 0.05 && Math.abs(it.y) < 0.05 && !it.tx) {
        if (!it.idle) { it.x = it.y = 0; it.el.style.transform = ''; if (it.inner) it.inner.style.transform = ''; it.idle = true; }
        continue;
      }
      it.idle = false;
      it.el.style.transform = `translate(${it.x}px, ${it.y}px)`;
      if (it.inner) it.inner.style.transform = `translate(${it.x * 0.35}px, ${it.y * 0.35}px)`;
    }
  }, { ignoreSpeed: true, respectReduced: false });
  registerDemo('demo-magnetic', { reset() { items.forEach((i) => { i.x = i.y = 0; }); } });
}

/* ---------- CU·05 spotlight ---------- */
function spotlight() {
  const st = $('#spot-stage');
  let tx = 0.5, ty = 0.5, x = 0.5, y = 0.5, active = false;
  st.addEventListener('pointermove', (e) => { const r = st.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height; active = true; });
  st.addEventListener('pointerleave', () => (active = false));
  addTask('spot', (dt, time) => {
    if (!active) { tx = 0.5 + Math.sin(time * 0.8) * 0.3; ty = 0.5 + Math.cos(time * 1.1) * 0.25; }
    x = lerp(x, tx, 0.15); y = lerp(y, ty, 0.15);
    st.style.setProperty('--mx', (x * 100).toFixed(2) + '%'); st.style.setProperty('--my', (y * 100).toFixed(2) + '%');
  }, { el: st });
  registerDemo('demo-spotlight', { reset() { x = y = tx = ty = 0.5; } });
}

/* ---------- CU·06 proximity grid ---------- */
function proximity() {
  const grid = $('#prox-grid'), R = $('#prox-r'), K = $('#prox-k');
  let cells = [];
  const build = () => {
    const w = grid.clientWidth; const cols = w < 400 ? 8 : w < 700 ? 10 : 14; const rows = Math.max(4, Math.round((grid.clientHeight || 220) / (w / cols)));
    grid.style.setProperty('--cols', cols);
    grid.innerHTML = '<i></i>'.repeat(cols * rows);
    cells = $$('i', grid).map((el) => ({ el, p: 0, s: '', x: 0, y: 0 }));
    layout();
  };
  // Cell centres are cached relative to the grid (re-measured only on resize), so each frame
  // costs one rect read instead of one forced layout per cell.
  const layout = () => {
    const gr = grid.getBoundingClientRect();
    for (const c of cells) { const r = c.el.getBoundingClientRect(); c.x = r.left - gr.left + r.width / 2; c.y = r.top - gr.top + r.height / 2; }
  };
  let mx = -999, my = -999, active = false;
  const st = grid.parentElement;
  st.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; active = true; });
  st.addEventListener('pointerleave', () => (active = false));
  new ResizeObserver(build).observe(grid);
  addTask('prox', (dt, time) => {
    const rad = num(R), k = num(K);
    const gr = grid.getBoundingClientRect();
    const px = active ? mx - gr.left : gr.width / 2 + Math.cos(time) * gr.width * 0.35, py = active ? my - gr.top : gr.height / 2 + Math.sin(time * 1.4) * gr.height * 0.3;
    for (const c of cells) {
      const d = Math.hypot(c.x - px, c.y - py);
      const t = clamp(1 - d / rad, 0, 1) * k;
      c.p = lerp(c.p, t, 0.2);
      const v = c.p.toFixed(3);
      if (v !== c.s) { c.s = v; c.el.style.setProperty('--p', v); } // skip unchanged writes
    }
  }, { el: grid });
  registerDemo('demo-proximity', { reset: build });
}

/* ---------- CU·07 distortion (SVG displacement driven by velocity) ---------- */
function distort() {
  const st = $('#distort-stage'), disp = $('#f-disp'), turb = $('#f-turb'), max = $('#distort-max'), freq = $('#distort-freq');
  let last = null, energy = 0;
  st.addEventListener('pointermove', (e) => {
    if (last) energy += Math.hypot(e.clientX - last.x, e.clientY - last.y) * 0.9;
    last = { x: e.clientX, y: e.clientY };
  });
  st.addEventListener('pointerleave', () => (last = null));
  st.addEventListener('pointerdown', () => (energy += 80));
  let dScale = '', dSeed = '';
  onInput(freq, () => turb.setAttribute('baseFrequency', `${freq.value} ${num(freq) * 2.5}`));
  addTask('distort', (dt, time) => {
    energy = Math.min(energy, num(max)) * 0.92;
    // At rest the displacement is 0: stop touching the SVG filter so it isn't re-rasterised every frame.
    const sc = (energy * settings.get('intensity')).toFixed(1);
    if (sc === '0.0' && dScale === sc) return;
    if (sc !== dScale) { dScale = sc; disp.setAttribute('scale', sc); }
    const seed = String(Math.floor(time * 6) % 50);
    if (seed !== dSeed) { dSeed = seed; turb.setAttribute('seed', seed); }
  }, { el: st });
  registerDemo('demo-distort', { reset() { energy = 0; turb.setAttribute('baseFrequency', '0.012 0.03'); } });
}

/* ---------- CU·08 glow border around elements ---------- */
function glowBorder() {
  const st = $('#gb-stage'), cards = $$('.gb-card', st), color = $('#gb-color'), surf = $('#gb-surface');
  st.addEventListener('pointermove', (e) => {
    for (const c of cards) { const r = c.getBoundingClientRect(); c.style.setProperty('--x', e.clientX - r.left + 'px'); c.style.setProperty('--y', e.clientY - r.top + 'px'); }
  });
  st.addEventListener('pointerleave', () => cards.forEach((c) => { c.style.setProperty('--x', '-999px'); c.style.setProperty('--y', '-999px'); }));
  onInput(color, () => st.style.setProperty('--gb-c', color.value));
  surf.addEventListener('change', () => cards.forEach((c) => c.style.setProperty('--surf', surf.checked ? 1 : 0)));
  registerDemo('demo-glowborder', { reset() { st.style.setProperty('--gb-c', color.value); } });
}
