// Shared requestAnimationFrame scheduler.
// Every animated module registers a task; tasks are gated by viewport visibility
// and by document visibility, so off-screen demos cost nothing.

import { settings } from './state.js';

const tasks = new Set();
let rafId = 0;
let last = performance.now();
let running = false;

// FPS sampling (used by the performance section + adaptive quality)
const frameTimes = [];
export const stats = { fps: 60, frameMs: 16.7, activeTasks: 0 };

function frame(now) {
  const rawDt = now - last;
  last = now;
  const dt = Math.min(rawDt, 64) / 1000; // clamp to avoid jumps after tab switch
  const speed = settings.get('speed');
  frameTimes.push(rawDt);
  if (frameTimes.length > 60) frameTimes.shift();
  const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
  stats.frameMs = avg;
  stats.fps = 1000 / avg;

  let active = 0;
  for (const t of tasks) {
    if (!t.visible || t.paused) continue;
    active++;
    t.time += dt * (t.ignoreSpeed ? 1 : speed);
    try { t.fn(dt * (t.ignoreSpeed ? 1 : speed), t.time, now); } catch (err) { console.error('[loop]', t.name, err); t.paused = true; }
  }
  stats.activeTasks = active;
  rafId = requestAnimationFrame(frame);
}

function start() {
  if (running) return;
  running = true;
  last = performance.now();
  rafId = requestAnimationFrame(frame);
}
function stop() { running = false; cancelAnimationFrame(rafId); }

document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    for (const t of tasks) if (t.el === e.target) t.visible = e.isIntersecting;
  }
}, { rootMargin: '120px 0px' });

/**
 * Register an animation task.
 * @param {string} name
 * @param {(dt:number, time:number, now:number)=>void} fn
 * @param {{el?:Element, ignoreSpeed?:boolean, respectReduced?:boolean}} opts
 */
export function addTask(name, fn, opts = {}) {
  const t = {
    name, fn, el: opts.el || null, visible: !opts.el, paused: false, time: 0,
    ignoreSpeed: !!opts.ignoreSpeed, respectReduced: opts.respectReduced !== false,
  };
  if (t.respectReduced && settings.get('reducedMotion')) t.paused = true;
  tasks.add(t);
  if (t.el) io.observe(t.el);
  start();
  return {
    pause() { t.paused = true; },
    resume() { t.paused = false; },
    toggle(v = t.paused) { t.paused = !v; return !t.paused; },
    get paused() { return t.paused; },
    resetTime() { t.time = 0; },
    remove() { tasks.delete(t); if (t.el) io.unobserve(t.el); },
    _t: t,
  };
}

// Reduced-motion toggles pause/resume every task that respects it.
settings.subscribe((changed) => {
  if (!('reducedMotion' in changed)) return;
  for (const t of tasks) if (t.respectReduced) t.paused = changed.reducedMotion;
});

export function taskCount() { return tasks.size; }
