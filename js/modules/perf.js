// 10 — Performance monitor, stress test and capability detection
import { $, num, registerDemo, fitCanvas, rand, toHex } from '../core/utils.js';
import { addTask, stats } from '../core/loop.js';
import { settings, env, cssVar } from '../core/state.js';
import { toast } from './toast.js';

export function initPerf() { monitor(); capabilities(); }

function grade(el, v, good, mid, invert = false) {
  el.classList.remove('is-good', 'is-mid', 'is-bad');
  const ok = invert ? v <= good : v >= good, meh = invert ? v <= mid : v >= mid;
  el.classList.add(ok ? 'is-good' : meh ? 'is-mid' : 'is-bad');
}

function monitor() {
  // Accent read once and refreshed on theme/accent changes (not via getComputedStyle every frame).
  let perfAccent = toHex(cssVar('--accent'));
  settings.subscribe((c) => { if ('accent' in c || 'theme' in c) requestAnimationFrame(() => (perfAccent = toHex(cssVar('--accent')))); });
  const fpsEl = $('#ps-fps'), msEl = $('#ps-ms'), taskEl = $('#ps-tasks'), domEl = $('#ps-dom'), memEl = $('#ps-mem'), dprEl = $('#ps-dpr');
  const canvas = $('#perf-canvas'), view = fitCanvas(canvas);
  const hist = []; let t = 0; let stress = null;
  const nEl = $('#stress-n'), run = $('#stress-run'), out = $('#stress-result');

  addTask('perf', (dt) => {
    t += dt; hist.push(stats.fps); if (hist.length > 240) hist.shift();
    if (t > 0.25) {
      t = 0;
      fpsEl.textContent = Math.round(stats.fps); grade(fpsEl, stats.fps, 55, 40);
      msEl.textContent = stats.frameMs.toFixed(1) + ' ms'; grade(msEl, stats.frameMs, 18, 25, true);
      taskEl.textContent = stats.activeTasks;
      domEl.textContent = document.getElementsByTagName('*').length;
      if (performance.memory) memEl.textContent = (performance.memory.usedJSHeapSize / 1048576).toFixed(0) + ' MB';
      dprEl.textContent = env.dpr.toFixed(2);
    }
    const { ctx, w, h } = view; ctx.clearRect(0, 0, w, h);
    const accent = perfAccent;
    // stress particles render behind the graph
    if (stress) {
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      const P = stress.p;
      for (let i = 0; i < P.length; i += 4) {
        P[i] += P[i + 2] * dt; P[i + 1] += P[i + 3] * dt;
        if (P[i] < 0 || P[i] > w) P[i + 2] *= -1; if (P[i + 1] < 0 || P[i + 1] > h) P[i + 3] *= -1;
        ctx.fillRect(P[i], P[i + 1], 1.5, 1.5);
      }
      stress.samples.push(stats.fps);
    }
    // guide lines
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; ctx.font = '10px JetBrains Mono, monospace'; ctx.fillStyle = 'rgba(255,255,255,.35)';
    [30, 60].forEach((f) => { const y = h - (f / 70) * h; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); ctx.fillText(f + ' fps', 6, y - 4); });
    ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.beginPath();
    hist.forEach((f, i) => { const x = (i / 239) * w, y = h - (Math.min(f, 70) / 70) * h; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
    ctx.lineTo(w * ((hist.length - 1) / 239), h); ctx.lineTo(0, h); ctx.closePath(); ctx.fillStyle = accent + '22'; ctx.fill();
  }, { el: $('#demo-perf'), ignoreSpeed: true, respectReduced: false });

  run.addEventListener('click', () => {
    if (stress) return;
    const n = num(nEl); const { w, h } = view; const p = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) p.set([rand(0, w), rand(0, h), rand(-80, 80), rand(-80, 80)], i * 4);
    stress = { p, samples: [] }; run.disabled = true; out.textContent = `Ejecutando con ${n.toLocaleString('es')} partículas…`;
    setTimeout(() => {
      const s = stress.samples.slice(10); stress = null; run.disabled = false;
      if (!s.length) { out.textContent = 'La prueba necesita que la sección esté visible.'; return; }
      const avg = s.reduce((a, b) => a + b, 0) / s.length; const min = Math.min(...s);
      const verdict = avg >= 55 ? 'Excelente: tu dispositivo maneja todos los efectos.' : avg >= 40 ? 'Bueno: considera reducir densidades.' : 'Limitado: se recomienda el modo bajo consumo.';
      out.textContent = `${n.toLocaleString('es')} partículas · media ${avg.toFixed(0)} fps · mínimo ${min.toFixed(0)} fps. ${verdict}`;
      if (avg < 40 && !settings.get('lowPower')) toast({ title: 'Rendimiento limitado', msg: '¿Activar el modo bajo consumo?', type: 'warn', duration: 8000, action: { label: 'Activar', fn: () => settings.set({ lowPower: true }) } });
    }, 4000);
  });
  registerDemo('demo-perf', { reset() { hist.length = 0; out.textContent = 'Sin resultados todavía.'; } });
}

function detect() {
  const c = document.createElement('canvas');
  let gl1 = false, gl2 = false;
  try { gl2 = !!c.getContext('webgl2'); } catch {}
  try { gl1 = gl2 || !!document.createElement('canvas').getContext('webgl'); } catch {}
  const sup = (p, v) => { try { return CSS.supports(p, v); } catch { return false; } };
  return [
    ['WebGL', gl1], ['WebGL 2', gl2], ['WebGPU', 'gpu' in navigator],
    ['View Transitions', typeof document.startViewTransition === 'function'],
    ['backdrop-filter', sup('backdrop-filter', 'blur(2px)') || sup('-webkit-backdrop-filter', 'blur(2px)')],
    ['Container queries', sup('container-type', 'inline-size')],
    ['color-mix()', sup('color', 'color-mix(in oklab, red, blue)')],
    ['CSS :has()', sup('selector(:has(*))', '') || (() => { try { document.querySelector(':has(*)'); return true; } catch { return false; } })()],
    ['Scroll-driven animations', sup('animation-timeline', 'scroll()')],
    ['@property', 'registerProperty' in CSS],
    ['Web Animations', typeof Element.prototype.animate === 'function'],
    ['OffscreenCanvas', 'OffscreenCanvas' in window],
    ['Pointer Events', 'PointerEvent' in window],
    ['Pantalla táctil', navigator.maxTouchPoints > 0],
    ['Vibration API', typeof navigator.vibrate === 'function'],
    ['DeviceOrientation', 'DeviceOrientationEvent' in window],
    ['ResizeObserver', 'ResizeObserver' in window],
    ['IntersectionObserver', 'IntersectionObserver' in window],
    ['<dialog>', typeof HTMLDialogElement === 'function'],
    ['Clipboard API', !!(navigator.clipboard && navigator.clipboard.writeText)],
  ];
}

function capabilities() {
  const list = $('#caps-list'), dev = $('#device-info');
  const render = () => {
    const caps = detect();
    list.innerHTML = caps.map(([n, ok]) => `<li class="${ok ? 'yes' : ''}">${n}<span>${ok ? 'Sí' : 'No'}</span></li>`).join('');
    const mq = (q) => window.matchMedia(q).matches;
    const info = [
      ['Viewport', `${innerWidth} × ${innerHeight}`], ['Pantalla', `${screen.width} × ${screen.height} @${(devicePixelRatio || 1).toFixed(2)}x`],
      ['Puntero', mq('(pointer: fine)') ? 'Preciso (ratón/trackpad)' : mq('(pointer: coarse)') ? 'Táctil' : 'Desconocido'],
      ['Hover', mq('(hover: hover)') ? 'Sí' : 'No'], ['Núcleos', navigator.hardwareConcurrency || 'n/d'],
      ['Movimiento', env.systemReduced ? 'Reducido (sistema)' : 'Sin preferencia'], ['Esquema', mq('(prefers-color-scheme: dark)') ? 'Oscuro' : 'Claro'],
      ['Idioma', navigator.language],
    ];
    dev.innerHTML = info.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    return caps.filter((c) => c[1]).length + '/' + caps.length;
  };
  render();
  $('#caps-rerun').addEventListener('click', () => { const r = render(); list.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 300 }); toast({ title: 'Detección actualizada', msg: `${r} funciones disponibles.`, type: 'info', duration: 2500 }); });
  window.addEventListener('resize', () => { clearTimeout(capabilities._t); capabilities._t = setTimeout(render, 300); });
  registerDemo('demo-caps', { reset: render });
}
