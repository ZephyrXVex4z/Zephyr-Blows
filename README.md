<div align="center">

# ZEPHYR BLOWS

**Interactive Effects Playground** — más de 80 efectos visuales, animaciones e interacciones del frontend moderno que puedes tocar, ajustar y reiniciar.

[![Licencia: Apache 2.0](https://img.shields.io/badge/licencia-Apache%202.0-c6ff4a?style=for-the-badge)](LICENSE)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-r170-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![Sin build](https://img.shields.io/badge/build-ninguno-3fd5ff?style=for-the-badge)

<br />

<a href="./zephyr-blows-skill.zip?raw=true">
  <img alt="Instala esta Skill para Claude o tu IA" src="https://img.shields.io/badge/%E2%AC%87%20Instala%20esta%20Skill-para%20Claude%20o%20tu%20IA-c6ff4a?style=for-the-badge&labelColor=0a0d05" />
</a>

<br /><br />

<img src="assets/brand/logo-horizontal-dark.svg" alt="Logo de Zephyr Blows" height="56" />

<br /><br />

<img src="assets/readme/hero.png" alt="Portada de Zephyr Blows con el título en partículas" width="100%" />

<sub>Antes llamado EFFECT LAB.</sub>

</div>

---

## Contenido

- [Características](#características)
- [Vista previa](#vista-previa)
- [Instala la Skill para tu IA](#instala-la-skill-para-tu-ia)
- [Inicio rápido](#inicio-rápido)
- [Estructura](#estructura)
- [Secciones](#secciones)
- [Rendimiento](#rendimiento)
- [Accesibilidad](#accesibilidad)
- [Tecnologías](#tecnologías)
- [Navegadores](#navegadores)
- [Marca](#marca)
- [Contribuir](#contribuir)
- [Licencia](#licencia)
- [Autor](#autor)

## Características

- **10 secciones y más de 80 demos**, cada una con nombre, descripción, controles reales y botón de reinicio.
- **Cero dependencias y cero build**: HTML, CSS y JavaScript con módulos ES. Three.js va incluido en `vendor/` y se carga en diferido.
- **Pensado para táctil**: ripple multitouch, swipe, carrusel con inercia, tilt por giroscopio y campo multitouch.
- **Panel global** para cambiar tema, acento, velocidad, intensidad, blur, glow, movimiento reducido y bajo consumo en tiempo real.
- **Un solo bucle `requestAnimationFrame`** que pausa lo que no está en pantalla.
- **Accesible**: teclado completo, `prefers-reduced-motion` y regiones `aria-live`.
- **Skill para IA incluida**: descarga un paquete para que Claude (u otra IA) aplique estos efectos en tus proyectos.

## Vista previa

<div align="center">
  <img src="assets/readme/mobile.png" alt="Zephyr Blows en un móvil de 390 px" width="280" />
  &nbsp;&nbsp;
  <img src="assets/readme/skill.png" alt="Sección para descargar la Skill" width="520" />
</div>

## Instala la Skill para tu IA

El repositorio incluye **[`zephyr-blows-skill.zip`](./zephyr-blows-skill.zip?raw=true)**, una Skill con instrucciones (`SKILL.md`), una referencia técnica de cada efecto y un kit de módulos JavaScript sin dependencias: spotlight, hover por proximidad, ripple, presión, tilt táctil, swipe, carrusel con inercia, campo multitouch, tilt 3D, profundidad, flip, expansión FLIP e iluminación dinámica.

También puedes descargarla desde el botón **«Instala la Skill para tu IA»** del sitio.

| Dónde | Cómo instalarla |
|---|---|
| **Claude.ai / app de escritorio** | Configuración → Capacidades → Skills → *Subir skill* → elige `zephyr-blows-skill.zip`. |
| **Claude Code** | `unzip zephyr-blows-skill.zip -d ~/.claude/skills/` (o en `.claude/skills/` dentro de tu proyecto). |
| **Otra IA** | Descomprime el ZIP y adjunta `SKILL.md` y la carpeta `kit/` a la conversación. |

Después pide, por ejemplo: *«Usa la skill de Zephyr Blows para añadir tilt 3D y efecto flip a las tarjetas de mi portafolio»*.

```
zephyr-blows/
├── SKILL.md              Instrucciones, catálogo y reglas
├── LICENSE               Apache 2.0
├── references/effects.md Parámetros y detalles de cada efecto
└── kit/
    ├── core/             loop.js · env.js · dom.js
    ├── effects/          12 módulos ES
    └── effects.css       Estilos de cada efecto
```

## Inicio rápido

Es un sitio estático, pero usa módulos ES, así que hay que servirlo por HTTP (abrir `index.html` con `file://` no funciona).

```bash
git clone <url-de-este-repositorio> zephyr-blows
cd zephyr-blows

# Opción 1: Python
python3 -m http.server 8000

# Opción 2: Node
npx serve .
```

Abre `http://localhost:8000`. No hay nada que instalar.

**GitHub Pages:** en *Settings → Pages*, elige la rama principal y la carpeta raíz. Todas las rutas son relativas, así que funciona también en subrutas de proyecto.

## Estructura

```
zephyr-blows/
├── index.html                 Marcado de todas las secciones y demos
├── zephyr-blows-skill.zip     Skill descargable para Claude u otra IA
├── LICENSE · NOTICE           Licencia Apache 2.0 y avisos de terceros
├── assets/brand/              Logos, favicon, íconos de app y og-image
├── assets/readme/             Capturas para este README
├── css/
│   ├── base.css               Tokens de diseño, temas, reset, accesibilidad
│   ├── layout.css             Header, navegación, hero, secciones, drawer
│   ├── components.css         Botones, controles, toggles, rangos, tarjetas demo
│   └── demos.css              Estilos específicos de cada demo
├── js/
│   ├── main.js                Punto de entrada (cada módulo aislado con try/catch)
│   ├── core/
│   │   ├── state.js           Ajustes globales en memoria y detección del entorno
│   │   ├── loop.js            Scheduler único con requestAnimationFrame (se duerme en reposo)
│   │   ├── offscreen.js       Pausa animaciones CSS/WAAPI de demos fuera de pantalla
│   │   └── utils.js           Helpers, registro de demos, reinicio y variables CSS
│   └── modules/
│       ├── shell.js           Navegación, scroll, drawer, revelado, reinicios
│       ├── settings-panel.js  Panel global y «Activar todos los efectos»
│       ├── hero.js            Campo de partículas tipográficas
│       ├── animations.js      Entradas, muelles, morphing, texto cinético, parallax…
│       ├── cursor.js          Cursor, estela, partículas, magnetismo, distorsión SVG…
│       ├── touch.js           Ripple, presión, vibración, swipe, carrusel, multitouch…
│       ├── cards.js           Tilt 3D, glass, neón, holográfica, flip, expansión…
│       ├── backgrounds.js     11 fondos en Canvas aplicables como fondo ambiental
│       ├── ui-components.js   Notificaciones, toasts, modales, dropdown, tabs…
│       ├── webgl.js           Shaders GLSL, refracción, ondas, líquido, CSS 3D
│       ├── three-scene.js     Escena Three.js (carga diferida)
│       ├── perf.js            Monitor de FPS, prueba de estrés, capacidades
│       └── toast.js           Sistema de toasts accesible
└── vendor/three.module.min.js Three.js r170 (MIT)
```

## Secciones

1. **Hero**: partículas que forman palabras y reaccionan al puntero o al dedo.
2. **Animaciones**: entradas y salidas, bounce/elastic, morphing SVG, loops, texto cinético, typewriter, degradados, flotantes, scroll, parallax, revelado y transiciones entre escenas.
3. **Cursor**: estilos de cursor, estela, partículas, botones magnéticos, spotlight, proximidad, distorsión SVG y bordes luminosos.
4. **Táctil**: ripple multitouch, presión, respuesta háptica (solo con Vibration API), tilt por arrastre o giroscopio, swipe, carrusel con inercia, drag & drop, campo multitouch y selección.
5. **Tarjetas**: 12 materiales y comportamientos distintos.
6. **Fondos**: 11 algoritmos en Canvas (partículas, conexiones, ondas, mesh, aurora, ruido, estrellas, Matrix, fluido…), aplicables a toda la página.
7. **Componentes UI**: notificaciones, toasts, modales, dropdown, sidebar, tabs, acordeón, progreso, loaders, skeleton, tooltips, botones animados y sliders.
8. **3D y WebGL**: Three.js, playground de shaders, refracción, ondas, líquido metaball, objetos CSS 3D, capas de profundidad, transiciones de página y scrubbing por scroll.
9. **Panel global**: tema, acento, velocidad, intensidad, blur, glow, sombras, cursor, fondo ambiental, grano, movimiento reducido y bajo consumo. Los ajustes duran la sesión y se pueden copiar en JSON.
10. **Rendimiento**: FPS y tiempo de frame en vivo, tareas activas, nodos DOM, memoria, prueba de estrés y detección de más de 20 APIs.

## Rendimiento

- Un solo bucle `requestAnimationFrame`; cada tarea se pausa fuera de pantalla (IntersectionObserver) y con la pestaña oculta. Si no queda ninguna tarea activa, el bucle se duerme y despierta solo cuando hace falta.
- Las animaciones CSS y las Web Animations infinitas de cada demo se pausan mientras está fuera de pantalla (`js/core/offscreen.js`), y las demos lejanas usan `content-visibility: auto` para saltarse layout y pintado.
- Sin layout forzado por frame: tamaños y posiciones se cachean (ResizeObserver, scroll) y las variables CSS solo se escriben cuando su valor cambia. En reposo, el cursor, los botones magnéticos y la distorsión SVG no hacen trabajo.
- DPR limitado según el modo. El **modo bajo consumo** reduce resolución, partículas y FPS del fondo, y se sugiere en dispositivos modestos.
- Three.js se carga con `import()` dinámico al acercarse a la sección 3D.
- Animaciones sobre `transform` y `opacity` siempre que es posible.

## Accesibilidad

- Respeta `prefers-reduced-motion` e incluye un interruptor manual de movimiento reducido.
- Uso completo con teclado: foco visible, Escape cierra menús, diálogos y panel; tabs y dropdown con flechas.
- Controles con etiquetas, `aria-*` y regiones `aria-live`.
- Ningún efecto depende solo del hover; en táctil todo funciona con toque y arrastre.
- El cursor personalizado solo se activa con puntero fino.

## Tecnologías

HTML5 semántico · CSS3 (custom properties, `color-mix()`, `backdrop-filter`, container queries, transforms 3D, `@property`, `mask`) · JavaScript ES Modules · Canvas 2D · WebGL 1 y GLSL · Three.js r170 · Web Animations API · View Transitions API · filtros SVG · Pointer Events · IntersectionObserver / ResizeObserver · Vibration y DeviceOrientation (opcionales) · Clipboard API.

## Navegadores

Probado en versiones actuales de Chromium. Las funciones avanzadas (View Transitions, Vibration, giroscopio) se detectan antes de usarse y tienen alternativa. La sección 10 muestra qué soporta tu navegador.

## Marca

Los logos para la web están en [`assets/brand/`](assets/brand): favicon (SVG e ICO), íconos de app, `site.webmanifest`, imagen para compartir (`og-image.png`) y logos en SVG para fondos oscuros y claros. El símbolo es una «Z» cuyo trazo inferior se rompe en ráfagas de viento. Paleta: Lime `#C6FF4A`, Ink `#0A0D05`, Paper `#ECEEE8`, Deep Green `#2F6B00`.

## Contribuir

Las contribuciones son bienvenidas. Lee [CONTRIBUTING.md](CONTRIBUTING.md) antes de abrir un Pull Request.

## Licencia

Distribuido bajo la **[Licencia Apache 2.0](LICENSE)**: puedes usarlo, modificarlo y redistribuirlo libremente, también en proyectos comerciales, conservando el aviso de copyright y la licencia. Consulta [NOTICE](NOTICE) para los componentes de terceros (Three.js, MIT).

## Autor

Hecho por **Zephyr** — [@ZephyrXVex4z](https://github.com/ZephyrXVex4z)

<div align="center"><sub>IN SEARCH OF A NEARER FUTURE</sub></div>
