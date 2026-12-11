// App shell: header, navigation, section tracking, drawer, reveal-on-view, reset buttons, range fills.
import { $, $$, resetDemo, snapshotControls, bindCssVarControls, bindOutputs } from '../core/utils.js';

export function initShell() {
  const topbar = $('#topbar');
  const progress = $('.scroll-progress span');

  // ---- scroll: progress bar + header state (rAF throttled, passive) ----
  let lastY = window.scrollY, ticking = false;
  const onScroll = () => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);
    topbar.classList.toggle('is-scrolled', y > 20);
    const menuOpen = !$('#mobile-nav').hidden;
    topbar.classList.toggle('is-hidden', !menuOpen && y > 400 && y > lastY + 4);
    if (y < lastY - 4) topbar.classList.remove('is-hidden');
    lastY = y; ticking = false;
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  // ---- active section tracking for nav + rail ----
  const sections = $$('main > section[id]');
  const navLinks = $$('.topnav a, .rail a');
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const id = e.target.id;
      navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => spy.observe(s));

  // ---- mobile nav ----
  const menuBtn = $('#btn-menu');
  const mnav = $('#mobile-nav');
  const setMenu = (open) => {
    mnav.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.innerHTML = `<svg aria-hidden="true"><use href="#i-${open ? 'close' : 'menu'}"/></svg>`;
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) { $$('a', mnav).forEach((a, i) => a.style.setProperty('--i', i)); $('a', mnav).focus(); }
  };
  menuBtn.addEventListener('click', () => setMenu(mnav.hidden));
  mnav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });

  // ---- drawer ----
  const drawer = $('#drawer'), scrim = $('#drawer-scrim'), sBtn = $('#btn-settings');
  const setDrawer = (open) => {
    drawer.classList.toggle('is-open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    drawer.inert = !open;
    sBtn.setAttribute('aria-expanded', String(open));
    if (open) { scrim.hidden = false; requestAnimationFrame(() => scrim.classList.add('is-open')); setTimeout(() => $('#drawer-close').focus(), 50); }
    else { scrim.classList.remove('is-open'); setTimeout(() => (scrim.hidden = true), 300); sBtn.focus({ preventScroll: true }); }
  };
  sBtn.addEventListener('click', () => setDrawer(!drawer.classList.contains('is-open')));
  $('#drawer-close').addEventListener('click', () => setDrawer(false));
  scrim.addEventListener('click', () => setDrawer(false));
  $('#drawer-more').addEventListener('click', () => setDrawer(false));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (drawer.classList.contains('is-open')) setDrawer(false);
    if (!mnav.hidden) { setMenu(false); menuBtn.focus(); }
  });

  // ---- reveal demos & section heads as they enter the viewport ----
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-visible'); revealIO.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  $$('.demo, .reveal').forEach((el) => revealIO.observe(el));

  // ---- range fill percentage (for track gradient) ----
  const fill = (r) => { const min = +r.min || 0, max = +r.max || 100; r.style.setProperty('--pct', ((r.value - min) / (max - min)) * 100 + '%'); };
  document.addEventListener('input', (e) => { if (e.target.matches('input[type=range]')) fill(e.target); });
  $$('input[type=range]').forEach(fill);
  window.__fillRange = fill;

  // ---- generic control bindings ----
  bindCssVarControls();
  bindOutputs();
  snapshotControls(document.querySelector('main'));

  // ---- reset buttons ----
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-reset]');
    if (!b) return;
    const demo = b.closest('.demo');
    if (demo) { resetDemo(demo); $$('input[type=range]', demo).forEach(fill); }
  });
}
