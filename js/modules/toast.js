// Global toast system: positions, progress bar, pause on hover, swipe to dismiss, actions, promise toasts.
import { $ } from '../core/utils.js';

const COLORS = { info: 'var(--info)', success: 'var(--ok)', warn: 'var(--warn)', error: 'var(--danger)' };
let toaster;

export function setToastPosition(pos) { toaster = toaster || $('#toaster'); toaster.dataset.pos = pos; }

/**
 * @param {{title:string, msg?:string, type?:string, duration?:number, action?:{label:string, fn:Function}, loading?:boolean}} o
 */
export function toast(o) {
  toaster = toaster || $('#toaster');
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', o.type === 'error' ? 'alert' : 'status');
  el.style.setProperty('--tc', COLORS[o.type] || COLORS.info);
  el.innerHTML = `${o.loading ? '<span class="spin" aria-hidden="true"></span>' : '<span class="toast__icon" aria-hidden="true"></span>'}
    <div><div class="toast__title"></div>${o.msg ? '<div class="toast__msg"></div>' : ''}</div>
    ${o.action ? '<button class="toast__act" type="button"></button>' : '<span></span>'}
    <span class="toast__bar"></span>`;
  el.querySelector('.toast__title').textContent = o.title;
  if (o.msg) el.querySelector('.toast__msg').textContent = o.msg;
  const top = toaster.dataset.pos.startsWith('top');
  toaster.appendChild(el);

  const fromY = top ? -24 : 24;
  el.animate([{ opacity: 0, transform: `translateY(${fromY}px) scale(.96)` }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' });

  const duration = o.duration ?? 4000;
  const bar = el.querySelector('.toast__bar');
  let barAnim = null;
  if (!o.loading && duration > 0) {
    barAnim = bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration, easing: 'linear', fill: 'forwards' });
    barAnim.onfinish = () => close();
    el.addEventListener('pointerenter', () => barAnim.pause());
    el.addEventListener('pointerleave', () => barAnim.play());
  } else bar.style.display = 'none';

  let closed = false;
  function close(dir = 0) {
    if (closed) return; closed = true;
    const a = el.animate([{ opacity: 1, transform: el.style.transform || 'none' }, { opacity: 0, transform: `translateX(${dir * 120}px) scale(.94)` }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = () => {
      const h = el.offsetHeight;
      el.animate([{ height: h + 'px', marginTop: '0px' }, { height: '0px', marginTop: '-10px', padding: '0' }], { duration: 180, fill: 'forwards' }).onfinish = () => el.remove();
    };
  }

  if (o.action) {
    const b = el.querySelector('.toast__act');
    b.textContent = o.action.label;
    b.addEventListener('click', () => { o.action.fn(); close(); });
  }

  // swipe to dismiss
  let sx = null, dx = 0;
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; sx = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (sx === null) return; dx = e.clientX - sx; el.style.transform = `translateX(${dx}px)`; el.style.opacity = String(1 - Math.min(Math.abs(dx) / 200, 0.8)); });
  const end = () => { if (sx === null) return; sx = null; if (Math.abs(dx) > 90) close(Math.sign(dx)); else { el.style.transform = ''; el.style.opacity = ''; } dx = 0; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);

  return {
    close,
    update(next) {
      el.querySelector('.toast__title').textContent = next.title;
      let m = el.querySelector('.toast__msg');
      if (!m && next.msg) { m = document.createElement('div'); m.className = 'toast__msg'; el.querySelector('.toast__title').after(m); }
      if (m && next.msg) m.textContent = next.msg;
      el.setAttribute('role', next.type === 'error' ? 'alert' : 'status');
      el.style.setProperty('--tc', COLORS[next.type] || COLORS.info);
      const spin = el.querySelector('.spin'); if (spin) spin.outerHTML = '<span class="toast__icon" aria-hidden="true"></span>';
      bar.style.display = '';
      bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: next.duration || 2500, fill: 'forwards' }).onfinish = () => close();
    },
  };
}
