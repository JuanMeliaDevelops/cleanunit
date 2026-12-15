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
    env.setBrightness(opt("CU_ENV_BRIGHT", 1.0, float))   # otra luz para una foto puntual (por ejemplo, que se lea lo impreso)
    env.setRotation(opt("CU_ENV_ROT", 0.0, float))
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
import json
VIEWS.update(json.loads(opt("CU_CAMS", "{}")))   # cámaras de prueba {nombre: [px,py,pz,tx,ty,tz,fov]} (MODE = "keys" con CU_ONLY)

if MODE in ("test", "frames", "color", "colors", "keys", "macros", "eject", "press"):
    studio()


# Llave de encendido nueva (atrás). La pieza "Power button" del modelo es un solo bloque naranja: al correrla se
# veía el agujero del corte. Se esconde y se cargan las tres piezas de keyshot/power-switch (node keyshot/power-switch.mjs):
# perilla y tira naranjas (se mueven juntas) y una base negra mate en el fondo del corte, que queda a la vista apagada.
# CU_SWITCH=0 usa la pieza original. Solo en esta sesión: el .bip no se guarda.
SWITCH_DIR = opt("CU_SWITCH_DIR", "") or (os.path.join(os.path.dirname(os.path.abspath(KIT)), "power-switch") if "KIT" in globals() else "") or (os.path.join(os.path.dirname(os.path.abspath(__file__)), "power-switch") if "__file__" in globals() else "")
SWITCH = {}
SWITCH_LOG = []
def new_switch():
    if not SWITCH_DIR or not os.path.exists(os.path.join(SWITCH_DIR, "power-knob.obj")):
        print("Aviso: no encuentro keyshot/power-switch; queda la llave original")
        return
    root = lux.getSceneTree()
    # Ya cargada en esta sesión (otra tanda del mismo KeyShot): se usan esas piezas.
    have = {}
    for name in ("power-knob", "power-strip", "power-base"):
        ns = [n for n in root.find(name=name) if n.getName() == name]
        if ns:
            have[name] = ns[0]
    if len(have) == 3:
        SWITCH.update(have)
        lux.setRenderEngine(lux.RENDER_ENGINE_PRODUCT_GPU)
        SWITCH_LOG.append("ya cargada")
        return
    old = [n for n in root.find(name="Power button") if not n.isHidden()]
    red = old[-1].getMaterial()
    for n in old:
        n.hide()
    io = lux.getImportOptions()
    for k, v in (("center_geometry", False), ("snap_to_ground", False), ("adjust_camera_look_at", False), ("adjust_environment", False), ("camera_import", False), ("update_mode", False), ("new_import", False)):
        io[k] = v
    for name, mat in (("power-knob", red), ("power-strip", red), ("power-base", "Hard Textured Plastic Black #1")):
        node = lux.importFile(os.path.join(SWITCH_DIR, name + ".obj"), showOpts=False, opts=io)["added"][0]
        for n in [node] + list(node.find(name="")):
            try:
                n.setMaterial(mat)
            except Exception:
                pass
        SWITCH[name] = node
    # Importar puede dejar el motor en CPU: se vuelve a GPU (todo render en GPU).
    before = lux.getRenderEngine()
    lux.setRenderEngine(lux.RENDER_ENGINE_PRODUCT_GPU)
    print("llave nueva: motor %s -> %s" % (before, lux.getRenderEngine()))
    SWITCH_LOG.append("motor %s -> %s" % (before, lux.getRenderEngine()))
if MODE in ("frames", "keys", "press", "test", "eject", "macros", "color", "colors") and opt("CU_SWITCH", "1") != "0":
    new_switch()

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
    EJECT_CAPS = [int(v) for v in opt("CU_EJECT_CAPS", "1,2,3").split(",")]   # 1 = gel 1: la de la izquierda vista desde atrás (la de mayor x)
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
    # Rueda de expulsión ("Boton eyect", al costado). Alrededor tiene I, II y III, cada uno con una D; la paleta tiene otra D.
    # Se gira la rueda hasta que su D quede en el número de la cápsula y se aprieta: sale esa cápsula.
    # En reposo la paleta apunta a I. Por cada vista de CU_EJECT_VIEWS y cada cápsula se renderiza una secuencia
    # <vista>-c<k>-NN.png: giro hasta el número, apretado y (solo en "back") la cápsula subiendo.
    # Las transformaciones de applyTransform son en ejes de la escena y alrededor del origen.
    KNOB_STEP = opt("CU_KNOB_STEP", 3, int)     # cuadros por cada cuarto de vuelta
    KNOB_PUSH = opt("CU_KNOB_PUSH", 2, int)     # cuadros del apretado
    TURN_ONLY = opt("CU_EJECT_TURN_ONLY", 0, int) # 1 = solo el giro (con CU_KNOB_STEP=1 y 4K: fotos de la rueda quieta en II y III)
    KNOB_MM = opt("CU_KNOB_MM", 3.0, float)
    SKIP_TURN = opt("CU_EJECT_SKIP_TURN", 0, int) # 1 = no vuelve a renderizar los cuadros del giro (ya están)
    EJECT_VIEWS = [v for v in opt("CU_EJECT_VIEWS", "side,back").split(",") if v]
    knobs = [n for n in lux.getSceneTree().find(name="Boton eyect") if not n.isHidden()] or list(lux.getSceneTree().find(name="Boton eyect"))
    knob = knobs[0]
    wheel = [c for c in knob.getChildren() if c.getName() == "Cuerpo2"][0]   # la rueda moleteada: su centro está sobre el eje
    PIVOT = vec(wheel.getCenter())
    # Al apretar se hunde solo el plástico blanco (la paleta y la tapa de adentro); el aro de aluminio queda fijo.
    def is_white(n):
        try:
            return "white" in (n.getMaterial() or "").lower()
        except Exception:
            return False
    whites = [c for c in knob.getChildren() if c is not wheel and c.getName() != "Cuerpo2"]
    whites += [c for c in wheel.getChildren() if is_white(c)]
    print("piezas blancas:", [(w.getName(), w.getMaterial() if hasattr(w, "getMaterial") else "") for w in whites])
    def tr(n, v):
        n.applyTransform(luxmath.Matrix().makeIdentity().translate(luxmath.Vector(tuple(v))))
    def effect(n=None, ref=None):
        # Cuánto se mueve el centro de ref en la escena por cada milímetro en cada eje propio de la pieza n.
        n = n or knob
        ref = ref or (wheel if n is knob else n)
        cols = []
        for kk in range(3):
            v = [0.0, 0.0, 0.0]
            v[kk] = 1.0
            c0 = vec(ref.getCenter())
            tr(n, v)
            c1 = vec(ref.getCenter())
            tr(n, [-x for x in v])
            cols.append([c1[ii] - c0[ii] for ii in range(3)])
        return cols
    def solve(cols, d):
        # Resuelve cols · v = d (3×3, regla de Cramer).
        A = [[cols[c][r] for c in range(3)] for r in range(3)]
        def det(M):
            return (M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]))
        D = det(A)
        out = []
        for c in range(3):
            M = [row[:] for row in A]
            for r in range(3):
                M[r][c] = d[r]
            out.append(det(M) / D)
        return out
    def place(target, n=None):
        # Lleva el centro de la rueda (o de la pieza n) al punto target (en la escena), sin girarla.
        ref = n or wheel
        for _ in range(3):
            c = vec(ref.getCenter())
            d = [target[ii] - c[ii] for ii in range(3)]
            if max(abs(x) for x in d) < 0.005:
                return
            tr(n or knob, solve(effect(n, n), d))
    TURN_SIGN = opt("CU_TURN_SIGN", 1.0, float)
    def rot(ax, deg):
        return luxmath.Matrix().makeIdentity().rotateAroundAxis(luxmath.Vector(tuple(ax)), deg)
    def xsize(n):
        b = n.getBoundingBox()
        return b[1].val()[0] - b[0].val()[0]
    axes = {}
    def local_axis(w):
        # Eje propio de la pieza que coincide con el de la rueda (x de la escena): al girar 90° sobre él,
        # el ancho en x no cambia.
        if id(w) not in axes:
            c, x0, best = vec(w.getCenter()), xsize(w), 0
            for k in range(3):
                ax = [0.0, 0.0, 0.0]
                ax[k] = 1.0
                w.applyTransform(rot(ax, 90))
                x = xsize(w)
                w.applyTransform(rot(ax, -90))
                place(c, w)
                if abs(x - x0) < 0.05:
                    best = k
                    break
            axes[id(w)] = best
            print("eje de", w.getName(), best)
        return axes[id(w)]
    def turn(deg):
        # Giro alrededor del eje de la rueda. Gira solo el plástico blanco (paleta y tapa); el aro de aluminio
        # queda quieto. Cada pieza gira sobre su centro, que está sobre el eje, y se la devuelve a su lugar.
        # Negativo = de I hacia II y III (horario visto desde afuera); CU_TURN_SIGN da vuelta el sentido.
        for w in whites:
            c = vec(w.getCenter())
            ax = [0.0, 0.0, 0.0]
            ax[local_axis(w)] = 1.0
            w.applyTransform(rot(ax, deg * TURN_SIGN))
            place(c, w)
    push_dir = -1.0 if PIVOT[0] > 152.7 else 1.0
    print("rueda: centro", [round(x, 1) for x in PIVOT])
    for view in EJECT_VIEWS:
        apply(VIEWS[view])
        for k in EJECT_CAPS:
            # Visto desde atrás +x va a la izquierda: gel 1 = izquierda, 2 = medio, 3 = derecha (como se ve en la web).
            cap = caps[len(caps) - k]
            i = 0
            def shot(turning=False):
                if turning and SKIP_TURN:
                    return
                render(os.path.join(OUT, "eject", "%s-c%d-%02d.png" % (view, k, i)), SAMPLES)
            target = -90.0 * (k - 1)
            n_turn = KNOB_STEP * (k - 1)
            turned = 0.0
            for j in range(1, n_turn + 1):
                t = j / float(n_turn)
                want = target * (t * t * (3 - 2 * t))
                turn(want - turned)
                turned = want
                i += 1
                shot(True)
            if TURN_ONLY:
                turn(-turned)
                place(PIVOT)
                continue
            rest = [vec(w.getCenter()) for w in whites]
            for j in range(1, KNOB_PUSH + 1):
                want = KNOB_MM * j / float(KNOB_PUSH)
                for w, c in zip(whites, rest):
                    place([c[0] + push_dir * want, c[1], c[2]], w)
                i += 1
                shot()
            at = 0.0
            if view == "back":
                for j in range(1, EJECT_N):
                    t = j / float(EJECT_N - 1)
                    want = EJECT_MM * (1 - (1 - t) ** 3)    # sale rápido y frena
                    move(cap, want - at)
                    at = want
                    i += 1
                    shot()
            print("eject", view, k, "cuadros", i, "giro", turned, "subió", round(at, 1))
            move(cap, -at)
            for w, c in zip(whites, rest):
                place(c, w)
            turn(-turned)
            place(PIVOT)

elif MODE == "press":
    # Vista de arriba (display) en 4K con cada tecla apretada y el knob de DOSE girado: la web recorta
    # esos pedazos y los pone sobre la foto quieta cuando apretás. Las piezas se mueven solo en esta sesión.
    # Salida: press/key-1.png, key-2, key-3, push, mode; press/knob-00.png ... (la perilla, solo la pieza que sobresale,
    # girada de 0 a CU_KNOB_RANGE grados cada CU_KNOB_DEG, en sentido horario visto desde arriba; el moleteado se repite,
    # así que con un tramo que sea múltiplo del paso de los dientes alcanza para cualquier dosis).
    import luxmath
    PRESS_MM = opt("CU_PRESS_MM", 1.5, float)
    KNOB_STEP = opt("CU_KNOB_DEG", 1.5, float)
    KNOB_RANGE = opt("CU_KNOB_RANGE", 30.0, float)
    def vec(c):
        try:
            return (c[0], c[1], c[2])
        except Exception:
            return (c.x, c.y, c.z)
    def tr(n, v):
        n.applyTransform(luxmath.Matrix().makeIdentity().translate(luxmath.Vector(tuple(v))))
    def effect(n):
        cols = []
        for kk in range(3):
            v = [0.0, 0.0, 0.0]
            v[kk] = 1.0
            c0 = vec(n.getCenter())
            tr(n, v)
            c1 = vec(n.getCenter())
            tr(n, [-x for x in v])
            cols.append([c1[ii] - c0[ii] for ii in range(3)])
        return cols
    def solve(cols, d):
        A = [[cols[c][r] for c in range(3)] for r in range(3)]
        def det(M):
            return (M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]))
        D = det(A)
        out = []
        for c in range(3):
            M = [row[:] for row in A]
            for r in range(3):
                M[r][c] = d[r]
            out.append(det(M) / D)
        return out
    def move_world(n, d):
        tr(n, solve(effect(n), d))
    def place(n, target):
        for _ in range(3):
            c = vec(n.getCenter())
            d = [target[i] - c[i] for i in range(3)]
            if max(abs(x) for x in d) < 0.005:
                return
            move_world(n, d)
    def rot(ax, deg):
        return luxmath.Matrix().makeIdentity().rotateAroundAxis(luxmath.Vector(tuple(ax)), deg)
    def spin_axis(n):
        # Eje propio de la pieza que apunta al vertical de la escena: el que, al mover la pieza sobre él, más la sube.
        # Devuelve (eje, signo): girar +grados*signo sobre ese eje es antihorario visto desde arriba.
        cols = effect(n)
        k = max(range(3), key=lambda i: abs(cols[i][1]))
        print("eje del knob", n.getName(), k, [round(x, 3) for x in cols[k]])
        return k, (1.0 if cols[k][1] > 0 else -1.0)
    cu = [n for n in lux.getSceneTree().find(name="CU-01") if not n.isHidden()][0]
    kids = {c.getName(): c for c in cu.getChildren()}
    buttons = {c.getName(): c for c in kids["Buttons (1)"].getChildren()}
    keys = {"key-1": buttons["Cuerpo1"], "key-2": buttons["Cuerpo2"], "key-3": buttons["Cuerpo3"], "push": buttons["Cuerpo4"], "mode": buttons["Cuerpo5"]}
    knob = [kids["Cuerpo1"], kids["Cuerpo9"]]   # aro de aluminio con la ranura + centro blanco
    apply(VIEWS["display"])
    dest = os.path.join(OUT, "press")
    for name, k in keys.items():
        if ONLY and name not in ONLY:
            continue
        c = vec(k.getCenter())
        place(k, (c[0], c[1] - PRESS_MM, c[2]))
        render(os.path.join(dest, name + ".png"), SAMPLES)
        place(k, c)
        print("tecla", name)
    if not ONLY or "knob" in ONLY:
        rest = [vec(n.getCenter()) for n in knob]
        axes = [spin_axis(n) for n in knob]
        steps = int(round(KNOB_RANGE / KNOB_STEP))
        def spin(deg):
            # Horario visto desde arriba = antihorario negativo.
            for n, (k, sg), c in zip(knob, axes, rest):
                ax = [0.0, 0.0, 0.0]
                ax[k] = 1.0
                n.applyTransform(rot(ax, -deg * sg))
                place(n, c)
        for i in range(steps):
            if i:
                spin(KNOB_STEP)
            render(os.path.join(dest, "knob-%02d.png" % i), SAMPLES)
            print("knob", i * KNOB_STEP)
        spin(-(steps - 1) * KNOB_STEP)
    if ONLY and "power" in ONLY:
        # Easter egg de 03 (rear): la llave de encendido se desliza. Vista rear, la llave corrida de 0 a CU_POWER_MM
        # sobre el eje del mundo CU_POWER_AXIS (0 x, 1 y, 2 z) en CU_POWER_N cuadros: power/power-00.png ...
        ax = opt("CU_POWER_AXIS", 0, int)
        mm = opt("CU_POWER_MM", 4.0, float)
        nn = opt("CU_POWER_N", 2, int)
        apply(VIEWS["rear"])
        # Con la llave nueva se mueven perilla y tira (la base queda); con la original, la pieza entera.
        # La tira corre CU_POWER_STRIP_EXTRA mm más que la perilla. En 0 corre lo mismo: apagada, la perilla queda parada
        # entera sobre la tira, con un filo naranja de 0.35 mm a su derecha (con 0.6 la tira terminaba debajo y
        # la perilla parecía flotar sobre el negro).
        movers = [SWITCH["power-knob"], SWITCH["power-strip"]] if SWITCH else [kids["Power button"]]
        extra = [0.0, opt("CU_POWER_STRIP_EXTRA", 0.0, float)] if SWITCH else [0.0]
        starts = [vec(n.getCenter()) for n in movers]
        for i in range(nn):
            for n, c, e in zip(movers, starts, extra):
                t = list(c)
                t[ax] += (mm + (e if mm > 0 else -e)) * i / max(nn - 1, 1)
                place(n, tuple(t))
            render(os.path.join(dest, "power-%02d.png" % i), SAMPLES)
            print("power", i)
        for n, c in zip(movers, starts):
            place(n, c)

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
