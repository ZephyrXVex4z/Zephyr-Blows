// Two-way binding between [data-setting] controls and the global settings store,
// presets, "all effects on", JSON export and live preview.
import { $, $$ } from '../core/utils.js';
import { settings, DEFAULTS, THEMES, env } from '../core/state.js';
import { toast } from './toast.js';

const PRESETS = {
  calm: { speed: 0.6, intensity: 0.6, glow: 0.4, shadow: 0.7, blur: 24, grain: false, cursor: false },
  default: { speed: 1, intensity: 1, glow: 1, shadow: 1, blur: 18, grain: true },
  hyper: { speed: 1.6, intensity: 1.6, glow: 1.8, shadow: 1.4, blur: 12, grain: true, ambient: true, cursor: env.hover },
};

function refreshOutput(input) {
  if (input.type === 'range') {
    const out = input.id && document.querySelector(`output[for="${input.id}"]`);
    if (out) out.textContent = input.value + (input.dataset.suffix || '');
    window.__fillRange && window.__fillRange(input);
  }
}

function syncControls() {
  const s = settings.all();
  $$('[data-setting]').forEach((el) => {
    const key = el.dataset.setting;
    const v = s[key];
    if (el.type === 'checkbox') el.checked = !!v;
    else if (el.type === 'radio') el.checked = el.value === v;
    else if (String(el.value) !== String(v)) el.value = v;
    refreshOutput(el);
  });
  $$('#swatches button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.accent.toLowerCase() === String(s.accent).toLowerCase())));
  const json = $('#pp-json');
  if (json) json.textContent = JSON.stringify(s, null, 2);
}

export function activateAll() {
  settings.set({
    reducedMotion: false,
    ambient: true,
    grain: true,
    cursor: env.hover, // only where a fine pointer exists
    intensity: Math.max(settings.get('intensity'), 1.3),
    glow: Math.max(settings.get('glow'), 1.4),
    lowPower: false,
  });
  document.dispatchEvent(new CustomEvent('effectlab:all-on'));
  toast({ title: 'Todos los efectos compatibles activos', msg: env.hover ? 'Cursor, fondo ambiental, grano y demos en reproducción.' : 'El cursor personalizado se omite en pantallas táctiles.', type: 'success' });
}

export function initSettingsPanel() {
  $$('[data-setting]').forEach((el) => {
    const key = el.dataset.setting;
    const handler = () => {
      let v;
      if (el.type === 'checkbox') v = el.checked;
      else if (el.type === 'radio') { if (!el.checked) return; v = el.value; }
      else if (el.type === 'range') v = parseFloat(el.value);
      else v = el.value;
      const patch = { [key]: v };
      if (key === 'theme' && THEMES[v]) patch.accent = THEMES[v].accent;
      settings.set(patch);
    };
    el.addEventListener(el.type === 'range' || el.type === 'color' ? 'input' : 'change', handler);
  });

  $$('#swatches button').forEach((b) => b.addEventListener('click', () => settings.set({ accent: b.dataset.accent })));

  $$('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    settings.set(PRESETS[b.dataset.preset]);
    $$('[data-preset]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    toast({ title: `Preajuste «${b.textContent}» aplicado`, type: 'info', duration: 2500 });
  }));

  $$('[data-all-on], #btn-all-on').forEach((b) => b.addEventListener('click', activateAll));

  $('#pf-reset').addEventListener('click', () => {
    settings.reset();
    $$('[data-preset]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
    $('#global-panel').classList.remove('is-resetting'); void $('#global-panel').offsetWidth; $('#global-panel').classList.add('is-resetting');
    toast({ title: 'Valores globales restaurados', type: 'info', duration: 2500 });
  });

  $('#pf-copy').addEventListener('click', async () => {
    const text = JSON.stringify(settings.all(), null, 2);
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: 'Configuración copiada', msg: 'JSON en el portapapeles.', type: 'success', duration: 2500 });
    } catch {
      // Clipboard can be blocked inside sandboxed iframes: fall back to selecting the JSON.
      const pre = $('#pp-json'); const r = document.createRange(); r.selectNodeContents(pre);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      toast({ title: 'Portapapeles no disponible', msg: 'He seleccionado el JSON para que lo copies manualmente.', type: 'warn' });
    }
  });

  settings.subscribe(syncControls);
  syncControls();
  void DEFAULTS;
}
