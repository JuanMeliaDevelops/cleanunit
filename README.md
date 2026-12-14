# CLEANUNIT_1 — sitio del producto

Sitio estático del concepto CLEANUNIT_1 (Diseño y Producción 3, UP), en el idioma de las páginas de producto de teenage engineering:

- estudio oscuro y producto en planos cerrados que se encadenan con el scroll;
- flechas a cada parte y el video de la interfaz en el display;
- detalles en macro, colores, planos, ficha técnica y "behind the concept" con el proceso.

Va en `cleanunit.bymeliadesign.com`.

## Cómo funciona

El recorrido no es 3D en vivo. Son 865 cuadros de KeyShot, de 2560 × 1440 con fondo transparente: 8 planos con 96 cuadros de transición entre cada uno (288 en el primero, que tiene la parada 01 en el medio y gira mucho), que el scroll va pasando. Se muestra un solo cuadro por vez, nítido (no se funden dos: con tantos cuadros el giro ya es continuo), y la web sigue al scroll con una inercia corta, así el giro es continuo también en el celular. El tramo de la franja entre atrás (03) y abajo (04) no se renderiza: esos cuadros quedan como archivos vacíos.

- La web pone detrás el fondo oscuro y un charco de luz que sigue al producto.
- Las flechas, las teclas que se tocan y el video del display se ubican con `assets/frames/frames.json`, que guarda dónde cae cada pieza en cada cuadro.
- Ese archivo sale de una réplica en three.js con **las mismas cámaras** (ver `keyshot/LEEME.md`).

Archivos:

- `src/views.js`: los planos (cámara, encuadre, luz de fondo), las macros, las flechas y las teclas. Todo sale de acá.
- `src/main.js`: la web. Elige el cuadro según el scroll, encuadra el plano en la pantalla, dibuja las flechas, apoya el video sobre el display y dispara los clips (`assets/video/clips`).
- `keyshot/cleanunit_frames.py`: script de KeyShot con la cámara exacta de cada cuadro y de cada macro. Se genera con `npm run keyshot`.
- `keyshot/cu-studio.hdr`: la luz de estudio. Se genera con `tools/studio-hdr.mjs`. `cu-studio-light.hdr` es la versión clara, para las fotos de color.
- `src/sound.js`: los sonidos de las teclas (bips cortos de sintetizador, hechos en el navegador) y la música de fondo. La música es `assets/audio/music.m4a`: 40 compases de Back & Forth (20syl, la del video) más suaves (menos agudos, más baja), con un cruce corto en el corte y 1 s del principio repetido al final, así da vueltas sin pausa mientras la página esté abierta. Si el archivo no está, suena un lofi sintetizado.
- `src/display.js`: el display en vivo (gel elegido, dosis, modo automático o manual, nivel de cada cápsula), dibujado en SVG sobre el vidrio. Los videos de `assets/video/clips` quedan para encender, dispensar y la cápsula vacía.
- `keyshot/ESTILO-TE.md`: cómo muestra TE sus productos y qué tomamos.
- `tools/dev/frames.html` + `src/dev/frames.js`: réplica en three.js para probar planos y generar `frames.json`.
- `tools/frames.mjs`: pasa los PNG de KeyShot a webp de 1600 y 960 px, AVIF de 1600 y 2560, y los planos 4K de reposo a 2880 px. Los de 2560 se piden de a uno, cuando el scroll queda quieto entre dos paradas en una pantalla grande o densa.
  Los de 1600 (compu) también salen en AVIF (un 37% menos de peso, más fieles al render y más rápidos de abrir); la web los usa si el navegador abre AVIF, y si no, el webp. En el celular (960) queda webp. Solo los AVIF: `node tools/frames.mjs --avif <carpeta>`.
- Teclas y perilla de la vista de arriba: `CU_MODE="press"` (4K) renderiza cada tecla hundida; `node tools/frames.mjs --press <carpeta>/press` recorta lo que cambia a `assets/frames/press` y deja la foto base como `still/display.webp`. La perilla de DOSE se gira sobre la foto, recortando solo la pieza que sobresale (tapa y moleteado): el aro con la barra es parte del cuerpo y queda quieto.
- Llave de encendido (easter egg de 03): `CU_MODE="press"`, `CU_ONLY=power`, `CU_POWER_AXIS=0`, `CU_POWER_MM=5.5`, `CU_POWER_N=13`. La llave es la nueva de `keyshot/power-switch` (perilla, tira naranja y base negra; `node keyshot/power-switch.mjs keyshot/power-switch` genera las mallas y el script de KeyShot las carga solo en lugar de "Power button"): prendida, todo naranja; apagada, la perilla sola sobre la base negra, 4K. `node tools/frames.mjs --power <carpeta>/press` recorta la llave en `assets/frames/power` y deja `power-00` (prendida) como `still/rear.webp`. En la web, al pasar el mouse por la llave aparece la marca; al tocar se desliza a apagado y vuelve.
- Luz: `CU_ENV_BRIGHT` y `CU_ENV_ROT` cambian el brillo y el giro del HDR del estudio para una foto puntual.
- `SHIFT` en `src/views.js`: en compu corre el cuadro de costado en algunos puntos del recorrido, para que el producto quede del lado libre del texto (01, controles y display).
- Rueda y cápsulas: `CU_MODE="eject"` gira la rueda del costado hasta I, II o III, la aprieta y, desde la vista de atrás, sube la cápsula. Sale `<vista>-c<n>-NN.png` para `side` (02) y `back` (03). `node tools/frames.mjs --eject <carpeta>/eject` los pasa a `assets/frames/eject`. En la web, elegir un gel gira la rueda hasta su número (select) y eject la aprieta, sube la cápsula y la vuelve a bajar (press, swap). Las fotos 4K de la rueda quieta en II y III salen con `CU_EJECT_TURN_ONLY=1`, `CU_KNOB_STEP=1` y 4K, y quedan en `still/<vista>-w<n>.webp`.
- Versión de los archivos: `tools/frames.mjs` pone `v` en `frames.json` y la web la suma a cada cuadro, foto y clip; `npm run build` le pone huella a `style.css` y `app.js` en `index.html` (`tools/stamp.mjs`). Así nadie ve copias viejas guardadas. Después de cambiar un clip: `node tools/frames.mjs --bump`.
- `tools/te-logo.mjs <imagen> assets/img/te-logo.webp`: el logo de TE para el crédito del pie (claro sobre transparente, 96 px de alto).
- `tools/dimensions.mjs <original> assets/img/dimensions.webp`: los planos de medidas como líneas claras sobre transparente (se ven sobre el fondo de la página sin recuadro). El original sale del PDF vectorial (`Final Entrega/Planos TE.pdf`) a 4000 px: las cuatro vistas en una fila, líneas blancas sobre negro.
- `tools/lineup.mjs`: recorta las fotos de color con el mismo recuadro para la sección de colores (la web muestra carbon black, midnight blue y silver purple), y deja además una versión grande (`-full`) que se abre al tocar la foto.

## Comandos

```
npm install
npm run build                     # src/ → js/app.js
npm run dev                       # http://localhost:5190
npm run keyshot                   # regenera el script de KeyShot (después de tocar src/views.js)
npm run frames -- "<carpeta>"     # PNG de KeyShot → assets/frames
npm run frames -- --stills "<carpeta>" assets/img   # fotos de detalle 4K (CU_MODE=macros, CU_WIDTH=3840) → 960/1600/2400/3840 en avif y webp
npm run frames -- --keys "<carpeta>/keys"            # planos 4K → assets/frames/still (se ven al frenar el scroll)
node tools/lineup.mjs "<carpeta>/colors"             # fotos de color → assets/img/lineup-*.webp (+ -full)
node tools/retouch-dose.mjs <display.png> <salida.png> # oscurece lo impreso alrededor de la perilla (DOSE, − +); con la luz del recorrido: 3.5 0.35. La salida va como base.png de --press
```

Probar planos sin KeyShot:

1. Corré `npm run dev:frames` y abrí `/tools/dev/frames.html`.
2. En la consola, `keys()` guarda un cuadro por plano y `macros()` las macros.
3. `renderAll({ images: false })` regenera `frames.json`.

`js/app.js` va en el repo porque Hostinger publica los archivos tal cual.
