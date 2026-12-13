// Genera keyshot/cleanunit_frames.py: cámaras exactas de cada cuadro del recorrido y de las macros, en milímetros de KeyShot.
// Correr después de tocar src/views.js:  npm run keyshot
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { VIEWS, ORDER, FPT, FRAMES, ASPECT, MACROS, CARD, STOPS, cameraAt, cameraOf, frameP, toKeyShot, COLORS } from '../src/views.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'keyshot');

const cam = (p) => { const c = cameraAt(p); return [...toKeyShot(c.pos), ...toKeyShot(c.target), +c.fov.toFixed(3)]; };
const views = [...ORDER.map((n, i) => [n, i]), ...Object.entries(STOPS)].map(([n, p]) => `    "${n}": ${JSON.stringify(cam(p))},`).join('\n');
const card = (() => { const c = cameraOf(CARD); return JSON.stringify([...toKeyShot(c.pos), ...toKeyShot(c.target), c.fov]); })();
const macros = Object.entries(MACROS).map(([n, v]) => { const c = cameraOf(v); return `    "${n}": ${JSON.stringify([...toKeyShot(c.pos), ...toKeyShot(c.target), c.fov])},`; }).join('\n');
const frames = [...Array(FRAMES).keys()].map((f) => `    ${JSON.stringify(cam(frameP(f)))},`).join('\n');

const py = `# -*- coding: utf-8 -*-
# CLEANUNIT_1 — cámaras del recorrido de cleanunit.bymeliadesign.com
# Archivo generado por tools/keyshot-kit.mjs a partir de src/views.js: no lo edites a mano salvo las opciones de abajo.
#
# Cómo usarlo (KeyShot 11):
#   1. Abrí "render LAST.bip". Dejá el display en negro (sin la textura de la interfaz): la web le pone el video encima.
#   2. Window > Scripting Console > Browse... elegí este archivo.
#   3. Cambiá MODE acá abajo, guardá, y tocá Run. (O sin abrir la ventana: ver keyshot/LEEME.md.)
#
#   MODE = "cameras"  crea cámaras guardadas (cu_hero, cu_side, ...) para mirar cada vista.
#   MODE = "test"     renderiza las ${ORDER.length} vistas rápido en <OUT>/test.
#   MODE = "keys"     renderiza las ${ORDER.length} vistas en <OUT>/keys con la luz y calidad finales.
#   MODE = "macros"   renderiza las ${Object.keys(MACROS).length} fotos de detalle en <OUT>/macros.
#   MODE = "frames"   renderiza los ${FRAMES} cuadros del recorrido (f000.png ... f${String(FRAMES - 1).padStart(3, '0')}.png).
#                     Si se corta, volvé a correrlo: sigue desde donde quedó.
#   MODE = "colors"   pinta el cuerpo de cada color y renderiza las fotos de las tarjetas (<OUT>/colors/c-<color>.png).
#                     No guarda nada: al terminar el cuerpo vuelve a aluminio.
#   MODE = "color"    una sola foto de tarjeta, con el color de COLOR.

MODE = "test"
COLOR = "carbon-black"      # para MODE = "color": ${COLORS.map((c) => c.slug).join(', ')}
SAMPLES = 0                 # 0 = usa la calidad de la escena; por ejemplo 128 para cuadros finales
TEST_SAMPLES = 24           # calidad de las pruebas
WIDTH = 1920                # píxeles; el alto sale de la proporción ${ASPECT.toFixed(4)} (16:9)
TEST_WIDTH = 960            # ancho de las pruebas
ASPECT = ${ASPECT}
FOV_AXIS = "h"              # KeyShot toma el ángulo como horizontal (probado); el JSON guarda el vertical

import lux, os, math


# Opciones desde la consola (CU_MODE = "frames" antes del exec) o desde variables de entorno
# (set CU_MODE=frames y después keyshot.exe "render LAST.bip" -script cleanunit_frames.py).
def opt(name, value, cast=str):
    if name in globals():
        return globals()[name]
    if name in os.environ:
        return cast(os.environ[name])
    return value

OUT = os.path.join(os.path.expanduser("~"), "Desktop", "cleanunit_frames")

# [posición x, y, z, punto al que mira x, y, z, ángulo vertical en grados] en milímetros, eje Y para arriba.
VIEWS = {
${views}
}

FRAMES = [
${frames}
]

# Planos macro (sección de detalles)
CARD = ${card}

MACROS = {
${macros}
}


CAM = "CU web"   # cámara propia: tus cámaras (Cámara 1) no se tocan
START = lux.getCamera()


def use_cam():
    if CAM in lux.getCameras():
        lux.setCamera(CAM)
    else:
        lux.newCamera(CAM)


def apply(c):
    use_cam()
    p, t = c[:3], c[3:6]
    d = [t[i] - p[i] for i in range(3)]
    n = math.sqrt(sum(x * x for x in d))
    d = [x / n for x in d]
    lux.setCameraPosition(tuple(p))
    lux.setCameraDirection(tuple(d))
    lux.setCameraUp((0.0, 1.0, 0.0))
    fov = c[6]
    if FOV_AXIS == "h":
        fov = math.degrees(2 * math.atan(math.tan(math.radians(fov) / 2) * ASPECT))
    lux.setCameraFieldOfView(fov)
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


def render(path, samples, width=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    w = width or WIDTH
    lux.renderImage(path, w, int(round(w / ASPECT)), options(samples))


STUDIO = ${JSON.stringify(path.join(OUT, 'cu-studio.hdr'))}
STUDIO = opt("CU_STUDIO", STUDIO)   # luz de estudio tipo TE (tools/studio-hdr.mjs); None = deja la luz de la escena
DENOISE = opt("CU_DENOISE", False, lambda v: v not in ("0", "false", "False", ""))


def studio():
    """Motor GPU + luz de estudio oscura + sombra de contacto. No guarda nada en el .bip."""
    try:
        lux.setRenderEngine(lux.RENDER_ENGINE_PRODUCT_GPU)
    except Exception as e:
        print("Aviso: sin GPU (%s)" % e)
    if not STUDIO or not os.path.exists(STUDIO):
        print("Aviso: no encuentro la luz de estudio %r; uso la de la escena" % STUDIO)
        return
    env = lux.getActiveEnvironment()
    env.setLightingEnvironment(STUDIO)
    env.setBrightness(1.0)
    env.setRotation(0.0)
    env.setBackgroundColor((0.0, 0.0, 0.0))
    env.setGroundShadows(SHADOWS)
    env.setOcclusionGroundShadows(SHADOWS)
    env.setGroundReflections(False)
    try:
        lux.getActiveImageStyle().setDenoise(DENOISE)
    except Exception as e:
        print("Aviso: denoise (%s)" % e)


MODE = opt("CU_MODE", MODE)
OUT = opt("CU_OUT", OUT)                # otra carpeta (por ejemplo para el animatic)
WIDTH = opt("CU_WIDTH", WIDTH, int)
FOV_AXIS = opt("CU_FOV_AXIS", FOV_AXIS)
COLOR = opt("CU_COLOR", COLOR)

# Colores del cuerpo (src/views.js). El aluminio es el metal medido de la escena; el resto, metal de color.
BODY = "Aluminum Rough #3"
BODY_COLORS = ${JSON.stringify(Object.fromEntries(COLORS.map((c) => [c.slug, c.slug === 'white' ? null : c.hex]))).replace(/null/g, 'None')}


def body_color(hexcode):
    """Pinta el cuerpo. KeyShot pide el color con 4 canales, y el cambio se ve recién al volver a aplicar el material."""
    global BODY_PARTS
    if "BODY_PARTS" not in globals():
        BODY_PARTS = [n.getID() for n in lux.getSceneTree().find(mat=BODY)]
    metal = [n for n in lux.getMaterialGraph(BODY).getNodes() if n.getType()["name"] == "lux_metal"][0]
    if hexcode:
        metal.getParameter("metal_type").setValue(0)   # color
        metal.getParameter("color").setValue(tuple(int(hexcode[i:i + 2], 16) / 255.0 for i in (1, 3, 5)) + (1.0,))
    else:
        metal.getParameter("metal_type").setValue(1)   # medido (aluminio)
    for n in lux.getSceneTree().find(mat=BODY):
        if n.getID() in BODY_PARTS:
            n.setMaterial(BODY)
SAMPLES = opt("CU_SAMPLES", SAMPLES, int)
SHADOWS = opt("CU_SHADOWS", True, lambda v: v not in ("0", "false", "False", ""))   # sombra en el piso (las fotos de color van sin)
ONLY = [v for v in opt("CU_ONLY", "").split(",") if v]   # MODE = "keys": solo estos planos (ej. "hero")

if MODE in ("test", "frames", "color", "colors", "keys", "macros", "eject"):
    studio()

if MODE == "cameras":
    for name, c in VIEWS.items():
        cam = "cu_" + name
        lux.newCamera(cam)
        apply(c)
        check(c, cam)
    print("Listo: cámaras cu_*. Mirá cada una en el visor.")

elif MODE == "test":
    for name, c in VIEWS.items():
        apply(c)
        check(c, name)
        render(os.path.join(OUT, "test", name + ".png"), TEST_SAMPLES, TEST_WIDTH)
        print("prueba", name)
    print("Listo: " + os.path.join(OUT, "test"))

elif MODE == "keys":
    # Un cuadro por plano, en el ancho final: para revisar encuadre y luz antes del render largo.
    for name, c in VIEWS.items():
        if ONLY and name not in ONLY:
            continue
        apply(c)
        render(os.path.join(OUT, "keys", name + ".png"), SAMPLES)
        print("plano", name)

elif MODE == "eject":
    # Las cápsulas son placas verticales en la espalda: expulsar = subir. Por cada cápsula (CU_EJECT_CAPS),
    # EJECT_N cuadros de 0 a EJECT_MM milímetros, con freno al final, desde la vista "back".
    # La pieza se mueve solo en esta sesión y vuelve a su lugar; el .bip no se guarda.
    import luxmath
    EJECT_N = opt("CU_EJECT_N", 12, int)
    EJECT_MM = opt("CU_EJECT_MM", 70.0, float)
    EJECT_CAPS = [int(v) for v in opt("CU_EJECT_CAPS", "1,2,3").split(",")]   # 1 = gel 1 (la de menor x)
    def mat_of(n):
        try:
            return n.getMaterial()
        except Exception:
            return ""
    # El modelo visible usa "Glass Basic Black #2" en las cápsulas; las copias ocultas usan #1.
    groups = [n for n in lux.getSceneTree().find(name="Cartuchos") if mat_of(n) == "Glass Basic Black #2"] or [n for n in lux.getSceneTree().find(name="Cartuchos")]
    caps = list(groups[0].getChildren())
    def cx(n):
        c = n.getCenter()
        try:
            return c[0]
        except Exception:
            return c.x
    caps.sort(key=cx)
    print("capsulas x:", [round(cx(c), 1) for c in caps])
    def vec(c):
        try:
            return (c[0], c[1], c[2])
        except Exception:
            return (c.x, c.y, c.z)
    def shift(cap, v):
        cap.applyTransform(luxmath.Matrix().makeIdentity().translate(luxmath.Vector(tuple(v))))
    # La pieza tiene sus propios ejes (los del CAD): se mide qué eje local la lleva hacia arriba en la escena.
    def up_axis(cap):
        best = None
        for k in range(3):
            v = [0.0, 0.0, 0.0]
            v[k] = 10.0
            c0 = vec(cap.getCenter())
            shift(cap, v)
            c1 = vec(cap.getCenter())
            shift(cap, [-x for x in v])
            d = [(c1[i] - c0[i]) / 10.0 for i in range(3)]
            print("eje local", k, "mueve", [round(x, 2) for x in d])
            if best is None or abs(d[1]) > abs(best[1]):
                best = (k, d[1])
        return best
    def move(cap, mm):
        k, s = up_axis.cache.setdefault(id(cap), up_axis(cap))
        v = [0.0, 0.0, 0.0]
        v[k] = mm / s
        shift(cap, v)
    up_axis.cache = {}
    apply(VIEWS["back"])
    for k in EJECT_CAPS:
        cap = caps[k - 1]
        at = 0.0
        for i in range(EJECT_N):
            t = i / float(EJECT_N - 1)
            want = EJECT_MM * (1 - (1 - t) ** 3)    # sale rápido y frena
            move(cap, want - at)
            at = want
            render(os.path.join(OUT, "eject", "c%d-e%02d.png" % (k, i)), SAMPLES)
            print("eject", k, i, round(at, 1))
        move(cap, -at)

elif MODE == "macros":
    for name, c in MACROS.items():
        if ONLY and name not in ONLY:
            continue
        apply(c)
        render(os.path.join(OUT, "macros", name + ".png"), SAMPLES)
        print("macro", name)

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

elif MODE in ("color", "colors"):
    for slug in (BODY_COLORS if MODE == "colors" else [COLOR]):
        body_color(BODY_COLORS[slug])
        apply(CARD)
        render(os.path.join(OUT, "colors", "c-%s.png" % slug), SAMPLES)
        print("color", slug)
    body_color(None)

else:
    print("MODE tiene que ser cameras, test, keys, macros, frames, colors o color")

if START and START != CAM and MODE != "cameras":
    lux.setCamera(START)
`;
fs.writeFileSync(path.join(OUT, 'cleanunit_frames.py'), py);

console.log(`keyshot/cleanunit_frames.py: ${ORDER.length} vistas, ${FRAMES} cuadros, ${Object.keys(MACROS).length} macros`);
