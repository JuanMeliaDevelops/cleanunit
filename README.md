# CLEANUNIT_1 — sitio del producto

Sitio estático del concepto CLEANUNIT_1 (Diseño y Producción 3, UP), con la estética de la lámina:
recorrido 3D por scroll (three.js), flechas a cada parte, el video de la interfaz en el display,
planos, ficha técnica y "behind the concept" con el proceso.

Va en `cleanunit.bymeliadesign.com`.

## Estructura

- `index.html`, `css/style.css`: la página.
- `src/scene.js`: modelo, materiales, rótulos (teclas, DOSE, cleanunit_1, USB/POWER), video en el display, luces y AO.
- `src/main.js`: vistas de cámara (`VIEWS`), flechas de cada paso (`CALLOUTS`) y scroll.
- `js/app.js`: el bundle que carga la página (se genera, no se edita a mano).
- `assets/`: modelo `.glb` optimizado, renders en webp, videos H.264, fuente Inter Tight.
- `tools/optimize-model.mjs`: pasa el `.glb` exportado de KeyShot a uno liviano.
- `tools/serve.mjs`: servidor local.

## Comandos

```
npm install
npm run build        # src/ → js/app.js (minificado)
npm run dev          # http://localhost:5190  (con ?debug: window.__cu para capturas)
npm run model -- "<ruta al .glb de KeyShot>" assets/model/cleanunit.glb
```

Después de tocar `src/` hay que correr `npm run build`: `js/app.js` va en el repo porque Hostinger publica los archivos tal cual.

## Cambiar una vista o una flecha

En `src/main.js`: cada vista tiene giro (`az`), altura (`el`), distancia (`d`), punto al que mira (`t`),
corrimiento en pantalla (`shift`) y ancho mínimo que tiene que entrar (`w`, para celulares).
Las flechas salen de puntos definidos en `anchors` (`src/scene.js`) y van a una posición de pantalla (`to`, y `mto` en celular).
