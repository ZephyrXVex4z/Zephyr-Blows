// 04 — Touch & gesture lab
import { $, $$, num, fitCanvas, registerDemo, clamp, lerp } from '../core/utils.js';
import { addTask } from '../core/loop.js';
import { settings, env, cssVar } from '../core/state.js';
import { toast } from './toast.js';

export function initTouch() {
  ripple(); press(); haptic(); touchTilt(); swipe(); carousel(); drag(); touchField(); selection();
}

/* ---------- TC·01 ripple ---------- */
function ripple() {
  const color = $('#ripple-color'), dur = $('#ripple-dur');
  const multi = () => [cssVar('--accent'), cssVar('--accent-2'), cssVar('--accent-3')][(Math.random() * 3) | 0];
  const spawn = (el, x, y) => {
    const r = el.getBoundingClientRect();
    const size = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)) * 2;
    const w = document.createElement('span');
    w.className = 'ripple-wave';
    const c = color.value;
    const inPrimary = el.classList.contains('btn--primary');
    w.style.cssText = `width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px;--rc:${
      c === 'light' || inPrimary ? 'rgba(255,255,255,.45)' : c === 'multi' ? `color-mix(in oklab, ${multi()} 55%, transparent)` : 'color-mix(in oklab, var(--accent) 40%, transparent)'}`;
    el.appendChild(w);
    const d = num(dur) * (settings.get('reducedMotion') ? 0.4 : 1);
    w.animate([{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: d, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => w.remove();
  };
  $$('.ripple').forEach((el) => {
    el.addEventListener('pointerdown', (e) => { const r = el.getBoundingClientRect(); spawn(el, e.clientX - r.left, e.clientY - r.top); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const r = el.getBoundingClientRect(); spawn(el, r.width / 2, r.height / 2); } });
  });
  registerDemo('demo-ripple', { reset() { $$('.ripple-wave').forEach((w) => w.remove()); } });
}

/* ---------- TC·02 press feedback + hold to confirm ---------- */
function press() {
  $$('.press').forEach((el) => {
    const down = () => el.classList.add('is-down'), up = () => el.classList.remove('is-down');
    el.addEventListener('pointerdown', down); ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach((ev) => el.addEventListener(ev, up));
    el.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) down(); });
    el.addEventListener('keyup', up);
  });
  const hold = $('#hold-btn'), fill = $('.hold-fill', hold), label = $('.hold-label', hold), timeEl = $('#hold-time');
  let anim = null;
  const start = () => {
    if (hold.classList.contains('is-done')) return;
    hold.classList.add('is-filling');
    anim = fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: num(timeEl), easing: 'linear', fill: 'forwards' });
    anim.onfinish = () => {
      hold.classList.add('is-done'); hold.classList.remove('is-filling'); label.textContent = 'Confirmado';
      if (navigator.vibrate && $('#haptic-vibrate')?.checked) navigator.vibrate(30);
      toast({ title: 'Acción confirmada', msg: 'Mantener evita confirmaciones accidentales.', type: 'success' });
    };
  };
  const cancel = () => {
    if (!anim || hold.classList.contains('is-done')) return;
    const cur = anim; anim = null; hold.classList.remove('is-filling');
    const p = cur.effect.getComputedTiming().progress || 0; cur.cancel();
    fill.animate([{ transform: `scaleX(${p})` }, { transform: 'scaleX(0)' }], { duration: 250, easing: 'ease-out' });
  };
  hold.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => hold.addEventListener(ev, cancel));
  hold.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } });
  hold.addEventListener('keyup', cancel);
  hold.addEventListener('contextmenu', (e) => e.preventDefault());
  registerDemo('demo-press', { reset() { anim && anim.cancel(); anim = null; hold.classList.remove('is-done', 'is-filling'); fill.getAnimations().forEach((a) => a.cancel()); label.textContent = 'Mantén para confirmar'; } });
}

/* ---------- TC·03 haptic (real vibration only when supported) ---------- */
function haptic() {
  const status = $('#haptic-status'), useVib = $('#haptic-vibrate');
  const supported = 'vibrate' in navigator && typeof navigator.vibrate === 'function';
  const PAT = { tap: [12], double: [14, 60, 14], success: [10, 40, 30], error: [60, 40, 60, 40, 60] };
  const setStatus = (extra = '') => {
    status.textContent = supported
      ? `Vibration API disponible${useVib.checked ? '' : ' (desactivada)'}${extra}`
      : `Este navegador no soporta vibración: solo respuesta visual${extra}`;
  };
  setStatus();
  useVib.addEventListener('change', () => setStatus());
  if (!supported) { useVib.disabled = true; useVib.checked = false; useVib.dataset.default = 'false'; }
  $$('.haptic').forEach((b) => b.addEventListener('click', () => {
    const p = b.dataset.pattern;
    b.classList.remove('is-buzz', 'is-buzz-err', 'is-buzz-ok'); void b.offsetWidth;
    b.classList.add(p === 'error' ? 'is-buzz-err' : 'is-buzz'); if (p === 'success') b.classList.add('is-buzz-ok');
    const s = document.createElement('span'); s.className = 'shock';
    if (p === 'error') s.style.setProperty('--sc', 'var(--danger)'); if (p === 'success') s.style.setProperty('--sc', 'var(--ok)');
    b.appendChild(s); s.addEventListener('animationend', () => s.remove());
    if (p === 'double') setTimeout(() => { const s2 = s.cloneNode(); b.appendChild(s2); s2.addEventListener('animationend', () => s2.remove()); }, 120);
    let vib = false;
    if (supported && useVib.checked) vib = navigator.vibrate(PAT[p]);
    setStatus(` · último: ${b.textContent}${vib ? ' (vibró)' : ''}`);
  }));
  $$('.haptic').forEach((b) => b.addEventListener('animationend', (e) => { if (e.target === b) b.classList.remove('is-buzz', 'is-buzz-err'); }));
  registerDemo('demo-haptic', { reset() { setStatus(); $$('.haptic').forEach((b) => b.classList.remove('is-buzz', 'is-buzz-err', 'is-buzz-ok')); } });
}

/* ---------- TC·04 touch tilt + gyroscope ---------- */
function touchTilt() {
  const card = $('#tt-card'), max = $('#tt-max'), gyroBtn = $('#tt-gyro');
  let tx = 0, ty = 0, x = 0, y = 0, gyro = false, dragging = false;
  const stage = card.parentElement; stage.style.touchAction = 'none';
  const point = (e) => { const r = card.getBoundingClientRect(); tx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1.2, 1.2); ty = clamp((e.clientY - r.top) / r.height * 2 - 1, -1.2, 1.2); };
  stage.addEventListener('pointerdown', (e) => { dragging = true; stage.setPointerCapture(e.pointerId); point(e); });
  stage.addEventListener('pointermove', (e) => { if (dragging || e.pointerType === 'mouse') point(e); });
  const release = () => { dragging = false; if (!gyro) { tx = 0; ty = 0; } };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => stage.addEventListener(ev, release));
  const onOrient = (e) => { if (e.gamma == null) return; tx = clamp(e.gamma / 30, -1, 1); ty = clamp((e.beta - 40) / 30, -1, 1); };
  if (!('DeviceOrientationEvent' in window)) { gyroBtn.disabled = true; gyroBtn.textContent = 'Giroscopio no disponible'; }
  gyroBtn.addEventListener('click', async () => {
    if (gyro) { window.removeEventListener('deviceorientation', onOrient); gyro = false; gyroBtn.textContent = 'Activar giroscopio'; tx = ty = 0; return; }
    try {
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') throw new Error('denied');
      }
      let got = false;
      const probe = (e) => { if (e.gamma != null) got = true; };
      window.addEventListener('deviceorientation', probe);
      window.addEventListener('deviceorientation', onOrient);
      gyro = true; gyroBtn.textContent = 'Desactivar giroscopio';
      setTimeout(() => { window.removeEventListener('deviceorientation', probe); if (!got && gyro) { toast({ title: 'Sin datos del giroscopio', msg: 'Este dispositivo no envía orientación. Usa el arrastre.', type: 'warn' }); gyroBtn.click(); } }, 1200);
    } catch { toast({ title: 'Permiso denegado', msg: 'No se pudo acceder al sensor de orientación.', type: 'error' }); }
  });
  addTask('touchtilt', () => {
    x = lerp(x, tx, 0.14); y = lerp(y, ty, 0.14);
    const m = num(max) * settings.get('intensity');
    card.style.transform = `perspective(800px) rotateY(${x * m}deg) rotateX(${-y * m}deg)`;
    card.style.setProperty('--sx', (50 + x * 50) + '%'); card.style.setProperty('--sy', (50 + y * 50) + '%');
  }, { el: card, respectReduced: false });
  registerDemo('demo-touchtilt', { reset() { tx = ty = 0; } });
}

/* ---------- TC·05 swipe stack ---------- */
const SWIPE_DATA = [
  ['Aurora', 'Fondo · Canvas 2D', 'linear-gradient(160deg,#1b5e57,#0a1f2b 60%,#3fd5ff)'],
  ['Glitch', 'Botón · CSS', 'linear-gradient(160deg,#ff6b4a,#3a0f1a)'],
  ['Shader', 'WebGL · GLSL', 'linear-gradient(160deg,#6a4cff,#120a2e 70%,#c6ff4a)'],
  ['Magnético', 'Cursor · JS', 'linear-gradient(160deg,#c6ff4a,#1f2a08)'],
  ['Holograma', 'Tarjeta · CSS', 'linear-gradient(160deg,#ff9de2,#2b1440 60%,#7cf6ff)'],
];
function swipe() {
  const stack = $('#swipe-stack'), th = $('#swipe-th'), out = $('#swipe-result');
  let liked = 0, nope = 0;
  const build = () => {
    stack.innerHTML = '<div class="swipe-empty">Pila vacía · pulsa Reiniciar</div>';
    liked = nope = 0; out.textContent = 'Desliza a la derecha para aceptar';
    SWIPE_DATA.slice().reverse().forEach(([t, s, bg], i) => {
      const c = document.createElement('div'); c.className = 'swipe-card'; c.style.setProperty('--sw-bg', bg);
      c.innerHTML = `<span class="stamp stamp--yes">Sí</span><span class="stamp stamp--no">No</span><strong></strong><small></small>`;
      c.querySelector('strong').textContent = t; c.querySelector('small').textContent = s;
      stack.appendChild(c);
    });
    layout(); $$('.swipe-card', stack).forEach(bind);
  };
  const cards = () => $$('.swipe-card:not(.is-gone)', stack);
  const layout = () => {
    const cs = cards().reverse();
    cs.forEach((c, i) => { c.style.transition = 'transform .35s cubic-bezier(.16,1,.3,1)'; c.style.transform = `translateY(${i * 10}px) scale(${1 - i * 0.05})`; c.style.zIndex = 10 - i; c.style.pointerEvents = i === 0 ? 'auto' : 'none'; });
  };
  const fling = (c, dir) => {
    c.classList.add('is-gone'); c.style.pointerEvents = 'none';
    dir > 0 ? liked++ : nope++;
    out.textContent = `${dir > 0 ? 'Aceptada' : 'Descartada'}: ${c.querySelector('strong').textContent} · ${liked} sí / ${nope} no`;
    c.style.transition = 'transform .45s cubic-bezier(.3,.7,.4,1), opacity .45s';
    c.style.transform = `translate(${dir * 140}%, -10%) rotate(${dir * 30}deg)`; c.style.opacity = 0;
    c.querySelector(dir > 0 ? '.stamp--yes' : '.stamp--no').style.opacity = 1;
    setTimeout(() => c.remove(), 460); layout();
  };
  function bind(c) {
    let sx = 0, sy = 0, dx = 0, dy = 0, on = false;
    c.addEventListener('pointerdown', (e) => { on = true; sx = e.clientX; sy = e.clientY; dx = dy = 0; c.setPointerCapture(e.pointerId); c.style.transition = 'none'; });
    c.addEventListener('pointermove', (e) => {
      if (!on) return; dx = e.clientX - sx; dy = e.clientY - sy;
      c.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx * 0.08}deg)`;
      const t = num(th);
      c.querySelector('.stamp--yes').style.opacity = clamp(dx / t, 0, 1);
      c.querySelector('.stamp--no').style.opacity = clamp(-dx / t, 0, 1);
    });
    const end = () => {
      if (!on) return; on = false;
      if (Math.abs(dx) > num(th)) fling(c, Math.sign(dx));
      else { c.style.transition = 'transform .5s cubic-bezier(.34,1.56,.64,1)'; c.style.transform = 'none'; $$('.stamp', c).forEach((s) => (s.style.opacity = 0)); }
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  }
  const top = () => cards().pop();
  $('#swipe-yes').addEventListener('click', () => { const c = top(); c && fling(c, 1); });
  $('#swipe-no').addEventListener('click', () => { const c = top(); c && fling(c, -1); });
  build();
  registerDemo('demo-swipe', { reset: build });
}

/* ---------- TC·06 carousel with inertia + snap ---------- */
const SLIDES = [
  ['01 · Mesh', 'Gradientes en malla', 'radial-gradient(circle at 20% 20%,#c6ff4a,transparent 50%),radial-gradient(circle at 80% 70%,#3fd5ff,transparent 55%),#101418'],
  ['02 · Neon', 'Brillo y bordes', 'linear-gradient(135deg,#ff6b4a,#2a0b12)'],
  ['03 · Cristal', 'Glassmorphism', 'linear-gradient(135deg,#3fd5ff,#0b1a2a)'],
  ['04 · Partículas', 'Canvas 2D', 'radial-gradient(circle at 50% 120%,#6a4cff,#0b0a1a 70%)'],
  ['05 · Shaders', 'WebGL', 'conic-gradient(from 90deg at 30% 60%,#c6ff4a,#3fd5ff,#ff6b4a,#c6ff4a)'],
  ['06 · Física', 'Inercia y resortes', 'linear-gradient(135deg,#f5d76e,#3a2a05)'],
];
function carousel() {
  const vp = $('#carousel'), track = $('#carousel-track'), dots = $('#car-dots'), fr = $('#car-friction'), snap = $('#car-snap');
  track.innerHTML = SLIDES.map(([a, b, bg]) => `<div class="car-slide" style="--cs-bg:${bg}" role="group" aria-roledescription="diapositiva" aria-label="${a}"><strong>${a}</strong><span>${b}</span></div>`).join('');
  dots.innerHTML = SLIDES.map((s, i) => `<button type="button" aria-label="Ir a la diapositiva ${i + 1}"></button>`).join('');
  const slides = $$('.car-slide', track), dotBtns = $$('button', dots);
  let x = 0, v = 0, target = null, dragging = false, lastX = 0, lastT = 0, cur = -1, moved = 0;
  const offsets = () => slides.map((s) => -(s.offsetLeft - (vp.clientWidth - s.offsetWidth) / 2));
  const bounds = () => { const o = offsets(); return [o[o.length - 1], o[0]]; };
  const nearest = () => { const o = offsets(); let bi = 0; o.forEach((p, i) => { if (Math.abs(p - x) < Math.abs(o[bi] - x)) bi = i; }); return bi; };
  const goTo = (i) => { i = clamp(i, 0, slides.length - 1); target = offsets()[i]; v = 0; };
  vp.addEventListener('pointerdown', (e) => { dragging = true; target = null; lastX = e.clientX; lastT = performance.now(); v = 0; moved = 0; vp.setPointerCapture(e.pointerId); });
  vp.addEventListener('pointermove', (e) => {
    if (!dragging) return; const now = performance.now(); const dx = e.clientX - lastX; moved += Math.abs(dx);
    const [lo, hi] = bounds(); const over = x > hi || x < lo; x += over ? dx * 0.35 : dx;
    v = dx / Math.max(1, now - lastT) * 16; lastX = e.clientX; lastT = now;
  });
  const end = () => {
    if (!dragging) return; dragging = false;
    if (snap.checked) { const proj = x + v * (1 / (1 - num(fr))) * 0.6; const o = offsets(); let bi = 0; o.forEach((p, i) => { if (Math.abs(p - proj) < Math.abs(o[bi] - proj)) bi = i; }); goTo(bi); }
  };
  vp.addEventListener('pointerup', end); vp.addEventListener('pointercancel', end);
  vp.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); goTo(nearest() + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(nearest() - 1); } });
  $('#car-prev').addEventListener('click', () => goTo(nearest() - 1));
  $('#car-next').addEventListener('click', () => goTo(nearest() + 1));
  dotBtns.forEach((b, i) => b.addEventListener('click', () => goTo(i)));
  addTask('carousel', () => {
    const [lo, hi] = bounds();
    if (!dragging) {
      if (target != null) { x = lerp(x, target, 0.14); if (Math.abs(target - x) < 0.3) { x = target; target = null; } }
      else { x += v; v *= num(fr); if (x > hi) { x = lerp(x, hi, 0.15); v *= 0.5; } if (x < lo) { x = lerp(x, lo, 0.15); v *= 0.5; } }
    }
    track.style.transform = `translate3d(${x}px,0,0)`;
    const n = nearest();
    if (n !== cur) { cur = n; slides.forEach((s, i) => s.classList.toggle('is-current', i === n)); dotBtns.forEach((b, i) => b.setAttribute('aria-current', String(i === n))); }
  }, { el: vp, ignoreSpeed: true, respectReduced: false });
  requestAnimationFrame(() => { x = offsets()[0]; });
  new ResizeObserver(() => goTo(Math.max(0, cur))).observe(vp);
  registerDemo('demo-carousel', { reset() { goTo(0); } });
}

/* ---------- TC·07 drag with inertia + drop zone ---------- */
function drag() {
  const area = $('#drag-area'), zone = $('#drop-zone'), count = $('#drop-count'), inertia = $('#drag-inertia'), grid = $('#drag-grid');
  const COLORS = ['var(--accent)', 'var(--accent-2)', 'var(--accent-3)', '#f5d76e'];
  let tokens = [];
  const build = () => {
    $$('.drag-token', area).forEach((t) => t.remove()); tokens = [];
    COLORS.forEach((c, i) => {
      const el = document.createElement('div'); el.className = 'drag-token'; el.style.setProperty('--tk', c); el.textContent = ['A', 'B', 'C', 'D'][i];
      el.setAttribute('aria-label', `Ficha ${el.textContent}`); el.tabIndex = 0;
      area.appendChild(el);
      const t = { el, x: 20 + (i % 2) * 84, y: 20 + Math.floor(i / 2) * 84, vx: 0, vy: 0, drag: false, in: false };
      tokens.push(t); bindToken(t);
    });
    count.textContent = '0';
  };
  const updateIn = () => {
    const z = zone.getBoundingClientRect(), a = area.getBoundingClientRect(); let n = 0;
    tokens.forEach((t) => { const cx = a.left + t.x + 32, cy = a.top + t.y + 32; t.in = cx > z.left && cx < z.right && cy > z.top && cy < z.bottom; t.el.classList.toggle('is-in', t.in); if (t.in) n++; });
    count.textContent = n; return n;
  };
  function bindToken(t) {
    let ox = 0, oy = 0, lx = 0, ly = 0, lt = 0;
    t.el.addEventListener('pointerdown', (e) => {
      t.drag = true; t.el.classList.add('is-dragging'); t.el.setPointerCapture(e.pointerId);
      const a = area.getBoundingClientRect(); ox = e.clientX - a.left - t.x; oy = e.clientY - a.top - t.y; lx = e.clientX; ly = e.clientY; lt = performance.now(); t.vx = t.vy = 0;
    });
    t.el.addEventListener('pointermove', (e) => {
      if (!t.drag) return; const a = area.getBoundingClientRect(); const now = performance.now(); const dtm = Math.max(1, now - lt);
      t.vx = (e.clientX - lx) / dtm * 16; t.vy = (e.clientY - ly) / dtm * 16; lx = e.clientX; ly = e.clientY; lt = now;
      t.x = e.clientX - a.left - ox; t.y = e.clientY - a.top - oy;
      zone.classList.toggle('is-hot', tokens.some((q) => q === t) && (() => { const z = zone.getBoundingClientRect(); return e.clientX > z.left && e.clientX < z.right && e.clientY > z.top && e.clientY < z.bottom; })());
    });
    const end = () => {
      if (!t.drag) return; t.drag = false; t.el.classList.remove('is-dragging'); zone.classList.remove('is-hot');
      if (!inertia.checked) { t.vx = t.vy = 0; }
      if (grid.checked) { t.vx = t.vy = 0; t.x = Math.round((t.x - 8) / 40) * 40 + 8; t.y = Math.round((t.y - 8) / 40) * 40 + 8; }
      const before = +count.textContent; const n = updateIn();
      if (n > before) zone.animate([{ transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    };
    t.el.addEventListener('pointerup', end); t.el.addEventListener('pointercancel', end);
    t.el.addEventListener('keydown', (e) => {
      const s = e.shiftKey ? 40 : 12; const m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
      if (m) { e.preventDefault(); t.x += m[0]; t.y += m[1]; t.vx = t.vy = 0; updateIn(); }
    });
  }
  grid.addEventListener('change', () => area.classList.toggle('grid-on', grid.checked));
  addTask('drag', () => {
    const W = area.clientWidth - 64, H = area.clientHeight - 64; let moving = false;
    for (const t of tokens) {
      if (!t.drag && (Math.abs(t.vx) > 0.05 || Math.abs(t.vy) > 0.05)) {
        t.x += t.vx; t.y += t.vy; t.vx *= 0.94; t.vy *= 0.94; moving = true;
        if (t.x < 0) { t.x = 0; t.vx *= -0.6; } if (t.x > W) { t.x = W; t.vx *= -0.6; }
        if (t.y < 0) { t.y = 0; t.vy *= -0.6; } if (t.y > H) { t.y = H; t.vy *= -0.6; }
      } else if (!t.drag) { t.x = clamp(t.x, 0, Math.max(0, W)); t.y = clamp(t.y, 0, Math.max(0, H)); }
      t.el.style.transform = `translate3d(${t.x}px, ${t.y}px, 0)`;
    }
    if (moving) updateIn();
  }, { el: area, ignoreSpeed: true, respectReduced: false });
  build();
  registerDemo('demo-drag', { reset() { build(); area.classList.remove('grid-on'); } });
}

/* ---------- TC·08 multitouch reactive field ---------- */
function touchField() {
  const c = $('#tf-canvas'), badge = $('#tf-count'), R = $('#tf-r'), K = $('#tf-k');
  let pts = [];
  const view = fitCanvas(c, { onResize: ({ w, h }) => build(w, h) });
  function build(w, h) {
    pts = []; const gap = w < 420 ? 22 : 26;
    for (let y = gap / 2; y < h; y += gap) for (let x = gap / 2; x < w; x += gap) pts.push({ ox: x, oy: y, x, y, vx: 0, vy: 0 });
  }
  build(view.w, view.h);
  c.style.touchAction = 'none';
  const touches = new Map();
  const upd = () => (badge.textContent = `${touches.size} contacto${touches.size === 1 ? '' : 's'}`);
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); const r = c.getBoundingClientRect(); touches.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top, down: true }); upd(); });
  c.addEventListener('pointermove', (e) => {
    const r = c.getBoundingClientRect(); const p = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (touches.has(e.pointerId) || e.pointerType === 'mouse') touches.set(e.pointerId, { ...p, down: touches.get(e.pointerId)?.down || false });
  });
  const lift = (e) => { touches.delete(e.pointerId); upd(); };
  c.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') { const t = touches.get(e.pointerId); if (t) t.down = false; } else lift(e); upd(); });
  c.addEventListener('pointercancel', lift); c.addEventListener('pointerleave', lift);
  let rgbA = cssVar('--accent'), rgbB = cssVar('--accent-3');
  settings.subscribe(() => requestAnimationFrame(() => { rgbA = cssVar('--accent'); rgbB = cssVar('--accent-3'); }));
  addTask('touchfield', (dt, time) => {
    const { ctx, w, h } = view; const rad = num(R), k = num(K);
    const srcs = [...touches.values()];
    if (!srcs.length) srcs.push({ x: w / 2 + Math.cos(time * 0.9) * w * 0.3, y: h / 2 + Math.sin(time * 1.3) * h * 0.3, down: false, ghost: true });
    ctx.clearRect(0, 0, w, h);
    for (const p of pts) {
      let fx = 0, fy = 0, heat = 0;
      for (const s of srcs) {
        const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1, rr = s.down ? rad * 1.3 : rad;
        if (d < rr) { const f = (1 - d / rr) * (s.down ? 9 : 5) * (s.ghost ? 0.6 : 1); fx += dx / d * f; fy += dy / d * f; heat = Math.max(heat, 1 - d / rr); }
      }
      p.vx += fx + (p.ox - p.x) * k; p.vy += fy + (p.oy - p.y) * k; p.vx *= 0.82; p.vy *= 0.82; p.x += p.vx; p.y += p.vy;
      const disp = Math.min(1, Math.hypot(p.x - p.ox, p.y - p.oy) / 30);
      ctx.fillStyle = disp > 0.05 || heat > 0 ? (heat > 0.5 ? rgbA : rgbB) : 'rgba(255,255,255,.28)';
      ctx.globalAlpha = 0.35 + Math.max(disp, heat) * 0.65;
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.4 + disp * 2.4, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, { el: c, respectReduced: false });
  registerDemo('demo-touchfield', { reset() { build(view.w, view.h); touches.clear(); upd(); } });
}

/* ---------- TC·09 selection feedback ---------- */
function selection() {
  const chips = $$('#sel-chips .sel-chip'), multi = $('#sel-multi'), plans = $('#sel-plans'), sum = $('#sel-summary');
  const initial = chips.map((c) => c.getAttribute('aria-pressed'));
  const summary = () => {
    const on = chips.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.textContent.trim());
    const plan = plans.querySelector('input:checked');
    sum.textContent = `${on.length ? on.join(', ') : 'Sin intereses'} · Plan ${plan ? plan.closest('label').querySelector('b').textContent : '—'}`;
  };
  chips.forEach((c) => c.addEventListener('click', () => {
    const now = c.getAttribute('aria-pressed') !== 'true';
    if (!multi.checked) chips.forEach((o) => o.setAttribute('aria-pressed', 'false'));
    c.setAttribute('aria-pressed', String(now));
    if (now) c.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    summary();
  }));
  multi.addEventListener('change', () => {
    if (!multi.checked) { const on = chips.filter((c) => c.getAttribute('aria-pressed') === 'true'); on.slice(1).forEach((c) => c.setAttribute('aria-pressed', 'false')); summary(); }
  });
  plans.addEventListener('change', (e) => { const s = e.target.closest('label').querySelector('span'); s.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' }); summary(); });
  summary();
  registerDemo('demo-select', { reset() { chips.forEach((c, i) => c.setAttribute('aria-pressed', initial[i])); summary(); } });
}
