// 02 — Animation showcase
import { $, $$, num, onInput, registerDemo, clamp, rand, lerp } from '../core/utils.js';
import { addTask } from '../core/loop.js';
import { settings } from '../core/state.js';

const speedK = () => 1 / settings.get('speed');

export function initAnimations() {
  entrances(); spring(); morph(); loops(); kinetic(); typewriter(); gradient(); floaters(); scrollAnim(); parallax(); reveal(); sectionTransitions();
}

/* ---------- AN·01 entrances ---------- */
function entrances() {
  const tiles = $$('#entr-grid span');
  const eff = $('#entr-effect'), stag = $('#entr-stagger'), dur = $('#entr-dur');
  const FRAMES = {
    fade: [{ opacity: 0 }, { opacity: 1 }],
    'slide-up': [{ opacity: 0, transform: 'translateY(60px)' }, { opacity: 1, transform: 'none' }],
    'slide-down': [{ opacity: 0, transform: 'translateY(-60px)' }, { opacity: 1, transform: 'none' }],
    'slide-left': [{ opacity: 0, transform: 'translateX(80px)' }, { opacity: 1, transform: 'none' }],
    'slide-right': [{ opacity: 0, transform: 'translateX(-80px)' }, { opacity: 1, transform: 'none' }],
    'zoom-in': [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'none' }],
    'zoom-out': [{ opacity: 0, transform: 'scale(1.8)' }, { opacity: 1, transform: 'none' }],
    flip: [{ opacity: 0, transform: 'rotateY(-100deg)' }, { opacity: 1, transform: 'none' }],
    blur: [{ opacity: 0, filter: 'blur(14px)', transform: 'scale(1.1)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }],
  };
  let visible = true;
  const run = (dir) => {
    const frames = FRAMES[eff.value];
    tiles.forEach((t, i) => {
      t.getAnimations().forEach((a) => a.cancel());
      const k = speedK();
      t.animate(dir === 'in' ? frames : [...frames].reverse(), {
        duration: num(dur) * k, delay: i * num(stag) * k, fill: 'both',
        easing: dir === 'in' ? 'cubic-bezier(.16,1,.3,1)' : 'cubic-bezier(.7,0,.84,0)',
      });
    });
    visible = dir === 'in';
  };
  $('#entr-in').addEventListener('click', () => run('in'));
  $('#entr-out').addEventListener('click', () => run('out'));
  eff.addEventListener('change', () => { run('in'); });
  document.addEventListener('effectlab:all-on', () => run('in'));
  // auto-play when first seen
  const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); run('in'); } }, { threshold: 0.4 });
  io.observe($('#demo-entrances'));
  registerDemo('demo-entrances', { reset() { tiles.forEach((t) => t.getAnimations().forEach((a) => a.cancel())); run('in'); } });
  void visible;
}

/* ---------- AN·02 bounce + elastic (physics) ---------- */
function spring() {
  const ball = $('#bounce-ball'), bPane = $('#bounce-pane');
  const box = $('#elastic-box'), target = $('#elastic-target'), ePane = $('#elastic-pane');
  const rest = $('#spring-rest'), K = $('#spring-k'), D = $('#spring-d');
  const b = { y: 0, v: 0 };
  const s = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, init: false };
  const drop = () => { b.y = 20; b.v = 0; const r = ePane.getBoundingClientRect(); s.tx = rand(40, r.width - 40); s.ty = rand(50, r.height - 40); };
  $('#spring-drop').addEventListener('click', drop);
  const moveTarget = (e) => { const r = ePane.getBoundingClientRect(); s.tx = clamp(e.clientX - r.left, 26, r.width - 26); s.ty = clamp(e.clientY - r.top, 26, r.height - 26); };
  ePane.addEventListener('pointerdown', (e) => { moveTarget(e); ePane.setPointerCapture(e.pointerId); });
  ePane.addEventListener('pointermove', (e) => { if (e.buttons) moveTarget(e); });
  ePane.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drop(); } });
  // Pane sizes cached via ResizeObserver: the task only writes transforms (no forced layout).
  let bH = bPane.clientHeight, eW = ePane.clientWidth, eH = ePane.clientHeight;
  const ro = new ResizeObserver(() => { bH = bPane.clientHeight; eW = ePane.clientWidth; eH = ePane.clientHeight; });
  ro.observe(bPane); ro.observe(ePane);
  addTask('spring', (dt) => {
    const h = bH - 20 - 44; // floor offset & ball size
    b.v += 1800 * dt; b.y += b.v * dt;
    if (b.y > h) { b.y = h; b.v = -b.v * num(rest); if (Math.abs(b.v) < 40) b.v = 0; }
    const squash = b.y >= h - 1 && Math.abs(b.v) > 80 ? 0.75 : 1;
    ball.style.transform = `translateY(${b.y}px) scale(${2 - squash}, ${squash})`;
    if (!s.init && eW) { s.x = s.tx = eW / 2; s.y = s.ty = eH / 2; s.init = true; }
    const k = num(K), d = num(D);
    const ax = -k * (s.x - s.tx) - d * s.vx, ay = -k * (s.y - s.ty) - d * s.vy;
    s.vx += ax * dt; s.vy += ay * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    const stretch = clamp(Math.hypot(s.vx, s.vy) / 1500, 0, 0.5);
    const ang = Math.atan2(s.vy, s.vx);
    box.style.transform = `translate(${s.x}px, ${s.y}px) rotate(${ang}rad) scale(${1 + stretch}, ${1 - stretch * 0.6})`;
    target.style.transform = `translate(${s.tx}px, ${s.ty}px)`;
  }, { el: $('#demo-spring') });
  drop();
  registerDemo('demo-spring', { reset() { drop(); const r = ePane.getBoundingClientRect(); s.x = s.tx = r.width / 2; s.y = s.ty = r.height / 2; s.vx = s.vy = 0; } });
}

/* ---------- AN·03 morph (polar point interpolation) ---------- */
function morph() {
  const path = $('#morph-path');
  const N = 96;
  const shapes = {
    circle: (a) => 90,
    star: (a) => { const k = (Math.cos(5 * a) + 1) / 2; return 45 + 55 * Math.pow(k, 1.6); },
    heart: (a) => { // heart via parametric, converted to radius approx
      const t = a; const x = 16 * Math.pow(Math.sin(t), 3); const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return Math.hypot(x, y) * 5.2;
    },
    square: (a) => 78 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) * 0.92,
    flower: (a) => 62 + 30 * Math.sin(6 * a),
  };
  // heart is parametric; generate points directly
  const pointsFor = (name) => {
    const pts = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (name === 'heart') {
        const x = 16 * Math.pow(Math.sin(a), 3), y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        pts.push([x * 5.4, y * 5.4 - 8]);
      } else {
        const r = shapes[name](a - Math.PI / 2);
        pts.push([Math.cos(a - Math.PI / 2) * r, Math.sin(a - Math.PI / 2) * r]);
      }
    }
    return pts;
  };
  const order = ['circle', 'star', 'heart', 'square', 'flower'];
  let from = pointsFor('circle'), to = from, cur = from.map((p) => [...p]), t = 1, current = 'circle', autoTimer = 0;
  const btns = $$('#morph-shapes button');
  const go = (name) => {
    from = cur.map((p) => [...p]); to = pointsFor(name); t = 0; current = name;
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shape === name)));
  };
  btns.forEach((b) => b.addEventListener('click', () => { autoTimer = 0; go(b.dataset.shape); }));
  const wobble = $('#morph-wobble'), auto = $('#morph-auto');
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const draw = (time) => {
    const e = ease(t); const w = num(wobble);
    let d = '';
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const wob = Math.sin(a * 3 + time * 2) * w * 0.5 + Math.cos(a * 5 - time * 1.4) * w * 0.5;
      const x = lerp(from[i][0], to[i][0], e), y = lerp(from[i][1], to[i][1], e);
      const len = Math.hypot(x, y) || 1;
      cur[i] = [x, y];
      const px = x + (x / len) * wob, py = y + (y / len) * wob;
      d += (i ? 'L' : 'M') + px.toFixed(2) + ' ' + py.toFixed(2);
    }
    path.setAttribute('d', d + 'Z');
  };
  draw(0);
  addTask('morph', (dt, time) => {
    if (t < 1) t = Math.min(1, t + dt / 1.1);
    if (auto.checked) { autoTimer += dt; if (autoTimer > 2.6) { autoTimer = 0; go(order[(order.indexOf(current) + 1) % order.length]); } }
    draw(time);
  }, { el: $('#demo-morph') });
  registerDemo('demo-morph', { reset() { cur = pointsFor('circle'); go('circle'); autoTimer = 0; } });
}

/* ---------- AN·04 infinite loops ---------- */
function loops() {
  const stage = $('.stage-loops'), run = $('#loops-run');
  run.addEventListener('change', () => stage.classList.toggle('is-paused', !run.checked));
  registerDemo('demo-loops', { reset() { stage.querySelectorAll('*').forEach((el) => el.getAnimations().forEach((a) => (a.currentTime = 0))); } });
}

/* ---------- AN·05 kinetic text ---------- */
function kinetic() {
  const el = $('#kinetic-text'), input = $('#kinetic-input'), mode = $('#kinetic-mode');
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=<>/';
  let scrambleId = 0;
  const split = () => {
    el.textContent = '';
    el.setAttribute('aria-label', input.value);
    [...input.value].forEach((c, i) => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; s.style.setProperty('--i', i); s.setAttribute('aria-hidden', 'true'); el.appendChild(s); });
    return $$('.ch', el);
  };
  const play = () => {
    const m = mode.value; const k = speedK();
    el.className = 'kinetic mode-' + m;
    const chars = split();
    cancelAnimationFrame(scrambleId);
    if (m === 'wave') chars.forEach((c, i) => c.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-0.45em) scale(1.15)', color: 'var(--accent)' }, { transform: 'translateY(0)' }], { duration: 700 * k, delay: i * 45 * k, easing: 'cubic-bezier(.34,1.56,.64,1)' }));
    if (m === 'rise') chars.forEach((c, i) => c.animate([{ transform: 'translateY(1em) rotate(12deg)', opacity: 0, filter: 'blur(6px)' }, { transform: 'none', opacity: 1, filter: 'blur(0)' }], { duration: 800 * k, delay: i * 35 * k, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
    if (m === 'glitch' || m === 'sweep') { void el.offsetWidth; el.classList.add('run'); }
    if (m === 'scramble') {
      const target = input.value; const start = performance.now(); const total = (600 + target.length * 40) * k;
      const step = (now) => {
        const p = (now - start) / total;
        chars.forEach((c, i) => {
          const reveal = i / target.length;
          if (p > reveal * 0.9 + 0.1 || target[i] === ' ') c.textContent = target[i];
          else { c.textContent = GLYPHS[(Math.random() * GLYPHS.length) | 0]; c.style.color = 'var(--accent)'; }
          if (c.textContent === target[i]) c.style.color = '';
        });
        if (p < 1) scrambleId = requestAnimationFrame(step);
      };
      scrambleId = requestAnimationFrame(step);
    }
  };
  $('#kinetic-play').addEventListener('click', play);
  mode.addEventListener('change', play);
  let tm; input.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(play, 350); });
  const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) play(); }, { threshold: 0.6 });
  io.observe(el);
  document.addEventListener('effectlab:all-on', play);
  registerDemo('demo-kinetic', { reset: play });
}

/* ---------- AN·06 typewriter ---------- */
function typewriter() {
  const out = $('#tw-out'), caret = $('#tw-caret'), lines = $('#tw-lines'), spd = $('#tw-speed'), style = $('#tw-caret-style'), loop = $('#tw-loop');
  let timer = 0, li = 0, ci = 0, deleting = false, token = 0;
  const phrases = () => lines.value.split('\n').map((s) => s.trim()).filter(Boolean);
  const tick = (my) => {
    if (my !== token) return;
    const list = phrases(); if (!list.length) return;
    const phrase = list[li % list.length];
    const base = num(spd) * speedK();
    caret.classList.add('is-typing');
    if (!deleting) {
      ci++; out.textContent = phrase.slice(0, ci);
      if (ci >= phrase.length) {
        caret.classList.remove('is-typing');
        if (!loop.checked && li >= list.length - 1) return;
        deleting = true; timer = setTimeout(() => tick(my), 1400 * speedK()); return;
      }
      const ch = phrase[ci - 1];
      const pause = /[.,;:]/.test(ch) ? base * 6 : ch === ' ' ? base * 1.6 : base * rand(0.6, 1.5);
      timer = setTimeout(() => tick(my), pause);
    } else {
      ci--; out.textContent = phrase.slice(0, ci);
      if (ci <= 0) { deleting = false; li++; timer = setTimeout(() => tick(my), 380 * speedK()); return; }
      timer = setTimeout(() => tick(my), base * 0.45);
    }
  };
  const restart = () => { clearTimeout(timer); token++; li = 0; ci = 0; deleting = false; out.textContent = ''; if (settings.get('reducedMotion')) { out.textContent = phrases()[0] || ''; return; } tick(token); };
  style.addEventListener('change', () => (caret.dataset.style = style.value));
  let tm; lines.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(restart, 500); });
  loop.addEventListener('change', () => { if (loop.checked) restart(); });
  const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); restart(); } });
  io.observe(out);
  registerDemo('demo-typewriter', { reset() { caret.dataset.style = 'bar'; restart(); } });
}

/* ---------- AN·07 animated gradients ---------- */
function gradient() {
  const stage = $('#grad-stage'), code = $('#grad-code'), type = $('#grad-type'), a = $('#grad-a'), b = $('#grad-b'), c = $('#grad-c'), sp = $('#grad-speed');
  let t = 0;
  const render = () => {
    const ang = (t * 40) % 360; const px = 50 + Math.sin(t * 0.7) * 30, py = 50 + Math.cos(t * 0.5) * 30;
    let g;
    if (type.value === 'conic') g = `conic-gradient(from ${ang.toFixed(0)}deg at ${px.toFixed(0)}% ${py.toFixed(0)}%, ${a.value}, ${b.value}, ${c.value}, ${a.value})`;
    else if (type.value === 'linear') g = `linear-gradient(${ang.toFixed(0)}deg, ${a.value}, ${b.value} 50%, ${c.value})`;
    else g = `radial-gradient(circle at ${px.toFixed(0)}% ${py.toFixed(0)}%, ${a.value}, ${b.value} 45%, ${c.value})`;
    stage.style.background = g;
    code.textContent = g;
  };
  addTask('gradient', (dt) => { t += dt * num(sp); render(); }, { el: stage });
  [type, a, b, c].forEach((x) => onInput(x, render));
  render();
  registerDemo('demo-gradient', { reset() { t = 0; render(); } });
}

/* ---------- AN·08 floating elements ---------- */
function floaters() {
  const stage = $('#float-stage'), amp = $('#float-amp'), count = $('#float-count'), repel = $('#float-repel');
  let items = [];
  const pointer = { x: -999, y: -999 };
  const build = () => {
    stage.innerHTML = '';
    const n = num(count); const w = stage.clientWidth || 300, h = stage.clientHeight || 260;
    items = Array.from({ length: n }, (_, i) => {
      const el = document.createElement('div');
      const size = rand(38, 74);
      el.className = 'float-el' + (i % 4 === 0 ? ' is-accent' : '') + (i % 3 === 1 ? ' is-round' : '');
      el.style.width = el.style.height = size + 'px';
      el.textContent = ['CSS', 'SVG', 'GL', 'JS', 'FX', '3D'][i % 6];
      stage.appendChild(el);
      return { el, bx: rand(size / 2, w - size / 2), by: rand(size / 2, h - size / 2), s: size, ph: rand(0, 6.28), f: rand(0.4, 1.1), ox: 0, oy: 0 };
    });
  };
  stage.addEventListener('pointermove', (e) => { const r = stage.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; });
  stage.addEventListener('pointerleave', () => { pointer.x = pointer.y = -999; });
  onInput(count, build);
  addTask('float', (dt, time) => {
    const A = num(amp);
    for (const it of items) {
      const fx = Math.sin(time * it.f + it.ph) * A, fy = Math.cos(time * it.f * 0.8 + it.ph * 1.3) * A;
      let tx = 0, ty = 0;
      if (repel.checked) {
        const dx = it.bx + fx - pointer.x, dy = it.by + fy - pointer.y; const d = Math.hypot(dx, dy) || 1;
        if (d < 120) { tx = (dx / d) * (120 - d) * 0.7; ty = (dy / d) * (120 - d) * 0.7; }
      }
      it.ox = lerp(it.ox, tx, 0.12); it.oy = lerp(it.oy, ty, 0.12);
      it.el.style.transform = `translate(${it.bx + fx + it.ox - it.s / 2}px, ${it.by + fy + it.oy - it.s / 2}px) rotate(${Math.sin(time * 0.5 + it.ph) * 8}deg)`;
    }
  }, { el: stage });
  requestAnimationFrame(build);
  new ResizeObserver(() => build()).observe(stage);
  registerDemo('demo-float', { reset: build });
}

/* ---------- AN·09 scroll-linked ---------- */
function scrollAnim() {
  const sc = $('#sa-scroller'), bar = $('#sa-bar'), cube = $('#sa-cube'), pct = $('#sa-pct'), ease = $('#sa-ease'), rot = $('#sa-rot');
  const E = { linear: (x) => x, easeInOut: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2), expo: (x) => (x === 0 ? 0 : Math.pow(2, 10 * x - 10)), steps: (x) => Math.floor(x * 5) / 5 };
  const update = () => {
    const max = sc.scrollHeight - sc.clientHeight; const p = max > 0 ? sc.scrollTop / max : 0;
    const e = E[ease.value](p);
    bar.style.strokeDashoffset = 276.5 * (1 - p);
    cube.style.transform = `rotate(${e * num(rot)}deg) scale(${0.6 + e * 0.9})`;
    cube.style.borderRadius = `${12 + e * 40}%`;
    cube.style.background = `color-mix(in oklab, var(--accent) ${100 - e * 100}%, var(--accent-2))`;
    pct.textContent = Math.round(p * 100) + '%';
  };
  sc.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  onInput(ease, update); onInput(rot, update);
  update();
  registerDemo('demo-scrollanim', { reset() { sc.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(update, 400); } });
}

/* ---------- AN·10 parallax ---------- */
function parallax() {
  const sc = $('#px-scroller'), layers = $$('.px-layer', sc), depth = $('#px-depth'), inv = $('#px-invert');
  const update = () => {
    const y = sc.scrollTop; const k = num(depth) * (inv.checked ? -1 : 1);
    // the world is sticky; each layer drifts proportionally to its depth
    layers.forEach((l) => { const d = +l.dataset.depth; l.style.transform = `translateY(${y * d * 0.45 * k}px)`; });
  };
  sc.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  onInput(depth, update); onInput(inv, update);
  update();
  registerDemo('demo-parallax', { reset() { sc.scrollTo({ top: 0, behavior: 'smooth' }); } });
}

/* ---------- AN·11 viewport reveal ---------- */
function reveal() {
  const sc = $('#rv-scroller'), list = $('#rv-list'), eff = $('#rv-effect'), th = $('#rv-threshold'), rep = $('#rv-repeat');
  const labels = ['IntersectionObserver', 'Umbral configurable', 'rootMargin', 'Escalonado por índice', 'Sin listeners de scroll', 'Desconexión automática', 'Lazy loading', 'Analítica de visibilidad', 'Animación de entrada', 'Animación de salida', 'Accesible', 'Ligero', 'Eficiente', 'Nativo', 'Elegante', 'Fin de la lista'];
  list.innerHTML = labels.map((l, i) => `<li><b>${String(i + 1).padStart(2, '0')}</b>${l}</li>`).join('');
  let io;
  const setup = () => {
    io && io.disconnect();
    list.dataset.effect = eff.value;
    const items = $$('li', list);
    items.forEach((li) => li.classList.remove('is-in'));
    io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.style.transitionDelay = (items.indexOf(e.target) % 3) * 60 + 'ms'; e.target.classList.add('is-in'); if (!rep.checked) io.unobserve(e.target); }
        else if (rep.checked) { e.target.style.transitionDelay = '0ms'; e.target.classList.remove('is-in'); }
      });
    }, { root: sc, threshold: num(th) });
    items.forEach((li) => io.observe(li));
  };
  [eff, th, rep].forEach((x) => x.addEventListener('change', setup));
  th.addEventListener('input', () => { clearTimeout(th._t); th._t = setTimeout(setup, 200); });
  setup();
  registerDemo('demo-reveal', { reset() { sc.scrollTop = 0; setup(); } });
}

/* ---------- AN·12 section transitions ---------- */
function sectionTransitions() {
  const stage = $('#st-stage'), scenes = $$('.st-scene', stage), type = $('#st-type'), dur = $('#st-dur');
  let cur = 0, busy = false;
  const clip = (t, x, y, w, h) => {
    const R = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    switch (t) {
      case 'circle': return [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`];
      case 'wipe': return ['inset(0 100% 0 0)', 'inset(0 0 0 0)'];
      case 'curtain': return ['inset(0 50% 0 50%)', 'inset(0 0% 0 0%)'];
      case 'diagonal': return ['polygon(0 0, 0 0, 0 0, 0 0)', 'polygon(0 0, 200% 0, 0 200%, 0 0)'];
      default: return null;
    }
  };
  const go = (next, x, y) => {
    if (busy || next === cur) return;
    busy = true;
    const r = stage.getBoundingClientRect();
    x = x ?? r.width / 2; y = y ?? r.height / 2;
    const el = scenes[next], prev = scenes[cur];
    el.classList.add('is-entering');
    const d = num(dur) * speedK();
    let anim;
    if (type.value === 'blinds') {
      // 6 horizontal blinds: one polygon made of strips joined along x=0 (zero-area connectors)
      const n = 6; const frames = [];
      for (let st = 0; st <= 12; st++) {
        const p = st / 12; const pts = [];
        for (let i = 0; i < n; i++) {
          const top = (i / n) * 100; const hh = (100 / n) * Math.min(1, Math.max(0, p * 1.5 - i * 0.08));
          pts.push(`0% ${top}%`, `100% ${top}%`, `100% ${top + hh}%`, `0% ${top + hh}%`);
        }
        frames.push({ clipPath: `polygon(${pts.join(', ')})` });
      }
      anim = el.animate(frames, { duration: d, easing: 'cubic-bezier(.65,0,.35,1)' });
      el.animate([{ filter: 'brightness(1.6)' }, { filter: 'none' }], { duration: d });
    } else {
      const [a, b] = clip(type.value, x, y, r.width, r.height);
      anim = el.animate([{ clipPath: a }, { clipPath: b }], { duration: d, easing: 'cubic-bezier(.77,0,.18,1)' });
    }
    prev.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.94)', filter: 'brightness(.5)' }], { duration: d, easing: 'cubic-bezier(.77,0,.18,1)' });
    anim.onfinish = () => { prev.classList.remove('is-active'); el.classList.remove('is-entering'); el.classList.add('is-active'); cur = next; busy = false; };
  };
  stage.addEventListener('click', (e) => { const r = stage.getBoundingClientRect(); go((cur + 1) % scenes.length, e.clientX - r.left, e.clientY - r.top); });
  $('#st-next').addEventListener('click', () => go((cur + 1) % scenes.length));
  $('#st-prev').addEventListener('click', () => go((cur + scenes.length - 1) % scenes.length));
  registerDemo('demo-sectrans', { reset() { scenes.forEach((s, i) => { s.getAnimations().forEach((a) => a.cancel()); s.classList.toggle('is-active', i === 0); s.classList.remove('is-entering'); }); cur = 0; busy = false; } });
}
