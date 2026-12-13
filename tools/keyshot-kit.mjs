// Genera keyshot/cleanunit_frames.py (cámaras exactas de cada cuadro del recorrido, en milímetros de KeyShot)
// y keyshot/ref/ (cómo tiene que verse cada vista). Correr después de tocar src/views.js:  npm run keyshot
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { VIEWS, ORDER, FPT, FRAMES, FOV, cameraAt, frameP, toKeyShot, COLORS } from '../src/views.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'keyshot');
fs.mkdirSync(path.join(OUT, 'ref'), { recursive: true });

const cam = (p) => { const c = cameraAt(p); return [...toKeyShot(c.pos), ...toKeyShot(c.target)]; };
const views = ORDER.map((n, i) => `    "${n}": ${JSON.stringify(cam(i))},`).join('\n');
const frames = [...Array(FRAMES).keys()].map((f) => `    ${JSON.stringify(cam(frameP(f)))},`).join('\n');

const py = `# -*- coding: utf-8 -*-
# CLEANUNIT_1 — cámaras del recorrido de cleanunit.bymeliadesign.com
# Archivo generado por tools/keyshot-kit.mjs a partir de src/views.js: no lo edites a mano salvo las opciones de abajo.
#
# Cómo usarlo (KeyShot 11):
#   1. Abrí "render LAST.bip". Dejá el display en negro (sin la textura de la interfaz): la web le pone el video encima.
#   2. Window > Scripting Console > Browse... elegí este archivo.
#   3. Cambiá MODE acá abajo, guardá, y tocá Run.
#
#   MODE = "cameras"  crea 8 cámaras guardadas (cu_hero, cu_touch, ...) para mirar cada vista.
#   MODE = "test"     renderiza las 8 vistas rápido en <OUT>/test para chequear contra keyshot/ref.
#   MODE = "frames"   renderiza los ${FRAMES} cuadros del recorrido (f000.png ... f${String(FRAMES - 1).padStart(3, '0')}.png).
#                     Si se corta, volvé a correrlo: sigue desde donde quedó.
#   MODE = "color"    renderiza la vista de colores con el color que tenga el cuerpo ahora, como c-<COLOR>.png.

MODE = "test"
COLOR = "carbon-black"      # para MODE = "color": ${COLORS.map((c) => c.slug).join(', ')}
SAMPLES = 0                 # 0 = usa la calidad de la escena; por ejemplo 128 para cuadros finales
TEST_SAMPLES = 24           # calidad de las pruebas
SIZE = 1400                 # cuadrado, en píxeles
FOV = ${FOV.toFixed(1)}                  # grados (cuadrado: igual en horizontal y vertical)

import lux, os, math

OUT = os.path.join(os.path.expanduser("~"), "Desktop", "cleanunit_frames")

# [posición x, y, z, punto al que mira x, y, z] en milímetros, eje Y para arriba.
VIEWS = {
${views}
}

FRAMES = [
${frames}
]


CAM = "CU web"   # cámara propia: tus cámaras (Cámara 1) no se tocan
START = lux.getCamera()


def use_cam():
    if CAM in lux.getCameras():
        lux.setCamera(CAM)
    else:
        lux.newCamera(CAM)


def apply(c):
    use_cam()
    p, t = c[:3], c[3:]
    d = [t[i] - p[i] for i in range(3)]
    n = math.sqrt(sum(x * x for x in d))
    d = [x / n for x in d]
    lux.setCameraPosition(tuple(p))
    lux.setCameraDirection(tuple(d))
    lux.setCameraUp((0.0, 1.0, 0.0))
    lux.setCameraFieldOfView(FOV)
    # KeyShot renderiza la cámara guardada: sin esto vuelve a la anterior.
    lux.saveCamera()


def check(c, label):
    got = lux.getCameraPosition()
    off = math.sqrt(sum((got[i] - c[i]) ** 2 for i in range(3)))
    if off > 1.0:
        print("OJO %s: la cámara quedó en %s y debía ir a %s (diferencia %.1f mm)" % (label, tuple(round(x, 1) for x in got), tuple(c[:3]), off))
    return off


def options(samples):
    o = lux.getRenderOptions()
    for name, args in (("setAddToQueue", (False,)), ("setOutputAlphaChannel", (True,))):
        try:
            getattr(o, name)(*args)
        except Exception as e:
            print("Aviso: no pude usar %s (%s)" % (name, e))
    if samples:
        try:
            o.setMaxSamplesRendering(samples)
        except Exception as e:
            print("Aviso: no pude fijar la calidad (%s)" % e)
    return o


def render(path, samples):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    lux.renderImage(path, SIZE, SIZE, options(samples))


MODE = globals().get("CU_MODE", MODE)    # desde la consola: CU_MODE = "frames" antes de correrlo
COLOR = globals().get("CU_COLOR", COLOR)
SAMPLES = globals().get("CU_SAMPLES", SAMPLES)

if MODE == "cameras":
    for name, c in VIEWS.items():
        cam = "cu_" + name
        lux.newCamera(cam)
        apply(c)
        check(c, cam)
    print("Listo: cámaras cu_*. Mirá cada una y compará con keyshot/ref.")

elif MODE == "test":
    for name, c in VIEWS.items():
        apply(c)
        check(c, name)
        render(os.path.join(OUT, "test", name + ".png"), TEST_SAMPLES)
        print("prueba", name)
    print("Listo: " + os.path.join(OUT, "test"))

elif MODE == "frames":
    for i, c in enumerate(FRAMES):
        path = os.path.join(OUT, "f%03d.png" % i)
        if os.path.exists(path):
            continue
        apply(c)
        check(c, "f%03d" % i)
        render(path, SAMPLES)
        print("cuadro %d/%d" % (i + 1, len(FRAMES)))
    print("Listo: " + OUT)

elif MODE == "color":
    apply(VIEWS["colors"])
    render(os.path.join(OUT, "c-%s.png" % COLOR), SAMPLES)
    print("Listo: c-%s.png" % COLOR)

else:
    print("MODE tiene que ser cameras, test, frames o color")

if START and START != CAM and MODE != "cameras":
    lux.setCamera(START)
`;
fs.writeFileSync(path.join(OUT, 'cleanunit_frames.py'), py);

// Referencias: cómo tiene que quedar cada vista (cuadros provisorios de three.js).
ORDER.forEach((n, i) => {
  const src = path.join(ROOT, 'assets/frames/800', `f${String(i * FPT).padStart(3, '0')}.webp`);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, 'ref', `${n}.webp`));
});
console.log(`keyshot/cleanunit_frames.py: ${ORDER.length} vistas, ${FRAMES} cuadros · referencias en keyshot/ref`);
