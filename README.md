# Zephyr Blows — Interactive Effects Playground

Laboratorio experimental de efectos visuales, animaciones, interacciones y capacidades del frontend moderno. Tiene 10 secciones y más de 80 demos funcionales. Cada demo incluye su nombre, una descripción, controles reales y un botón de reinicio.

## Cómo ejecutarlo

El proyecto es estático y no necesita compilación. Usa módulos ES, así que hay que servirlo por HTTP; abrir `index.html` directamente con `file://` no funciona.

```bash
# Opción 1: Python
cd effect-lab
python3 -m http.server 8000
# abre http://localhost:8000

# Opción 2: Node
npx serve .
```

No hay que instalar dependencias. Three.js viene incluido en `vendor/` y solo se carga cuando te acercas a la sección 3D. Las fuentes se cargan desde Fontshare y Google Fonts; si no hay conexión, se usan fuentes del sistema.

## Estructura

```
effect-lab/
├── index.html                 Marcado de todas las secciones y demos
├── css/
│   ├── base.css               Tokens de diseño, temas, reset, accesibilidad
│   ├── layout.css             Header, navegación, hero, secciones, drawer
│   ├── components.css         Botones, controles, toggles, rangos, tarjetas demo
│   └── demos.css              Estilos específicos de cada demo
├── js/
│   ├── main.js                Punto de entrada (cada módulo aislado con try/catch)
│   ├── core/
│   │   ├── state.js           Ajustes globales (en memoria durante la sesión) y detección del entorno
│   │   ├── loop.js            Scheduler único con requestAnimationFrame (pausa fuera de pantalla)
│   │   └── utils.js           Helpers, registro de demos, reinicio y binding de variables CSS
│   └── modules/
│       ├── shell.js           Navegación, scroll, drawer, revelado, botones de reinicio
│       ├── settings-panel.js  Panel global y "Activar todos los efectos"
│       ├── hero.js            Campo de partículas tipográficas
│       ├── animations.js      Entradas, muelles, morphing, texto cinético, scroll, parallax…
│       ├── cursor.js          Cursor personalizado, estela, partículas, magnetismo, distorsión SVG…
│       ├── touch.js           Ripple, presión, vibración, swipe, carrusel, drag & drop, multitouch…
│       ├── cards.js           Tilt 3D, glass, neón, holográfica, flip, expansión, iluminación…
│       ├── backgrounds.js     11 fondos en Canvas, que se pueden aplicar como fondo ambiental
│       ├── ui-components.js   Notificaciones, toasts, modales, dropdown, tabs, sliders…
│       ├── webgl.js           Shaders GLSL, refracción, ondas, líquido, CSS 3D, View Transitions
│       ├── three-scene.js     Escena Three.js (se carga en diferido)
│       ├── perf.js            Monitor de FPS, prueba de estrés, detección de capacidades
│       └── toast.js           Sistema de toasts accesible
└── vendor/three.module.min.js Three.js r170
```

## Secciones

1. **Hero**: partículas que forman palabras y reaccionan al puntero o al dedo.
2. **Animaciones**: entradas y salidas, bounce/elastic, morphing SVG, loops, texto cinético, typewriter, degradados, flotantes, animación por scroll, parallax, revelado y transiciones entre escenas.
3. **Cursor**: estilos de cursor, estela, partículas, botones magnéticos, spotlight, proximidad, distorsión SVG y bordes luminosos.
4. **Táctil**: ripple multitouch, presión, respuesta háptica real (solo si existe la Vibration API), tilt por arrastre o giroscopio, swipe, carrusel con inercia, drag & drop, campo multitouch y selección.
5. **Tarjetas**: 12 materiales y comportamientos distintos.
6. **Fondos**: 11 algoritmos en Canvas (partículas, conexiones, ondas, gradiente mesh, aurora, ruido, estrellas, Matrix, fluido, etc.). Cualquiera se puede aplicar como fondo de toda la página.
7. **Componentes UI**: notificaciones, toasts, modales, dropdown, sidebar, tabs, acordeón, progreso, loaders, skeleton, tooltips, botones animados y sliders.
8. **3D y WebGL**: Three.js, playground de shaders, refracción, ondas, líquido metaball, objetos CSS 3D, capas de profundidad, transiciones de página y scrubbing por scroll.
9. **Panel global**: tema, color de acento, velocidad, intensidad, blur, glow, sombras, cursor, fondo ambiental, grano, movimiento reducido y bajo consumo. Los ajustes se mantienen durante la sesión y se pueden copiar en JSON.
10. **Rendimiento**: FPS y tiempo de frame en vivo, tareas activas, nodos DOM, memoria, prueba de estrés y detección de más de 20 APIs del navegador.

## Rendimiento

- Hay un solo bucle `requestAnimationFrame` para todas las demos. Cada tarea se pausa cuando su demo sale de pantalla (IntersectionObserver) y cuando la pestaña está oculta.
- El DPR se limita según el modo. El **modo bajo consumo** reduce la resolución, las partículas y los FPS del fondo ambiental, y se sugiere automáticamente en dispositivos modestos.
- Three.js se carga con `import()` dinámico solo al acercarse a la sección 3D.
- Los efectos se animan con `transform` y `opacity` siempre que es posible.

## Accesibilidad

- Se respeta `prefers-reduced-motion`, y además hay un interruptor manual de movimiento reducido. Las demos interactivas siguen respondiendo, pero sin animaciones automáticas.
- Todo se puede usar con teclado: foco visible, Escape cierra los menús, los diálogos y el panel, y las tabs y el dropdown se manejan con flechas.
- Los controles tienen etiquetas, `aria-*` y regiones `aria-live` para los resultados.
- Ningún efecto depende solo del hover: en pantallas táctiles todo funciona con toque y arrastre.
- El cursor personalizado solo se activa con un puntero fino.
- Contraste alto en todos los temas.

## Tecnologías utilizadas

- HTML5 semántico (`<dialog>`, `<section>`, ARIA)
- CSS3: custom properties, `color-mix()`, `backdrop-filter`, container queries, transforms 3D, `clip-path`, `@property`, `mask`
- JavaScript moderno (ES modules, sin framework ni paso de build)
- Canvas 2D
- WebGL 1 y shaders GLSL escritos a mano
- Three.js r170, incluido en el proyecto
- Web Animations API
- View Transitions API (con respaldo en WAAPI)
- Filtros SVG (`feTurbulence`, `feDisplacementMap`) y morphing de paths SVG
- Pointer Events (multitouch y captura de puntero)
- IntersectionObserver y ResizeObserver
- Vibration API y DeviceOrientation (opcionales, solo si el dispositivo los soporta)
- Clipboard API para exportar la configuración

## Navegadores

Probado en las versiones actuales de Chromium. Las funciones avanzadas (View Transitions, Vibration, giroscopio) se detectan antes de usarse y tienen alternativa cuando no están disponibles. La sección 10 muestra qué soporta tu navegador.
