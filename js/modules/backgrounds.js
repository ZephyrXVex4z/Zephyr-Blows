// 06 — Background engines (Canvas 2D). One renderer class, eleven algorithms.
// Used for the lab canvas and for the page-wide ambient layer.
import { $, $$, num, registerDemo, rand, clamp, hexToRgb, toHex } from '../core/utils.js';
import { addTask } from '../core/loop.js';
import { settings, env, cssVar } from '../core/state.js';
import { toast } from './toast.js';

const INFO = {
  mesh: ['Mesh Gradient', 'Gradientes radiales en deriva que se mezclan como una malla de color.'],
  aurora: ['Aurora', 'Cortinas de luz formadas por bandas senoidales superpuestas con mezcla aditiva.'],
  particles: ['Partículas', 'Partículas con velocidad y deriva que esquivan el cursor.'],
  constellation: ['Conexiones', 'Nodos que se enlazan cuando están cerca; el cursor actúa como nodo atractor.'],
  starfield: ['Starfield', 'Proyección en perspectiva de estrellas que avanzan hacia la cámara. El cursor dirige el vuelo.'],
  noise: ['Ruido animado', 'Ruido de valor fractal (fBm) calculado por píxel a baja resolución y escalado.'],
  grid: ['Grid animado', 'Rejilla en perspectiva que avanza con un pulso de luz bajo el cursor.'],
  waves: ['Ondas', 'Capas de ondas senoidales con fase y amplitud propias; el cursor las agita.'],
  bubbles: ['Burbujas', 'Burbujas que ascienden con flotación y estallan al tocarlas.'],
  lights: ['Luz y sombra', 'Fuentes de luz móviles que proyectan sombras reales desde bloques mediante polígonos.'],
  reactive: ['Reactivo', 'Campo de vectores que se orienta hacia el cursor y cambia de color según la distancia.'],
};
export const BG_MODES = Object.keys(INFO);

// --- tiny value noise ---
const P = new Uint8Array(512); { const p = [...Array(256).keys()].sort(() => Math.random() - 0.5); for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = (t) => t * t * (3 - 2 * t);
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (a, b) => P[(P[a & 255] + b) & 255] / 255;
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  const u = fade(xf), v = fade(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export class BackgroundRenderer {
  constructor(canvas, { dprScale = 1, transparent = false } = {}) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.dprScale = dprScale; this.transparent = transparent;
    this.opts = { mode: 'mesh', speed: 1, density: 1, intensity: 1, c1: '#c6ff4a', c2: '#3fd5ff', reactive: true };
    this.mouse = { x: -9999, y: -9999, active: false };
    this.w = this.h = 0; this.t = 0; this.state = {};
    this.small = document.createElement('canvas');
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }
  resize() {
    const r = this.c.getBoundingClientRect();
    const dpr = Math.max(0.5, env.dpr * this.dprScale);
    this.w = Math.max(1, Math.round(r.width)); this.h = Math.max(1, Math.round(r.height));
    this.c.width = Math.round(this.w * dpr); this.c.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.init();
  }
  set(o) { const modeChanged = o.mode && o.mode !== this.opts.mode; const dens = o.density !== undefined && o.density !== this.opts.density; Object.assign(this.opts, o); if (modeChanged || dens) this.init(); }
  init() {
    const { w, h } = this, d = this.opts.density * (env.budget(100) / 100), m = this.opts.mode;
    const S = (this.state = {});
    if (m === 'particles') S.p = Array.from({ length: Math.round((w * h) / 9000 * d) + 10 }, () => ({ x: rand(0, w), y: rand(0, h), vx: rand(-20, 20), vy: rand(-20, 20), r: rand(0.8, 2.6), c: Math.random() < 0.5 }));
    if (m === 'constellation') S.p = Array.from({ length: Math.min(160, Math.round((w * h) / 14000 * d) + 12) }, () => ({ x: rand(0, w), y: rand(0, h), vx: rand(-25, 25), vy: rand(-25, 25) }));
    if (m === 'starfield') S.s = Array.from({ length: Math.round(350 * d) }, () => this.star(true));
    if (m === 'bubbles') S.b = Array.from({ length: Math.round(28 * d) + 4 }, () => this.bubble(true));
    if (m === 'lights') S.blocks = Array.from({ length: Math.max(3, Math.round(6 * d)) }, (_, i) => ({ x: rand(0.1, 0.9) * w, y: rand(0.15, 0.85) * h, s: rand(24, 54), a: rand(0, 6), va: rand(-0.4, 0.4) }));
    if (m === 'reactive') { S.gap = clamp(Math.round(34 / Math.sqrt(d)), 16, 60); }
    if (m === 'mesh') S.blobs = Array.from({ length: 5 }, (_, i) => ({ px: rand(0, 6), py: rand(0, 6), fx: rand(0.1, 0.3), fy: rand(0.1, 0.3), c: i % 3 }));
    S.pops = [];
  }
  star(initial) { const w = this.w, h = this.h; return { x: rand(-w, w), y: rand(-h, h), z: initial ? rand(1, w) : this.w }; }
  bubble(initial) { return { x: rand(0, this.w), y: initial ? rand(0, this.h) : this.h + 40, r: rand(6, 34), v: rand(18, 60), ph: rand(0, 6) }; }
  pointer(x, y, active = true) { this.mouse.x = x; this.mouse.y = y; this.mouse.active = active; }
  click(x, y) {
    if (this.opts.mode === 'bubbles') {
      const b = this.state.b; const i = b.findIndex((q) => Math.hypot(q.x - x, q.y - y) < q.r + 12);
      if (i >= 0) { this.state.pops.push({ x: b[i].x, y: b[i].y, r: b[i].r, t: 0 }); b[i] = this.bubble(false); }
    } else this.state.pops.push({ x, y, r: 10, t: 0 });
  }
  frame(dt) {
    const o = this.opts; const { ctx, w, h } = this; const k = o.intensity;
    dt *= o.speed; this.t += dt; const t = this.t;
    const A = hexToRgb(o.c1), B = hexToRgb(o.c2);
    const ca = (a) => `rgba(${A.r},${A.g},${A.b},${a})`, cb = (a) => `rgba(${B.r},${B.g},${B.b},${a})`;
    const mx = o.reactive && this.mouse.active ? this.mouse.x : null, my = o.reactive && this.mouse.active ? this.mouse.y : null;
    if (this.transparent) ctx.clearRect(0, 0, w, h); else { ctx.fillStyle = '#07080a'; ctx.fillRect(0, 0, w, h); }
    ctx.globalCompositeOperation = 'source-over';
    const S = this.state;
    switch (o.mode) {
      case 'mesh': {
        ctx.globalCompositeOperation = 'lighter';
        const cols = [ca, cb, (a) => `rgba(255,107,74,${a})`];
        S.blobs.forEach((b, i) => {
          let x = w * (0.5 + 0.42 * Math.sin(t * b.fx + b.px)), y = h * (0.5 + 0.42 * Math.cos(t * b.fy + b.py));
          if (mx != null && i === 0) { x = x * 0.4 + mx * 0.6; y = y * 0.4 + my * 0.6; }
          const R = Math.max(w, h) * (0.45 + 0.1 * Math.sin(t * 0.3 + i));
          const g = ctx.createRadialGradient(x, y, 0, x, y, R);
          g.addColorStop(0, cols[b.c](0.55 * k)); g.addColorStop(1, cols[b.c](0));
          ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        });
        break;
      }
      case 'aurora': {
        ctx.globalCompositeOperation = 'lighter';
        const bands = Math.round(3 + o.density * 2);
        for (let j = 0; j < bands; j++) {
          const col = j % 2 ? cb : ca; const base = h * (0.25 + j * 0.08);
          const g = ctx.createLinearGradient(0, base - h * 0.3, 0, base + h * 0.35);
          g.addColorStop(0, col(0)); g.addColorStop(0.55, col(0.22 * k)); g.addColorStop(1, col(0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 16) {
            let y = base + Math.sin(x * 0.004 + t * (0.4 + j * 0.13) + j) * h * 0.08 + Math.sin(x * 0.011 - t * 0.7 + j * 2) * h * 0.03;
            if (mx != null) y += Math.exp(-((x - mx) ** 2) / 20000) * (my - y) * 0.25;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'particles': {
        for (const p of S.p) {
          if (mx != null) { const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy; if (d2 < 14000) { const f = (1 - d2 / 14000) * 600 * dt; const d = Math.sqrt(d2) || 1; p.vx += (dx / d) * f; p.vy += (dy / d) * f; } }
          p.vx *= 0.99; p.vy *= 0.99; p.vx += Math.sin(t + p.y * 0.01) * 4 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.x < -5) p.x = w + 5; if (p.x > w + 5) p.x = -5; if (p.y < -5) p.y = h + 5; if (p.y > h + 5) p.y = -5;
          ctx.fillStyle = p.c ? ca(0.8 * k) : cb(0.8 * k); ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
        }
        break;
      }
      case 'constellation': {
        const pts = S.p, L = 120; const all = mx != null ? [...pts, { x: mx, y: my, m: true }] : pts;
        for (const p of pts) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1;
          if (mx != null) { const dx = mx - p.x, dy = my - p.y, d = Math.hypot(dx, dy); if (d < 180 && d > 30) { p.x += dx / d * 20 * dt; p.y += dy / d * 20 * dt; } } }
        ctx.lineWidth = 1;
        for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
          const a = all[i], b = all[j], d = Math.hypot(a.x - b.x, a.y - b.y); const LL = b.m ? L * 1.6 : L;
          if (d < LL) { ctx.strokeStyle = b.m ? ca((1 - d / LL) * 0.9 * k) : cb((1 - d / LL) * 0.5 * k); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        }
        ctx.fillStyle = ca(0.9 * k); for (const p of pts) { ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, 7); ctx.fill(); }
        break;
      }
      case 'starfield': {
        const cx = mx != null ? w / 2 + (mx - w / 2) * -0.5 : w / 2, cy = my != null ? h / 2 + (my - h / 2) * -0.5 : h / 2;
        S.cx = S.cx == null ? cx : S.cx + (cx - S.cx) * 0.05; S.cy = S.cy == null ? cy : S.cy + (cy - S.cy) * 0.05;
        const v = 260 * dt;
        for (const s of S.s) {
          const pz = s.z; s.z -= v; if (s.z < 1) { Object.assign(s, this.star(false)); continue; }
          const f = w * 0.5, x = S.cx + (s.x / s.z) * f, y = S.cy + (s.y / s.z) * f, px = S.cx + (s.x / pz) * f, py = S.cy + (s.y / pz) * f;
          if (x < 0 || x > w || y < 0 || y > h) { Object.assign(s, this.star(false)); continue; }
          const a = clamp(1 - s.z / w, 0, 1);
          ctx.strokeStyle = s.x > 0 ? `rgba(255,255,255,${a * k})` : ca(a * k); ctx.lineWidth = a * 2.4;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
        }
        break;
      }
      case 'noise': {
        const sw = Math.max(40, Math.round(w / (6 / Math.sqrt(o.density)))), sh = Math.max(24, Math.round((sw * h) / w));
        if (this.small.width !== sw || this.small.height !== sh) { this.small.width = sw; this.small.height = sh; S.img = null; }
        const sc = this.small.getContext('2d'); S.img = S.img || sc.createImageData(sw, sh); const d = S.img.data;
        const mxs = mx != null ? (mx / w) * sw : -999, mys = my != null ? (my / h) * sh : -999;
        for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
          const nx = x * 0.06, ny = y * 0.06;
          let n = vnoise(nx + t * 0.3, ny) * 0.5 + vnoise(nx * 2 - t * 0.2, ny * 2 + t * 0.1) * 0.3 + vnoise(nx * 4, ny * 4 + t * 0.5) * 0.2;
          const dm = Math.hypot(x - mxs, y - mys); if (dm < 14) n += (1 - dm / 14) * 0.4;
          const q = clamp((n - 0.3) * 1.6, 0, 1); const i4 = (y * sw + x) * 4;
          d[i4] = A.r * q + B.r * (1 - q) * 0.4; d[i4 + 1] = A.g * q + B.g * (1 - q) * 0.4; d[i4 + 2] = A.b * q + B.b * (1 - q) * 0.4; d[i4 + 3] = 255 * clamp(q * k + 0.15, 0, 1);
        }
        sc.putImageData(S.img, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(this.small, 0, 0, w, h);
        break;
      }
      case 'grid': {
        const hz = h * 0.42, gap = 40 / Math.sqrt(o.density), off = (t * 40) % gap;
        const sky = ctx.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, 'rgba(0,0,0,0)'); sky.addColorStop(1, cb(0.25 * k)); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, hz);
        ctx.lineWidth = 1;
        for (let i = 0; i < 30; i++) { // horizontal lines in perspective
          const z = (i * gap + off) / (gap * 30); const y = hz + (h - hz) * z * z;
          ctx.strokeStyle = ca(z * 0.8 * k); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
        const cols = Math.round(24 * Math.sqrt(o.density));
        for (let i = -cols; i <= cols; i++) { const xb = w / 2 + i * (w / cols) * 1.2; ctx.strokeStyle = ca(0.35 * k); ctx.beginPath(); ctx.moveTo(w / 2 + i * 6, hz); ctx.lineTo(xb, h); ctx.stroke(); }
        if (mx != null && my > hz) { const g = ctx.createRadialGradient(mx, my, 0, mx, my, 160); g.addColorStop(0, ca(0.45 * k)); g.addColorStop(1, ca(0)); ctx.fillStyle = g; ctx.fillRect(0, hz, w, h - hz); }
        const sun = ctx.createRadialGradient(w / 2, hz, 0, w / 2, hz, h * 0.3); sun.addColorStop(0, `rgba(255,107,74,${0.6 * k})`); sun.addColorStop(1, 'rgba(255,107,74,0)'); ctx.fillStyle = sun; ctx.fillRect(0, 0, w, hz + 2);
        break;
      }
      case 'waves': {
        const n = Math.round(4 + o.density * 4);
        for (let j = 0; j < n; j++) {
          const p = j / n, base = h * (0.3 + p * 0.6), amp = h * 0.06 * (1 - p * 0.4);
          ctx.beginPath(); ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 8) {
            let y = base + Math.sin(x * 0.008 + t * (1 + j * 0.2) + j) * amp + Math.sin(x * 0.02 - t * 1.4) * amp * 0.3;
            if (mx != null) y += Math.exp(-((x - mx) ** 2) / 6000) * Math.sin(t * 8 + j) * 26 * (1 - Math.min(1, Math.abs(my - base) / 200));
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h); ctx.closePath();
          ctx.fillStyle = j % 2 ? cb((0.12 + p * 0.15) * k) : ca((0.08 + p * 0.15) * k); ctx.fill();
        }
        break;
      }
      case 'bubbles': {
        for (let i = 0; i < S.b.length; i++) {
          const b = S.b[i]; b.y -= b.v * dt; b.x += Math.sin(t * 1.5 + b.ph) * 12 * dt;
          if (mx != null) { const dx = b.x - mx, dy = b.y - my, d = Math.hypot(dx, dy); if (d < b.r + 30) { b.x += dx / d * 60 * dt; } }
          if (b.y < -b.r - 10) S.b[i] = this.bubble(false);
          const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.1, b.x, b.y, b.r);
          g.addColorStop(0, `rgba(255,255,255,${0.35 * k})`); g.addColorStop(0.7, cb(0.08 * k)); g.addColorStop(1, ca(0.5 * k));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
        }
        break;
      }
      case 'lights': {
        const lights = [
          { x: mx != null ? mx : w * (0.5 + 0.35 * Math.cos(t * 0.5)), y: my != null ? my : h * (0.5 + 0.35 * Math.sin(t * 0.7)), c: A },
          { x: w * (0.5 + 0.4 * Math.sin(t * 0.33 + 2)), y: h * (0.5 + 0.3 * Math.cos(t * 0.41)), c: B },
        ];
        ctx.globalCompositeOperation = 'lighter';
        for (const L of lights) {
          const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, Math.max(w, h) * 0.6);
          g.addColorStop(0, `rgba(${L.c.r},${L.c.g},${L.c.b},${0.5 * k})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        }
        ctx.globalCompositeOperation = 'source-over';
        for (const b of S.blocks) {
          b.a += b.va * dt;
          const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const c = Math.cos(b.a), s = Math.sin(b.a); return { x: b.x + (u * c - v * s) * b.s / 2, y: b.y + (u * s + v * c) * b.s / 2 }; });
          for (const L of lights) { // shadow: extrude each edge away from the light
            ctx.fillStyle = 'rgba(0,0,0,0.38)';
            for (let i = 0; i < 4; i++) {
              const a = corners[i], c = corners[(i + 1) % 4]; const far = 2000;
              const ea = { x: a.x + (a.x - L.x) / Math.hypot(a.x - L.x, a.y - L.y) * far, y: a.y + (a.y - L.y) / Math.hypot(a.x - L.x, a.y - L.y) * far };
              const ec = { x: c.x + (c.x - L.x) / Math.hypot(c.x - L.x, c.y - L.y) * far, y: c.y + (c.y - L.y) / Math.hypot(c.x - L.x, c.y - L.y) * far };
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.lineTo(ec.x, ec.y); ctx.lineTo(ea.x, ea.y); ctx.closePath(); ctx.fill();
            }
          }
          ctx.fillStyle = '#16181d'; ctx.strokeStyle = 'rgba(255,255,255,.18)';
          ctx.beginPath(); corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        for (const L of lights) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L.x, L.y, 4, 0, 7); ctx.fill(); }
        break;
      }
      case 'reactive': {
        const gap = S.gap; const tx = mx != null ? mx : w / 2 + Math.cos(t * 0.6) * w * 0.3, ty = my != null ? my : h / 2 + Math.sin(t * 0.8) * h * 0.3;
        ctx.lineCap = 'round';
        for (let y = gap / 2; y < h; y += gap) for (let x = gap / 2; x < w; x += gap) {
          const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + Math.sin(t + x * 0.01) * 0.2;
          const q = clamp(1 - d / (Math.max(w, h) * 0.6), 0, 1), len = gap * (0.2 + q * 0.45);
          ctx.strokeStyle = q > 0.6 ? ca((0.3 + q * 0.7) * k) : cb((0.15 + q * 0.6) * k); ctx.lineWidth = 1 + q * 2;
          ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * len / 2, y - Math.sin(a) * len / 2); ctx.lineTo(x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2); ctx.stroke();
        }
        break;
      }
    }
    // click pops / shockwaves
    ctx.globalCompositeOperation = 'source-over';
    for (let i = S.pops.length - 1; i >= 0; i--) {
      const p = S.pops[i]; p.t += dt * 1.6; if (p.t > 1) { S.pops.splice(i, 1); continue; }
      ctx.strokeStyle = ca((1 - p.t) * 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + p.t * 70, 0, 7); ctx.stroke();
    }
  }
}

export function initBackgrounds() {
  const canvas = $('#bg-canvas'), modes = $$('#bg-modes button');
  const ctl = { speed: $('#bg-speed'), density: $('#bg-density'), intensity: $('#bg-intensity'), c1: $('#bg-c1'), c2: $('#bg-c2'), reactive: $('#bg-reactive') };
  const R = new BackgroundRenderer(canvas);
  const read = () => ({ speed: num(ctl.speed), density: num(ctl.density), intensity: num(ctl.intensity), c1: ctl.c1.value, c2: ctl.c2.value, reactive: ctl.reactive.checked });
  const setMode = (m) => {
    R.set({ mode: m });
    modes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    $('#bg-title').textContent = INFO[m][0]; $('#bg-desc').textContent = INFO[m][1]; $('#bg-mode-label').textContent = INFO[m][0];
  };
  modes.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  Object.values(ctl).forEach((el) => { el.addEventListener('input', () => R.set(read())); el.addEventListener('change', () => R.set(read())); });
  R.set(read());
  canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); R.pointer(e.clientX - r.left, e.clientY - r.top); });
  canvas.addEventListener('pointerleave', () => R.pointer(-9999, -9999, false));
  canvas.addEventListener('pointerdown', (e) => { const r = canvas.getBoundingClientRect(); R.pointer(e.clientX - r.left, e.clientY - r.top); R.click(e.clientX - r.left, e.clientY - r.top); });
  canvas.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') R.pointer(-9999, -9999, false); });
  addTask('bg-lab', (dt) => R.frame(dt), { el: canvas });

  // ---- page ambient layer ----
  const amb = $('#ambient');
  const A = new BackgroundRenderer(amb, { dprScale: 0.5, transparent: true });
  const ambColors = () => ({ c1: toHex(cssVar('--accent')), c2: toHex(cssVar('--accent-3')) });
  A.set({ mode: 'mesh', speed: 0.5, density: 0.7, intensity: 0.8, reactive: true, ...ambColors() });
  let custom = false;
  settings.subscribe((c) => { if (!custom && ('accent' in c || 'theme' in c)) requestAnimationFrame(() => A.set(ambColors())); });
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') A.pointer(e.clientX, e.clientY); }, { passive: true });
  let acc = 0;
  addTask('ambient', (dt) => {
    if (!settings.get('ambient')) return;
    acc += dt; const step = settings.get('lowPower') ? 1 / 20 : 1 / 40; // ambient runs at reduced frame rate
    if (acc < step) return; A.frame(acc); acc = 0;
  }, { el: document.body, respectReduced: true });
  $('#bg-apply').addEventListener('click', () => {
    const o = read(); custom = true;
    A.set({ ...o, mode: R.opts.mode, density: Math.min(o.density, 1), speed: o.speed * 0.6, intensity: o.intensity * 0.8 });
    if (!settings.get('ambient')) settings.set({ ambient: true });
    toast({ title: 'Fondo de página actualizado', msg: `Ahora el fondo ambiental usa «${INFO[R.opts.mode][0]}».`, type: 'success', action: { label: 'Deshacer', fn: () => { custom = false; A.set({ mode: 'mesh', speed: 0.5, density: 0.7, intensity: 0.8, reactive: true, ...ambColors() }); } } });
  });
  registerDemo('demo-bg', { reset() { setMode('mesh'); R.set(read()); } });
  setMode('mesh');
}
