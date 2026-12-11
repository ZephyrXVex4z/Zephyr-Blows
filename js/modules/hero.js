// Hero: split-letter title reveal, particle-glyph canvas that reacts to pointer,
// rotating keyword and counting stats.
import { $, $$, fitCanvas, rand, toHex, hexToRgb } from '../core/utils.js';
import { addTask } from '../core/loop.js';
import { settings, env, cssVar } from '../core/state.js';

const WORDS = ['FX', 'LAB', 'GL', '3D', 'CSS'];
const ROTATE = ['animaciones', 'shaders', 'partículas', 'gestos táctiles', 'microinteracciones', 'transiciones'];

export function initHero() {
  const hero = $('#hero');

  // ---- split title into characters ----
  let idx = 0;
  $$('[data-split]', hero).forEach((line) => {
    const text = line.textContent;
    line.textContent = '';
    for (const c of text) {
      const s = document.createElement('span');
      s.className = 'ch'; s.textContent = c; s.style.setProperty('--i', idx++);
      s.setAttribute('aria-hidden', 'true');
      line.appendChild(s);
    }
  });
  requestAnimationFrame(() => hero.classList.add('is-in'));

  // ---- rotating keyword ----
  const rot = $('#hero-rotator');
  let ri = 0;
  const rotTimer = () => {
    if (settings.get('reducedMotion')) return;
    rot.classList.add('is-out');
    setTimeout(() => { ri = (ri + 1) % ROTATE.length; rot.textContent = ROTATE[ri]; rot.classList.remove('is-out'); }, 220);
  };
  setInterval(rotTimer, 2600);

  // ---- counters ----
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const end = +e.target.dataset.count; const t0 = performance.now(); const dur = 1600;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur); const eased = 1 - Math.pow(1 - p, 4);
        e.target.textContent = Math.round(end * eased) + (end === 84 || end === 190 ? '+' : '');
        if (p < 1) requestAnimationFrame(step);
      };
      if (settings.get('reducedMotion')) e.target.textContent = end; else requestAnimationFrame(step);
    });
  });
  $$('[data-count]', hero).forEach((el) => io.observe(el));

  // ---- particle glyph field ----
  const canvas = $('#hero-canvas');
  let particles = [];
  let wordIdx = 0;
  let heroReady = false;
  const view = fitCanvas(canvas, { onResize: () => { if (heroReady) buildTargets(WORDS[wordIdx]); } });
  const { ctx } = view;
  let mode = 'assemble';
  const pointer = { x: -9999, y: -9999, active: false };
  let colors = [];

  const readColors = () => {
    colors = [cssVar('--accent'), cssVar('--accent-3'), cssVar('--text')].map((c) => { const { r, g, b } = hexToRgb(toHex(c)); return `${r},${g},${b}`; });
  };
  readColors();
  settings.subscribe((c) => { if ('accent' in c || 'theme' in c) requestAnimationFrame(readColors); if ('lowPower' in c) buildTargets(WORDS[wordIdx]); });

  function buildTargets(word) {
    const { w, h } = view;
    if (!w || !h) return;
    const wide = w > 900;
    const off = document.createElement('canvas');
    const ow = Math.round(wide ? w * 0.5 : w), oh = Math.round(wide ? h * 0.8 : h * 0.55);
    off.width = ow; off.height = oh;
    const o = off.getContext('2d');
    const fontSize = Math.min(oh * 0.85, (ow / Math.max(word.length, 1.6)) * 1.25);
    o.fillStyle = '#fff'; o.textAlign = 'center'; o.textBaseline = 'middle';
    o.font = `700 ${fontSize}px "Clash Display", "Satoshi", sans-serif`;
    o.fillText(word, ow / 2, oh / 2);
    const data = o.getImageData(0, 0, ow, oh).data;
    const gap = Math.max(3, Math.round(Math.sqrt((ow * oh) / env.budget(2600)) * 0.52));
    const pts = [];
    for (let y = 0; y < oh; y += gap) for (let x = 0; x < ow; x += gap) if (data[(y * ow + x) * 4 + 3] > 128) pts.push([x, y]);
    const ox = wide ? w * 0.48 : 0, oy = wide ? h * 0.1 : h * 0.22;
    // reuse particles to morph between words
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const p = particles[i] || { x: pts[i][0] + ox + rand(-60, 60), y: pts[i][1] + oy + rand(-60, 60), vx: 0, vy: 0, s: rand(1.6, 3), c: Math.random() < 0.7 ? 0 : Math.random() < 0.5 ? 1 : 2 };
      p.tx = pts[i][0] + ox; p.ty = pts[i][1] + oy;
      next.push(p);
    }
    particles = next;
    canvas.dataset.count = particles.length;
  }

  const scatter = () => { mode = 'scatter'; particles.forEach((p) => { p.vx = rand(-14, 14); p.vy = rand(-14, 14); }); };
  const assemble = () => { mode = 'assemble'; };
  const cycle = () => { wordIdx = (wordIdx + 1) % WORDS.length; buildTargets(WORDS[wordIdx]); mode = 'assemble'; };

  $('#hero-scatter').addEventListener('click', scatter);
  $('#hero-assemble').addEventListener('click', assemble);
  $('#hero-cycle').addEventListener('click', cycle);
  $('#hero-reset').addEventListener('click', () => { wordIdx = 0; particles = []; buildTargets(WORDS[0]); mode = 'assemble'; hero.classList.remove('is-in'); void hero.offsetWidth; hero.classList.add('is-in'); });

  hero.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.active = true; });
  hero.addEventListener('pointerleave', () => { pointer.active = false; pointer.x = pointer.y = -9999; });
  hero.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a,button')) return;
    const r = canvas.getBoundingClientRect(); const px = e.clientX - r.left, py = e.clientY - r.top;
    particles.forEach((p) => { const dx = p.x - px, dy = p.y - py; const d = Math.hypot(dx, dy) || 1; if (d < 220) { const f = (220 - d) / 220 * 18; p.vx += (dx / d) * f; p.vy += (dy / d) * f; } });
  });

  const fontReady = document.fonts ? document.fonts.ready : Promise.resolve();
  heroReady = true;
  fontReady.then(() => buildTargets(WORDS[wordIdx]));
  buildTargets(WORDS[wordIdx]);

  let autoT = 0;
  addTask('hero', (dt, time) => {
    const { w, h } = view;
    ctx.clearRect(0, 0, w, h);
    const k = settings.get('intensity');
    const R = 110 * Math.max(0.3, k);
    autoT += dt;
    if (autoT > 7 && mode === 'assemble') { autoT = 0; cycle(); }
    for (const p of particles) {
      if (mode === 'assemble') {
        p.vx += (p.tx - p.x) * 0.045; p.vy += (p.ty - p.y) * 0.045;
      } else {
        p.vy += 0.02; // drift
        if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1;
      }
      if (pointer.active) {
        const dx = p.x - pointer.x, dy = p.y - pointer.y; const d2 = dx * dx + dy * dy;
        if (d2 < R * R) { const d = Math.sqrt(d2) || 1; const f = ((R - d) / R) * 2.4 * k; p.vx += (dx / d) * f; p.vy += (dy / d) * f; }
      }
      p.vx *= mode === 'assemble' ? 0.82 : 0.985; p.vy *= mode === 'assemble' ? 0.82 : 0.985;
      p.x += p.vx; p.y += p.vy;
    }
    // draw — batched by colour
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = `rgba(${colors[c]},${c === 2 ? 0.55 : 0.9})`;
      ctx.beginPath();
      for (const p of particles) if (p.c === c) { const tw = 0.6 + 0.4 * Math.sin(time * 2 + p.tx * 0.05); ctx.rect(p.x, p.y, p.s * tw + 0.6, p.s * tw + 0.6); }
      ctx.fill();
    }
  }, { el: hero });
}
