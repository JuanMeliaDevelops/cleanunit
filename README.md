# CLEANUNIT_1 — sitio del producto

Sitio estático del concepto CLEANUNIT_1 (Diseño y Producción 3, UP), con la estética de la lámina:
recorrido 3D por scroll (three.js), flechas a cada parte, el video de la interfaz en el display,
planos, ficha técnica y "behind the concept" con el proceso.

Va en `cleanunit.bymeliadesign.com`.

## Cómo funciona

El recorrido no es 3D en vivo: son 169 cuadros renderizados (8 vistas y 24 cuadros entre cada una) que el scroll va pasando.
Las flechas, las teclas que se tocan y el video del display se ubican con `assets/frames/frames.json`, que guarda dónde cae cada pieza en cada cuadro.
Por eso los cuadros de KeyShot tienen que salir con **las mismas cámaras** (ver `keyshot/LEEME.md`).

- `src/views.js`: las vistas (cámara y lugar en pantalla), las flechas y las teclas. Todo sale de acá.
- `src/main.js`: la web. Elige el cuadro según el scroll, dibuja las flechas, apoya el video sobre el display y dispara los clips (`assets/video/clips`).
- `keyshot/cleanunit_frames.py`: script para la consola de KeyShot con la cámara exacta de cada cuadro. Se genera con `npm run keyshot`.
- `tools/dev/frames.html` + `src/dev/frames.js`: los cuadros provisorios en three.js (`src/scene.js`) y `frames.json`.
- `tools/frames.mjs`: pasa los PNG (provisorios o de KeyShot) a webp de 1400 y 800 px.

## Comandos

```
npm install
npm run build                     # src/ → js/app.js
npm run dev                       # http://localhost:5190
npm run keyshot                   # regenera el script de KeyShot y las referencias (después de tocar src/views.js)
npm run frames -- "<carpeta>"     # PNG de KeyShot → assets/frames
```

Cuadros provisorios: `npm run dev:frames`, abrir `/tools/dev/frames.html` y correr `renderAll()` y `renderColors()` en la consola; después `npm run frames`.

`js/app.js` va en el repo porque Hostinger publica los archivos tal cual.
