// 07 — UI component showcase
import { $, $$, num, registerDemo, clamp, rand } from '../core/utils.js';
import { settings, env, cssVar } from '../core/state.js';
import { toast, setToastPosition } from './toast.js';

const dur = (ms) => (settings.get('reducedMotion') ? 1 : ms / settings.get('speed'));

export function initUI() {
  notifications(); toasts(); modal(); dropdown(); sidebar(); tabs(); accordion(); progress(); skeleton(); tooltips(); fancyButtons(); sliders();
}

/* ---------- UI·01 notifications ---------- */
function notifications() {
  const list = $('#notify-list'), bell = $('#bell'), count = $('#bell-count'), d = $('#notify-dur');
  const C = { success: ['var(--ok)', 'Exportación lista', 'Tu efecto se exportó como CSS.'], info: ['var(--info)', 'Nuevo shader', 'Se añadió «Voronoi» al laboratorio.'], warn: ['var(--warn)', 'FPS bajos', 'Considera activar el modo bajo consumo.'], error: ['var(--danger)', 'Error de WebGL', 'Contexto perdido; se recuperará solo.'] };
  let n = 0;
  const upd = () => { const k = list.children.length; count.textContent = k; bell.classList.toggle('has-count', k > 0); bell.setAttribute('aria-label', `Notificaciones: ${k}`); };
  const remove = (li, dir = 1) => {
    if (li._gone) return; li._gone = true; li._t && li._t.cancel();
    const h = li.offsetHeight;
    li.animate([{ transform: li.style.transform || 'none', opacity: 1 }, { transform: `translateX(${dir * 110}%)`, opacity: 0 }], { duration: dur(260), easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
      li.animate([{ height: h + 'px', marginBottom: '0px' }, { height: '0px', marginBottom: '-8px', padding: 0, borderWidth: 0 }], { duration: dur(200), easing: 'ease-out', fill: 'forwards' }).onfinish = () => { li.remove(); upd(); };
    };
  };
  const add = (type) => {
    const [c, title, msg] = C[type];
    const li = document.createElement('li'); li.className = 'notice'; li.style.setProperty('--nc', c);
    li.innerHTML = `<span class="notice__dot"></span><div><strong></strong><small></small></div><button type="button" aria-label="Cerrar notificación"><svg aria-hidden="true"><use href="#i-close"/></svg></button><span class="notice__time"></span>`;
    li.querySelector('strong').textContent = `${title} #${++n}`; li.querySelector('small').textContent = msg;
    list.prepend(li);
    while (list.children.length > 4) remove(list.lastElementChild);
    li.animate([{ transform: 'translateY(-14px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dur(380), easing: 'cubic-bezier(.16,1,.3,1)' });
    li._t = li.querySelector('.notice__time').animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: num(d), fill: 'forwards' });
    li._t.onfinish = () => remove(li);
    li.addEventListener('pointerenter', () => li._t.pause()); li.addEventListener('pointerleave', () => !li._gone && li._t.play());
    li.querySelector('button').addEventListener('click', () => remove(li));
    // swipe to dismiss
    let sx = null, dx = 0;
    li.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; sx = e.clientX; dx = 0; li.setPointerCapture(e.pointerId); li._t.pause(); });
    li.addEventListener('pointermove', (e) => { if (sx == null) return; dx = e.clientX - sx; li.style.transform = `translateX(${dx}px)`; li.style.opacity = 1 - Math.min(0.7, Math.abs(dx) / 250); });
    const end = () => { if (sx == null) return; sx = null; if (Math.abs(dx) > 80) remove(li, Math.sign(dx)); else { li.style.transform = ''; li.style.opacity = ''; li._t.play(); } };
    li.addEventListener('pointerup', end); li.addEventListener('pointercancel', end);
    bell.classList.remove('ring'); void bell.offsetWidth; bell.classList.add('ring');
    upd();
  };
  $$('[data-notify]').forEach((b) => b.addEventListener('click', () => add(b.dataset.notify)));
  bell.addEventListener('click', () => { [...list.children].forEach((li, i) => setTimeout(() => remove(li), i * 60)); });
  registerDemo('demo-notify', { reset() { list.innerHTML = ''; n = 0; upd(); } });
  upd();
}

/* ---------- UI·02 toasts ---------- */
function toasts() {
  const pos = $('#toast-pos'), type = $('#toast-type'), prev = $$('#toast-preview i');
  const applyPos = () => { setToastPosition(pos.value); prev.forEach((i) => i.classList.toggle('is-on', i.dataset.pos === pos.value)); };
  pos.addEventListener('change', applyPos); applyPos();
  $('#toast-fire').addEventListener('click', () => {
    const t = type.value;
    if (t === 'info') toast({ title: 'Información', msg: 'Pasa el cursor para pausar el temporizador.', type: 'info' });
    if (t === 'success') toast({ title: 'Guardado', msg: 'Los ajustes se aplicaron correctamente.', type: 'success' });
    if (t === 'undo') {
      const card = $('#demo-toast'); card.style.opacity = '.45';
      toast({ title: 'Demo archivada', msg: 'La tarjeta se atenuó. ¿Deshacer?', type: 'warn', duration: 6000, action: { label: 'Deshacer', fn: () => { card.style.opacity = ''; toast({ title: 'Restaurada', type: 'success', duration: 2000 }); } } });
      setTimeout(() => (card.style.opacity = ''), 6200);
    }
    if (t === 'promise') {
      const tt = toast({ title: 'Compilando shader…', loading: true, duration: 0 });
      const ok = Math.random() > 0.25;
      setTimeout(() => tt.update(ok ? { title: 'Shader compilado', msg: '612 instrucciones en 38 ms.', type: 'success', loading: false, duration: 3500 } : { title: 'Error de compilación', msg: 'Línea 14: identificador no declarado (simulado).', type: 'error', loading: false, duration: 4500 }), 1600);
    }
  });
  registerDemo('demo-toast', { reset() { applyPos(); } });
}

/* ---------- UI·03 modal ---------- */
function modal() {
  const dlg = $('#modal'), openBtn = $('#modal-open'), type = $('#modal-type'), card = $('.modal__card', dlg);
  const frames = () => {
    const t = type.value;
    if (t === 'origin') {
      const b = openBtn.getBoundingClientRect(), c = card.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (c.left + c.width / 2), dy = b.top + b.height / 2 - (c.top + c.height / 2);
      return [{ transform: `translate(${dx}px, ${dy}px) scale(${b.width / c.width}, ${b.height / c.height})`, opacity: 0, borderRadius: '999px' }, { transform: 'none', opacity: 1 }];
    }
    return { scale: [{ transform: 'scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], slide: [{ transform: 'translateY(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], flip: [{ transform: 'perspective(800px) rotateX(-70deg)', opacity: 0, transformOrigin: '50% 0' }, { transform: 'none', opacity: 1, transformOrigin: '50% 0' }], blur: [{ filter: 'blur(20px)', transform: 'scale(1.08)', opacity: 0 }, { filter: 'none', transform: 'none', opacity: 1 }] }[t];
  };
  let closing = false;
  openBtn.addEventListener('click', () => {
    if (typeof dlg.showModal !== 'function') { dlg.setAttribute('open', ''); return; }
    dlg.showModal(); closing = false;
    card.animate(frames(), { duration: dur(type.value === 'origin' ? 520 : 420), easing: 'cubic-bezier(.16,1,.3,1)' });
    dlg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(250) });
  });
  const close = () => {
    if (closing || !dlg.open) return; closing = true;
    const a = card.animate(frames().reverse(), { duration: dur(260), easing: 'cubic-bezier(.7,0,.84,0)', fill: 'forwards' });
    dlg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur(260), fill: 'forwards' });
    a.onfinish = () => { dlg.close(); dlg.getAnimations().forEach((x) => x.cancel()); card.getAnimations().forEach((x) => x.cancel()); openBtn.focus(); };
  };
  $$('[data-close]', dlg).forEach((b) => b.addEventListener('click', close));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  registerDemo('demo-modal', { reset() { if (dlg.open) dlg.close(); } });
}

/* ---------- UI·04 dropdown ---------- */
function dropdown() {
  const dd = $('#dropdown'), trig = $('#dd-trigger'), items = $$('[role=menuitem]', dd), val = $('#dd-value'), style = $('#dd-style');
  dd.dataset.style = style.value;
  style.addEventListener('change', () => (dd.dataset.style = style.value));
  const open = (focusIdx = 0) => { dd.classList.add('is-open'); trig.setAttribute('aria-expanded', 'true'); setTimeout(() => items[focusIdx]?.focus({ preventScroll: true }), 30); };
  const close = (refocus = true) => { dd.classList.remove('is-open'); trig.setAttribute('aria-expanded', 'false'); if (refocus) trig.focus({ preventScroll: true }); };
  trig.addEventListener('click', () => (dd.classList.contains('is-open') ? close() : open()));
  trig.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); open(0); } if (e.key === 'ArrowUp') { e.preventDefault(); open(items.length - 1); } });
  items.forEach((it, i) => {
    it.addEventListener('click', () => { val.textContent = it.textContent; close(); toast({ title: it.textContent, msg: 'Acción seleccionada en el menú.', type: 'info', duration: 2200 }); });
    it.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      if (e.key === 'Home') { e.preventDefault(); items[0].focus(); } if (e.key === 'End') { e.preventDefault(); items.at(-1).focus(); }
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') close(false);
    });
  });
  document.addEventListener('pointerdown', (e) => { if (!dd.contains(e.target) && dd.classList.contains('is-open')) close(false); });
  registerDemo('demo-dropdown', { reset() { close(false); val.textContent = 'Elegir acción'; dd.dataset.style = 'scale'; } });
}

/* ---------- UI·05 sidebar ---------- */
function sidebar() {
  const shell = $('#app-shell'), tog = $('#side-toggle'), ind = $('#side-ind'), items = $$('.side-item', shell), view = $('#side-view'), ov = $('#side-overlay');
  const place = () => { const a = shell.querySelector('.side-item.is-active'); if (a) ind.style.transform = `translateY(${a.offsetTop}px)`; };
  items.forEach((it) => it.addEventListener('click', () => {
    items.forEach((o) => { o.classList.toggle('is-active', o === it); o.toggleAttribute('aria-current', o === it); });
    view.textContent = it.dataset.view; view.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: dur(300), easing: 'ease-out' });
    place();
    if (shell.classList.contains('is-overlay')) setCollapsed(true);
  }));
  const setCollapsed = (c) => { shell.classList.toggle('is-collapsed', c); tog.setAttribute('aria-expanded', String(!c)); tog.setAttribute('aria-label', c ? 'Expandir barra lateral' : 'Colapsar barra lateral'); };
  tog.addEventListener('click', () => setCollapsed(!shell.classList.contains('is-collapsed')));
  ov.addEventListener('change', () => { shell.classList.toggle('is-overlay', ov.checked); setCollapsed(ov.checked); });
  // start collapsed on very narrow stages so content stays readable
  const ro = new ResizeObserver(() => place()); ro.observe(shell);
  if (shell.clientWidth < 360) setCollapsed(true);
  place();
  registerDemo('demo-sidebar', { reset() { shell.classList.remove('is-overlay'); setCollapsed(shell.clientWidth < 360); items[0].click(); } });
}

/* ---------- UI·06 tabs ---------- */
function tabs() {
  const root = $('#tabs'), tabsEls = $$('[role=tab]', root), ind = $('#tabs-ind'), style = $('#tabs-style');
  let cur = 0;
  const place = () => { const t = tabsEls[cur]; ind.style.width = t.offsetWidth + 'px'; ind.style.transform = `translateX(${t.offsetLeft}px)`; };
  const select = (i, focus = false) => {
    if (i === cur) return; const dir = i > cur ? 1 : -1; const prevP = $('#' + tabsEls[cur].getAttribute('aria-controls'));
    tabsEls.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    const p = $('#' + tabsEls[i].getAttribute('aria-controls'));
    prevP.hidden = true; p.hidden = false;
    p.animate([{ opacity: 0, transform: `translateX(${dir * 30}px)` }, { opacity: 1, transform: 'none' }], { duration: dur(360), easing: 'cubic-bezier(.16,1,.3,1)' });
    cur = i; place(); if (focus) tabsEls[i].focus();
  };
  tabsEls.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', (e) => {
      const m = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (m) { e.preventDefault(); select((cur + m + tabsEls.length) % tabsEls.length, true); }
      if (e.key === 'Home') { e.preventDefault(); select(0, true); } if (e.key === 'End') { e.preventDefault(); select(tabsEls.length - 1, true); }
    });
  });
  style.addEventListener('change', () => { root.dataset.style = style.value; requestAnimationFrame(place); });
  new ResizeObserver(place).observe(root);
  document.fonts && document.fonts.ready.then(place);
  place();
  registerDemo('demo-tabs', { reset() { root.dataset.style = 'pill'; select(0); place(); } });
}

/* ---------- UI·07 accordion ---------- */
function accordion() {
  const items = $$('#accordion .acc-item'), multi = $('#acc-multi');
  const set = (it, open) => { it.classList.toggle('is-open', open); it.querySelector('button').setAttribute('aria-expanded', String(open)); };
  items.forEach((it) => it.querySelector('button').addEventListener('click', () => {
    const open = !it.classList.contains('is-open');
    if (open && !multi.checked) items.forEach((o) => o !== it && set(o, false));
    set(it, open);
  }));
  items.forEach((it, i) => set(it, i === 0));
  registerDemo('demo-accordion', { reset() { items.forEach((it, i) => set(it, i === 0)); } });
}

/* ---------- UI·08 progress ---------- */
function progress() {
  const v = $('#pb-value'), indet = $('#pb-indet'), stage = $('#demo-progress .stage-progress');
  const lin = $('#pb-linear'), str = $('#pb-striped'), ring = $('#pb-ring'), numEl = $('#pb-num'), steps = $$('#pb-steps li');
  let sim = null;
  const render = (val) => {
    const f = val / 100;
    [lin, str, ring].forEach((el) => el.style.setProperty('--v', f));
    numEl.textContent = Math.round(val) + '%'; lin.setAttribute('aria-valuenow', Math.round(val));
    steps.forEach((s, i) => s.classList.toggle('is-done', val >= (i + 1) * 25 - 0.01));
  };
  v.addEventListener('input', () => render(num(v)));
  indet.addEventListener('change', () => { stage.classList.toggle('is-indet', indet.checked); if (indet.checked) lin.removeAttribute('aria-valuenow'); else render(num(v)); numEl.textContent = indet.checked ? '…' : numEl.textContent; });
  $('#pb-sim').addEventListener('click', () => {
    clearInterval(sim); indet.checked = false; stage.classList.remove('is-indet');
    let x = 0; v.value = 0; render(0); window.__fillRange && window.__fillRange(v);
    sim = setInterval(() => {
      x = Math.min(100, x + rand(2, 11)); v.value = Math.round(x); v.dispatchEvent(new Event('input', { bubbles: true }));
      if (x >= 100) { clearInterval(sim); toast({ title: 'Carga completa', type: 'success', duration: 2000 }); }
    }, 180);
  });
  render(num(v));
  registerDemo('demo-progress', { reset() { clearInterval(sim); stage.classList.remove('is-indet'); render(num(v)); } });
}

/* ---------- UI·10 skeleton ---------- */
function skeleton() {
  const card = $('#sk-card'), d = $('#sk-delay');
  let t = null;
  const load = () => { clearTimeout(t); card.setAttribute('aria-busy', 'true'); t = setTimeout(() => card.setAttribute('aria-busy', 'false'), num(d)); };
  $('#sk-reload').addEventListener('click', load);
  const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); load(); } }); io.observe(card);
  registerDemo('demo-skeleton', { reset: load });
}

/* ---------- UI·11 tooltips ---------- */
function tooltips() {
  const tip = $('#tooltip'), delay = $('#tip-delay');
  let timer = null, owner = null;
  const show = (el) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      owner = el; tip.textContent = el.dataset.tip; tip.hidden = false;
      const r = el.getBoundingClientRect(), gap = 10, vw = innerWidth, vh = innerHeight;
      let pos = el.dataset.pos || 'top';
      tip.style.left = '0px'; tip.style.top = '0px'; tip.dataset.pos = pos;
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      const place = (p) => ({ top: [r.left + r.width / 2 - tw / 2, r.top - th - gap], bottom: [r.left + r.width / 2 - tw / 2, r.bottom + gap], left: [r.left - tw - gap, r.top + r.height / 2 - th / 2], right: [r.right + gap, r.top + r.height / 2 - th / 2] }[p]);
      let [x, y] = place(pos);
      const flip = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
      if (x < 8 || x + tw > vw - 8 || y < 8 || y + th > vh - 8) { const alt = place(flip[pos]); if (!(alt[0] < 8 || alt[0] + tw > vw - 8 || alt[1] < 8 || alt[1] + th > vh - 8)) { pos = flip[pos]; [x, y] = alt; } else { pos = r.top > th + gap + 8 ? 'top' : 'bottom'; [x, y] = place(pos); } }
      tip.dataset.pos = pos;
      tip.style.left = clamp(x, 8, vw - tw - 8) + 'px'; tip.style.top = clamp(y, 8, vh - th - 8) + 'px';
      requestAnimationFrame(() => tip.classList.add('is-on'));
    }, num(delay));
  };
  const hide = () => { clearTimeout(timer); owner = null; tip.classList.remove('is-on'); };
  $$('[data-tip]').forEach((el) => {
    el.setAttribute('aria-describedby', 'tooltip');
    el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && show(el));
    el.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && hide());
    el.addEventListener('focus', () => show(el)); el.addEventListener('blur', hide);
    // long-press on touch
    let lp = null;
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; lp = setTimeout(() => { delay.value; show(el); }, 380); });
    ['pointerup', 'pointercancel'].forEach((ev) => el.addEventListener(ev, (e) => { if (e.pointerType === 'mouse') return; clearTimeout(lp); setTimeout(hide, 1400); }));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && hide());
  window.addEventListener('scroll', () => owner && hide(), { passive: true });
  registerDemo('demo-tooltip', { reset: hide });
}

/* ---------- UI·12 fancy buttons ---------- */
function fancyButtons() {
  // on touch, tapping toggles the hover-only looks
  $$('.fb-liquid, .fb-draw, .fb-glitch').forEach((b) => b.addEventListener('click', () => b.classList.toggle('is-on')));
  $('.fb-shine').addEventListener('click', (e) => { const b = e.currentTarget; b.classList.remove('is-shine'); void b.offsetWidth; b.classList.add('is-shine'); });
  const conf = $('#fb-confetti');
  conf.addEventListener('click', () => {
    const cols = [cssVar('--accent'), cssVar('--accent-3'), '#fff', '#f5d76e'];
    const n = env.budget(36);
    for (let i = 0; i < n; i++) {
      const c = document.createElement('span'); c.className = 'confetto'; c.style.background = cols[i % cols.length];
      conf.appendChild(c);
      const a = rand(-Math.PI, 0), s = rand(60, 160), x = Math.cos(a) * s, y = Math.sin(a) * s;
      c.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 }, { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${rand(-400, 400)}deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(calc(-50% + ${x * 1.2}px), calc(-50% + ${y + 120}px)) rotate(${rand(-700, 700)}deg)`, opacity: 0 }], { duration: dur(rand(900, 1400)), easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => c.remove();
    }
  });
  const ld = $('#fb-load'); let lt = null;
  ld.addEventListener('click', () => {
    if (ld.classList.contains('is-loading')) return;
    if (ld.classList.contains('is-done')) { ld.classList.remove('is-done'); return; }
    ld.classList.add('is-loading'); ld.setAttribute('aria-busy', 'true');
    lt = setTimeout(() => { ld.classList.remove('is-loading'); ld.classList.add('is-done'); ld.removeAttribute('aria-busy'); lt = setTimeout(() => ld.classList.remove('is-done'), 2200); }, 1500);
  });
  registerDemo('demo-fancybtn', { reset() { clearTimeout(lt); ld.classList.remove('is-loading', 'is-done'); $$('.fb.is-on').forEach((b) => b.classList.remove('is-on')); $$('.confetto').forEach((c) => c.remove()); } });
}

/* ---------- UI·13 sliders ---------- */
function sliders() {
  const a = $('#sl-a'), aOut = $('#sl-a-out'), lo = $('#sl-lo'), hi = $('#sl-hi'), dual = $('#sl-dual'), dualRead = $('#sl-dual-read'), knob = $('#knob'), kv = $('#knob-val'), steps = $('#sl-steps'), sum = $('#sl-summary');
  const SIZES = ['XS', 'S', 'M', 'L', 'XL'];
  let kval = 40;
  const summary = () => (sum.textContent = `Burbuja ${a.value} · Rango ${lo.value}–${hi.value} · Perilla ${Math.round(kval)} · Talla ${SIZES[steps.value]}`);
  const bubble = () => { const p = (a.value - a.min) / (a.max - a.min); aOut.textContent = a.value; aOut.parentElement.style.setProperty('--pct', `calc(${p * 100}% + ${(0.5 - p) * 20}px)`); summary(); };
  a.addEventListener('input', bubble);
  const dualUpd = (e) => {
    if (+lo.value > +hi.value - 5) { if (e && e.target === lo) lo.value = +hi.value - 5; else hi.value = +lo.value + 5; }
    dual.style.setProperty('--lo', lo.value + '%'); dual.style.setProperty('--hi', hi.value + '%');
    dualRead.textContent = `${lo.value} – ${hi.value}`;
    lo.style.zIndex = +lo.value > 90 ? 3 : 1; summary();
  };
  lo.addEventListener('input', dualUpd); hi.addEventListener('input', dualUpd);
  const setKnob = (v) => { kval = clamp(v, 0, 100); knob.style.setProperty('--v', kval / 100); knob.setAttribute('aria-valuenow', Math.round(kval)); kv.textContent = Math.round(kval); summary(); };
  let drag = null;
  knob.addEventListener('pointerdown', (e) => { drag = { y: e.clientY, x: e.clientX, v: kval }; knob.setPointerCapture(e.pointerId); });
  knob.addEventListener('pointermove', (e) => { if (!drag) return; setKnob(drag.v + (drag.y - e.clientY) * 0.5 + (e.clientX - drag.x) * 0.5); });
  knob.addEventListener('pointerup', () => (drag = null)); knob.addEventListener('pointercancel', () => (drag = null));
  knob.addEventListener('wheel', (e) => { e.preventDefault(); setKnob(kval - Math.sign(e.deltaY) * 4); }, { passive: false });
  knob.addEventListener('keydown', (e) => {
    const m = { ArrowUp: 2, ArrowRight: 2, ArrowDown: -2, ArrowLeft: -2, PageUp: 10, PageDown: -10 }[e.key];
    if (m) { e.preventDefault(); setKnob(kval + m); } if (e.key === 'Home') { e.preventDefault(); setKnob(0); } if (e.key === 'End') { e.preventDefault(); setKnob(100); }
  });
  steps.addEventListener('input', () => { steps.setAttribute('aria-valuetext', SIZES[steps.value]); summary(); });
  bubble(); dualUpd(); setKnob(40);
  registerDemo('demo-sliders', { reset() { setKnob(40); bubble(); dualUpd(); $$('input[type=range]', $('#demo-sliders')).forEach((r) => window.__fillRange && window.__fillRange(r)); } });
}
