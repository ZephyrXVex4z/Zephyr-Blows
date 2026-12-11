// Zephyr Blows — entry point. Each module is isolated: a failure in one demo never breaks the rest.
import { initShell } from './modules/shell.js';
import { initSettingsPanel } from './modules/settings-panel.js';
import { initHero } from './modules/hero.js';
import { initAnimations } from './modules/animations.js';
import { initCursor } from './modules/cursor.js';
import { initTouch } from './modules/touch.js';
import { initCards } from './modules/cards.js';
import { initBackgrounds } from './modules/backgrounds.js';
import { initUI } from './modules/ui-components.js';
import { initWebGL } from './modules/webgl.js';
import { initPerf } from './modules/perf.js';
import { initOffscreen } from './core/offscreen.js';

const modules = [
  ['hero', initHero], ['animations', initAnimations], ['cursor', initCursor], ['touch', initTouch],
  ['cards', initCards], ['backgrounds', initBackgrounds], ['ui', initUI], ['webgl', initWebGL], ['perf', initPerf],
  ['settings', initSettingsPanel],
];

for (const [name, init] of modules) {
  try { init(); } catch (err) { console.error(`[effect-lab] módulo «${name}» falló:`, err); }
}
// Shell last: it snapshots every control's default value for the reset buttons
// and binds generic CSS-variable controls once all demos have built their DOM.
try { initShell(); } catch (err) { console.error('[effect-lab] shell', err); }
try { initOffscreen(); } catch (err) { console.error('[effect-lab] offscreen', err); }
document.documentElement.classList.add('is-ready');

// "Activar todos los efectos compatibles": also switch on every optional effect toggle inside demos.
document.addEventListener('effectlab:all-on', () => {
  ['#bg-reactive', '#water-rain', '#three-glass', '#neon-flicker', '#tilt-glare', '#ly-dof', '#car-snap', '#drag-inertia', '#gb-surface', '#haptic-vibrate']
    .forEach((sel) => { const el = document.querySelector(sel); if (el && !el.disabled && !el.checked) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); } });
});

// Skill download: check the ZIP exists in the repo before downloading; otherwise explain it.
import('./modules/toast.js').then(({ toast }) => {
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-skill-dl]');
    if (!a || a.dataset.checked === '1') return;
    e.preventDefault();
    let ok = false;
    try { const r = await fetch(a.getAttribute('href'), { method: 'HEAD', cache: 'no-store' }); ok = r.ok; } catch { ok = false; }
    if (!ok) { toast({ title: 'Skill no disponible', msg: 'No se encontró zephyr-blows-skill.zip en la raíz del repositorio.', type: 'error' }); return; }
    a.dataset.checked = '1'; a.click(); delete a.dataset.checked;
    toast({ title: 'Descargando la Skill', msg: 'Súbela a Claude en Configuración → Capacidades → Skills.', type: 'success' });
  });
});
