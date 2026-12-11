// EFFECT LAB — entry point. Each module is isolated: a failure in one demo never breaks the rest.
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
document.documentElement.classList.add('is-ready');

// "Activar todos los efectos compatibles": also switch on every optional effect toggle inside demos.
document.addEventListener('effectlab:all-on', () => {
  ['#bg-reactive', '#water-rain', '#three-glass', '#neon-flicker', '#tilt-glare', '#ly-dof', '#car-snap', '#drag-inertia', '#gb-surface', '#haptic-vibrate']
    .forEach((sel) => { const el = document.querySelector(sel); if (el && !el.disabled && !el.checked) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); } });
});
