# Renders de KeyShot para la web

La web recorre **169 cuadros** con el scroll (8 vistas y 24 cuadros de transición entre cada una).
Hoy usa cuadros provisorios hechos en three.js. Esta guía es para reemplazarlos por renders de KeyShot
con las **mismas cámaras**. Así las flechas, las teclas que se tocan y el video del display siguen cayendo en su lugar.

El script es `cleanunit_frames.py`. Tiene adentro la posición exacta de la cámara en cada cuadro.

## 1. Preparar la escena

- Abrí `render LAST.bip`. Busca los rótulos (PUSH, MODE, 1·2·3…) en `Descargas/CU-01`; si no están, copiá ahí `Interface/Assets` y `Interface/4x` de la entrega final, o los botones salen lisos.
- **Display en negro.** Sacale la textura de la interfaz y dejá el vidrio negro brillante. La web le apoya el video encima y lo cambia según la tecla que toques. Si el video queda "quemado" en el render, eso no se puede hacer.
- **Fondo transparente con sombra.** En *Environment* dejá *Ground shadows* activado. En *Image* (o *Render > Output*) activá *Include alpha (transparency)*. El script también lo pide. Después yo apoyo los cuadros sobre el gris del recorrido (#c9c9c4) y le saco el velo blanco que deja el piso.
- **Cuerpo blanco.** Los colores se hacen aparte (paso 4).
- No muevas el modelo: las cámaras están calculadas para donde está ahora.

## 2. Probar las cámaras (unos minutos)

1. *Window > Scripting Console > Browse…*, elegí `cleanunit_frames.py`.
2. Arriba del archivo dejá `MODE = "test"` y tocá *Run*.
3. Se guardan 8 imágenes en `Escritorio/cleanunit_frames/test`.
4. Comparalas con `keyshot/ref`. Tienen que mostrar el mismo encuadre; lo que cambia es la calidad.
5. Si la consola dice **"OJO … la cámara quedó en …"**, o un encuadre no coincide, mandame la carpeta `test` y lo ajusto.

El script trabaja con una cámara propia, **"CU web"**: tu "Cámara 1" no se toca y al terminar vuelve a quedar activa. Hace falta así porque KeyShot renderiza la cámara *guardada*: si solo movés el visor, todos los renders salen con la cámara anterior.

En vez de editar el archivo, podés elegir el modo desde la consola antes de correrlo:

```
CU_MODE = "frames"; CU_SAMPLES = 32
exec(open(r"<ruta>\cleanunit_frames.py", encoding="utf-8").read())
```

Con `MODE = "cameras"` el script crea además 8 cámaras guardadas (`cu_hero`, `cu_back`, …) para mirarlas en el visor.

## 3. Renderizar el recorrido

1. `MODE = "frames"` y *Run*. Si querés fijar la calidad, poné por ejemplo `SAMPLES = 128`; si no, usa la de la escena.
2. Salen `f000.png` … `f168.png`, de 1400 × 1400, en `Escritorio/cleanunit_frames`.
3. Si se corta o cerrás KeyShot, volvé a correrlo: sigue desde el último cuadro.

Con 32 muestras y denoise sale limpio y tarda unos 27 s por cuadro: cerca de 75 minutos en total.

## 4. Una foto por color

1. Poné el material del cuerpo en cada color. El cuerpo es "Aluminum Rough #3" (metal *Medido · Aluminio*). En *Material*, pasá *Tipo de Metal* a **Color** y cargá el Hex: carbon black `#3b3b3c`, midnight blue `#1f3b5c`, silver purple `#3a2541`. Para white volvé a *Medido*. Cambiarlo por script no sirve: KeyShot no toma el valor.
2. Cambiá `MODE = "color"` y `COLOR = "carbon-black"` (después `midnight-blue`, `silver-purple` y `white`) y corré.
3. Salen `c-<color>.png` en la misma carpeta.

Se usan en el paso de colores del recorrido y en la fila "FOUR COLORS".

## 5. Pasarlo a la web

Avisame cuando estén. Yo corro:

```
node tools/frames.mjs "C:/Users/<vos>/Desktop/cleanunit_frames"
```

Eso los pasa a webp livianos (1400 px para compu, 800 px para celular) y quedan en `assets/frames`.

## El film del producto (animación en KeyShot)

Es para la sección "SEE IT IN ACTION": el producto funcionando. Lo podés armar con el *Animation wizard* de KeyShot. Para la pantalla, usá los clips de `assets/video/clips` como textura de video del display.

Guion sugerido, unos 30 s en 1920 × 1080 a 24 fps:

| # | Toma | Animación en KeyShot | Display | Duración |
|---|------|----------------------|---------|----------|
| 1 | Producto apagado, de frente (cámara `cu_hero`) | — | negro | 2 s |
| 2 | Se prende | — | `power.mp4` (logo y arranque) | 4 s |
| 3 | Giro lento 3/4 | Turntable o Camera orbit | reposo | 5 s |
| 4 | Primer plano de la perilla (`cu_panel`) | Rotation de la perilla, unos 120° | `dose.mp4` | 4 s |
| 5 | Tecla 2 | Translation −1 mm y vuelta | `gel.mp4` | 3 s |
| 6 | PUSH y corte al pico desde abajo (`cu_under`) | Translation de PUSH | `push.mp4` (moo!) | 5 s |
| 7 | Atrás: la rueda gira y sale una cápsula (`cu_back`) | Rotation de la rueda + Translation de la cápsula | `empty.mp4` | 5 s |
| 8 | Cierre con los 4 colores | Model sets o cambio de material entre cortes | reposo | 3 s |

Si lo renderizás como secuencia de imágenes, yo lo edito y lo comprimo para la web.
