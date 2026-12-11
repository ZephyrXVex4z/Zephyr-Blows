# Contribuir a Zephyr Blows

Gracias por tu interés. Cualquier mejora es bienvenida: nuevos efectos, correcciones, rendimiento o accesibilidad.

1. Haz un fork y crea una rama: `git checkout -b feat/mi-efecto`.
2. Sirve el proyecto localmente (`python3 -m http.server 8000`) y prueba con mouse, táctil y teclado.
3. Sigue las reglas del proyecto:
   - Sin dependencias nuevas ni paso de build.
   - Registra las animaciones en el bucle compartido (`js/core/loop.js`), no crees bucles propios.
   - Respeta `prefers-reduced-motion` y el modo bajo consumo.
   - Ningún efecto debe depender solo del hover.
   - Sin desbordamiento horizontal a 320 px.
4. Abre un Pull Request describiendo el cambio, con una captura o un GIF si es visual.

Al contribuir aceptas que tu aporte se publique bajo la [licencia Apache 2.0](LICENSE).
