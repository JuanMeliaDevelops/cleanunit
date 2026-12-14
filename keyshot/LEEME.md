# Renders de KeyShot para la web

La web recorre **433 cuadros** con el scroll: 8 planos cerrados, con 48 cuadros de transición entre cada uno (144 en el primero, hero → rueda).
Son 16:9, de 1920 × 1080, con fondo transparente. La web pone detrás el estudio oscuro y el charco de luz.
Además hay **7 macros** (la última, m-rear, es el panel trasero con el USB-C y la llave) para la sección de detalles. Las cámaras salen de `src/views.js`. Si cambiás algo ahí, corré `npm run keyshot` y se regenera `cleanunit_frames.py`.

Cómo se eligieron la luz y los encuadres: `ESTILO-TE.md`.

## La luz: estudio propio, no se guarda nada en el .bip

`cu-studio.hdr` es la luz de estudio. Lo genera `node tools/studio-hdr.mjs` y tiene:

- un softbox cenital grande adelante (la luz que aprobaste en la prueba);
- otro alto atrás;
- paneles grandes a los costados con franjas oscuras entre medio, para que el aluminio tome degradés;
- dos filos atrás;
- un charco de luz en el piso, que el frente refleja en los planos bajos.

Todo el cuerpo es aluminio, así que su brillo depende de qué refleja. Con un estudio negro sale negro.
Por eso el estudio es claro y el fondo oscuro lo pone la web.

Antes de renderizar, el script activa en la escena abierta:

- este HDR;
- el motor **GPU**;
- sombras de contacto en el piso;
- salida con transparencia.

No guarda nada: tu `render LAST.bip` queda como estaba.

## Calidad

- **GPU, 256 muestras, sin denoise.** El denoise vuelve plástico el aluminio arenado; sin denoise se conserva la textura real. Con la 3070 tarda unos 16 s por cuadro en 1920: unos 40 minutos el recorrido entero.
- KeyShot toma el ángulo de visión como **horizontal**. El script lo convierte desde el vertical que usa la web (`FOV_AXIS = "h"`).

## Renderizar sin tocar la ventana de KeyShot

KeyShot puede abrir una segunda instancia que corre el script y renderiza sola. Funciona aunque la compu esté bloqueada:

```
set CU_MODE=frames
set CU_SAMPLES=256
set CU_OUT=C:\Users\<vos>\Desktop\cleanunit_frames\v2
"C:\Program Files\KeyShot11\bin\keyshot.exe" "<ruta>\render LAST.bip" -script "<ruta>\keyshot\cleanunit_frames.py"
```

Al terminar queda abierta: cerrala sin guardar.

Si los rótulos de la interfaz no están en su lugar, KeyShot abre un cartel y se frena. Los rótulos son estas tres imágenes de `DYP 3/CU-01/Final Entrega/Interface`:

- `ALL INTERFACE.jpg`
- `Interface!.jpg`
- `dosis de 0.jpg`

Alcanza con dejar ahí imágenes negras, porque el display tiene que quedar negro.

Modos (`CU_MODE`):

| modo | qué hace |
|---|---|
| `keys` | un cuadro por plano: para revisar encuadre y luz (`CU_WIDTH=800`, `CU_SAMPLES=64`), o en 4K (`CU_WIDTH=3840`) para las fotos de reposo de la web |
| `frames` | los 433 cuadros; si se corta, sigue desde el último |
| `macros` | las 6 fotos de detalle |
| `colors` | las 4 fotos de las tarjetas de color: pinta el cuerpo de cada color (metal de color con el hex de `src/views.js`) y al terminar lo deja en aluminio |
| `cameras` | crea cámaras guardadas `cu_*` para mirarlas en el visor |

También se puede correr desde la consola de la ventana abierta:

```
CU_MODE = "keys"
exec(open(r"<ruta>\cleanunit_frames.py", encoding="utf-8").read())
```

## Pasarlo a la web

```
node tools/frames.mjs "C:/Users/<vos>/Desktop/cleanunit_frames/v2"
node tools/frames.mjs --stills "C:/Users/<vos>/Desktop/cleanunit_frames/v2/macros" assets/img
```

- El primero los pasa a webp con transparencia (1600 px para compu, 960 px para celular), en `assets/frames`.
- El segundo hace lo mismo con las fotos sueltas.
- Planos 4K (`keys` con `CU_WIDTH=3840`): `node tools/frames.mjs --keys "<carpeta>/keys"` → `assets/frames/still`. La web los muestra cuando el scroll se frena en cada plano, así se leen las marcas chicas (1·2·3, MODE, PUSH).
- Fotos de color: renderizalas con la luz de estudio oscura (la de siempre) y sin sombra en el piso (`CU_SHADOWS=False`, `CU_WIDTH=3840`). Con la luz clara el metal de color refleja blanco y los colores salen lavados. Después `node tools/lineup.mjs "<carpeta>/colors"` las recorta con el mismo recuadro → `assets/img/lineup-<color>.webp`.
- Paradas intermedias en 4K (`STOPS` en src/views.js, por ejemplo `touch` = el 01): `CU_MODE="keys"`, `CU_ONLY="touch"`, `CU_WIDTH=3840`, y `node tools/frames.mjs --keys`. La web la muestra al frenar ahí.
- Los datos de cada cuadro (flechas, teclas, display) salen de `tools/dev/frames.html` → `renderAll({ images: false })`, que guarda `frames.json`.

## El film del producto (animación en KeyShot)

Es para la sección "see it in action": el producto funcionando. Se arma con el *Animation wizard*. Para la pantalla, usá los clips de `assets/video/clips` como textura de video del display.

Guion sugerido: unos 30 s, 1920 × 1080, 24 fps, con la misma luz `cu-studio.hdr`.

| # | Toma | Animación | Display | Duración |
|---|------|-----------|---------|----------|
| 1 | Plano de entrada, apagado | — | negro | 2 s |
| 2 | Se prende | — | `power.mp4` | 4 s |
| 3 | Giro lento al perfil | Camera orbit | reposo | 5 s |
| 4 | Macro de la perilla | Rotation de la perilla, unos 120° | `dose.mp4` | 4 s |
| 5 | Tecla 2 | Translation −1 mm y vuelta | `gel.mp4` | 3 s |
| 6 | PUSH y corte al pico desde abajo | Translation de PUSH | `push.mp4` (moo!) | 5 s |
| 7 | Atrás: gira la rueda y sale una cápsula | Rotation + Translation | `empty.mp4` | 5 s |
| 8 | Cierre: producto entero, chico, en el charco de luz | — | reposo | 3 s |
- Cápsulas saliendo: `CU_MODE="eject"` (`CU_EJECT_N` cuadros, `CU_EJECT_MM` milímetros, `CU_EJECT_CAPS="1,2,3"`). Desde la vista de atrás, cada cápsula sube y el .bip no se guarda. Las piezas tienen los ejes del CAD: el script mide qué eje local las sube antes de moverlas. Más de ~20 mm y la cápsula se sale del cuadro por arriba.
- Un solo plano en 4K: `CU_MODE="keys"` con `CU_ONLY="hero"` (lista separada por comas).

## Rueda de expulsión

La rueda del costado (`Boton eyect`) tiene I, II y III; la paleta marca el número elegido. En reposo apunta a I. El modo `eject` la gira (un cuarto de vuelta por número, `CU_KNOB_STEP` cuadros cada uno), la aprieta `CU_KNOB_MM` (se hunden solo la paleta y la tapa blancas; el aro de aluminio queda fijo) y, en la vista `back`, sube la cápsula. KeyShot aplica cada `applyTransform` en los ejes propios de la pieza, así que después de cada giro el script mide dónde quedó el centro de la rueda y la devuelve a su eje. Con `CU_EJECT_SKIP_TURN=1` no vuelve a renderizar los cuadros del giro (sirve para rehacer solo el apretado y las cápsulas).
