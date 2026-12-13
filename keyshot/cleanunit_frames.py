# -*- coding: utf-8 -*-
# CLEANUNIT_1 — cámaras del recorrido de cleanunit.bymeliadesign.com
# Archivo generado por tools/keyshot-kit.mjs a partir de src/views.js: no lo edites a mano salvo las opciones de abajo.
#
# Cómo usarlo (KeyShot 11):
#   1. Abrí "render LAST.bip". Dejá el display en negro (sin la textura de la interfaz): la web le pone el video encima.
#   2. Window > Scripting Console > Browse... elegí este archivo.
#   3. Cambiá MODE acá abajo, guardá, y tocá Run. (O sin abrir la ventana: ver keyshot/LEEME.md.)
#
#   MODE = "cameras"  crea cámaras guardadas (cu_hero, cu_side, ...) para mirar cada vista.
#   MODE = "test"     renderiza las 7 vistas rápido en <OUT>/test.
#   MODE = "keys"     renderiza las 7 vistas en <OUT>/keys con la luz y calidad finales.
#   MODE = "macros"   renderiza las 7 fotos de detalle en <OUT>/macros.
#   MODE = "frames"   renderiza los 145 cuadros del recorrido (f000.png ... f144.png).
#                     Si se corta, volvé a correrlo: sigue desde donde quedó.
#   MODE = "colors"   pinta el cuerpo de cada color y renderiza las fotos de las tarjetas (<OUT>/colors/c-<color>.png).
#                     No guarda nada: al terminar el cuerpo vuelve a aluminio.
#   MODE = "color"    una sola foto de tarjeta, con el color de COLOR.

MODE = "test"
COLOR = "carbon-black"      # para MODE = "color": white, carbon-black, midnight-blue, silver-purple
SAMPLES = 0                 # 0 = usa la calidad de la escena; por ejemplo 128 para cuadros finales
TEST_SAMPLES = 24           # calidad de las pruebas
WIDTH = 1920                # píxeles; el alto sale de la proporción 1.7778 (16:9)
TEST_WIDTH = 960            # ancho de las pruebas
ASPECT = 1.7777777777777777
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
    "hero": [-57.515,215.861,521.346,220.7,122,-1.9,34],
    "side": [709.21,170.807,-0.815,152.7,122,38.1,30],
    "back": [-100.378,345.957,-327.641,102.7,130,24.1,30],
    "under": [259.257,64.681,277.43,152.7,130,38.1,34],
    "panel": [292.818,397.12,266.522,214.7,185,26.1,28],
    "display": [122.7,515.099,126.967,122.7,205,14.1,30],
    "colors": [-308.19,339.826,806.386,152.7,110,8.1,24],
    "touch": [500.236,192.684,500.903,186.7,122,18.1,32],
}

FRAMES = [
    [-57.515,215.861,521.346,220.7,122,-1.9,34],
    [-52.125,215.62,524.37,220.356,122,-1.697,33.98],
    [-36.413,214.925,532.741,219.362,122,-1.113,33.921],
    [-10.917,213.819,544.987,217.778,122,-0.181,33.828],
    [23.886,212.346,559.196,215.663,122,1.063,33.704],
    [67.411,210.552,573.18,213.076,122,2.585,33.552],
    [118.815,208.48,584.636,210.075,122,4.35,33.375],
    [176.894,206.176,591.323,206.72,122,6.323,33.178],
    [240.038,203.683,591.243,203.07,122,8.47,32.963],
    [306.26,201.045,582.822,199.184,122,10.756,32.734],
    [373.29,198.305,565.056,195.121,122,13.146,32.495],
    [438.728,195.504,537.619,190.94,122,15.606,32.249],
    [500.236,192.684,500.903,186.7,122,18.1,32],
    [555.736,189.884,455.99,182.46,122,20.594,31.751],
    [603.596,187.143,404.551,178.279,122,23.054,31.505],
    [642.765,184.499,348.693,174.216,122,25.444,31.266],
    [672.855,181.987,290.774,170.33,122,27.73,31.037],
    [694.137,179.643,233.208,166.68,122,29.877,30.822],
    [707.487,177.502,178.294,163.325,122,31.85,30.625],
    [714.26,175.598,128.093,160.324,122,33.615,30.448],
    [716.132,173.965,84.354,157.737,122,35.137,30.296],
    [714.922,172.635,48.509,155.622,122,36.381,30.172],
    [712.406,171.643,21.721,154.038,122,37.313,30.079],
    [710.126,171.022,4.974,153.044,122,37.897,30.02],
    [709.21,170.807,-0.815,152.7,122,38.1,30],
    [707.926,171.936,-6.541,152.447,122.041,38.029,30],
    [703.888,175.182,-22.964,151.716,122.157,37.825,30],
    [696.442,180.318,-48.809,150.552,122.344,37.498,30],
    [684.609,187.099,-82.588,148.996,122.593,37.063,30],
    [667.3,195.277,-122.576,147.094,122.897,36.53,30],
    [643.515,204.595,-166.813,144.887,123.25,35.913,30],
    [612.531,214.799,-213.141,142.421,123.645,35.222,30],
    [574.045,225.641,-259.292,139.737,124.074,34.47,30],
    [528.268,236.884,-303.014,136.88,124.531,33.67,30],
    [475.962,248.301,-342.23,133.892,125.009,32.834,30],
    [418.4,259.686,-375.2,130.818,125.501,31.973,30],
    [357.271,270.848,-400.66,127.7,126,31.1,30],
    [294.521,281.62,-417.921,124.582,126.499,30.227,30],
    [232.183,291.856,-426.914,121.508,126.991,29.366,30],
    [172.194,301.433,-428.161,118.52,127.469,28.53,30],
    [116.245,310.248,-422.695,115.663,127.926,27.73,30],
    [65.668,318.219,-411.941,112.979,128.355,26.978,30],
    [21.386,325.28,-397.566,110.513,128.75,26.288,30],
    [-16.079,331.38,-381.336,108.306,129.103,25.67,30],
    [-46.544,336.475,-364.991,106.404,129.407,25.137,30],
    [-70.069,340.527,-350.144,104.848,129.656,24.702,30],
    [-86.824,343.495,-338.217,103.684,129.843,24.375,30],
    [-96.943,345.327,-330.405,102.953,129.959,24.171,30],
    [-100.378,345.957,-327.641,102.7,130,24.1,30],
    [-105.483,343.999,-324.361,102.953,130,24.171,30.02],
    [-119.897,338.369,-314.399,103.684,130,24.375,30.079],
    [-141.83,329.455,-297.049,104.848,130,24.702,30.172],
    [-168.898,317.672,-271.238,106.404,130,25.137,30.296],
    [-198.141,303.46,-235.972,108.306,130,25.67,30.448],
    [-226.122,287.273,-190.763,110.513,130,26.287,30.625],
    [-249.165,269.58,-135.991,112.979,130,26.978,30.822],
    [-263.717,250.85,-73.137,115.663,130,27.73,31.037],
    [-266.814,231.547,-4.812,118.52,130,28.53,31.266],
    [-256.528,212.115,65.443,121.508,130,29.366,31.505],
    [-232.304,192.969,133.576,124.582,130,30.227,31.751],
    [-195.093,174.482,195.571,127.7,130,31.1,32],
    [-147.224,156.977,248.032,130.818,130,31.973,32.249],
    [-92.044,140.718,288.645,133.892,130,32.834,32.495],
    [-33.4,125.904,316.452,136.88,130,33.67,32.734],
    [24.916,112.673,331.863,139.737,130,34.47,32.963],
    [79.645,101.1,336.457,142.421,130,35.222,33.178],
    [128.364,91.207,332.619,144.887,130,35.913,33.375],
    [169.602,82.97,323.13,147.094,130,36.53,33.552],
    [202.755,76.337,310.793,148.996,130,37.063,33.704],
    [227.878,71.239,298.157,150.552,130,37.498,33.828],
    [245.391,67.614,287.356,151.716,130,37.825,33.921],
    [255.772,65.425,280.051,152.447,130,38.029,33.98],
    [259.257,64.681,277.43,152.7,130,38.1,34],
    [259.689,66.139,277.978,153.014,130.279,38.039,33.97],
    [260.921,70.368,279.532,153.92,131.082,37.864,33.882],
    [262.838,77.183,281.927,155.364,132.363,37.584,33.742],
    [265.305,86.417,284.965,157.293,134.074,37.211,33.556],
    [268.179,97.915,288.422,159.652,136.167,36.755,33.327],
    [271.313,111.514,292.061,162.387,138.594,36.225,33.063],
    [274.563,127.031,295.638,165.446,141.307,35.633,32.766],
    [277.796,144.259,298.914,168.774,144.259,34.989,32.444],
    [280.89,162.959,301.664,172.317,147.402,34.303,32.102],
    [283.745,182.857,303.693,176.022,150.689,33.586,31.743],
    [286.285,203.644,304.841,179.834,154.07,32.848,31.374],
    [288.455,224.985,304.996,183.7,157.5,32.1,31],
    [290.227,246.521,304.103,187.566,160.93,31.352,30.626],
    [291.598,267.882,302.17,191.378,164.311,30.614,30.257],
    [292.585,288.692,299.267,195.083,167.598,29.897,29.898],
    [293.225,308.584,295.53,198.626,170.741,29.211,29.556],
    [293.568,327.207,291.153,201.954,173.693,28.567,29.234],
    [293.674,344.23,286.383,205.012,176.406,27.975,28.938],
    [293.609,359.349,281.507,207.748,178.833,27.445,28.673],
    [293.437,372.283,276.839,210.107,180.926,26.989,28.444],
    [293.221,382.772,272.705,212.036,182.637,26.616,28.258],
    [293.017,390.572,269.421,213.48,183.918,26.336,28.118],
    [292.871,395.438,267.279,214.386,184.721,26.161,28.03],
    [292.818,397.12,266.522,214.7,185,26.1,28],
    [291.796,397.891,266.049,214.234,185.101,26.039,28.01],
    [288.854,400.106,264.669,212.89,185.394,25.864,28.039],
    [284.18,403.613,262.42,210.747,185.859,25.584,28.086],
    [277.974,408.244,259.324,207.885,186.481,25.211,28.148],
    [270.44,413.829,255.395,204.385,187.242,24.755,28.224],
    [261.789,420.194,250.645,200.325,188.125,24.225,28.313],
    [252.234,427.163,245.094,195.786,189.112,23.633,28.411],
    [241.99,434.565,238.774,190.848,190.185,22.989,28.519],
    [231.271,442.233,231.731,185.591,191.328,22.303,28.633],
    [220.286,450.01,224.034,180.094,192.523,21.586,28.752],
    [209.236,457.75,215.77,174.437,193.753,20.848,28.875],
    [198.31,465.32,207.05,168.7,195,20.1,29],
    [187.682,472.602,198.005,162.963,196.247,19.352,29.125],
    [177.51,479.494,188.785,157.306,197.477,18.614,29.248],
    [167.932,485.911,179.556,151.809,198.672,17.897,29.367],
    [159.064,491.786,170.496,146.552,199.815,17.211,29.481],
    [151.006,497.066,161.793,141.614,200.888,16.567,29.589],
    [143.838,501.713,153.64,137.075,201.875,15.975,29.688],
    [137.624,505.699,146.231,133.015,202.758,15.445,29.776],
    [132.419,509.007,139.761,129.515,203.519,14.989,29.852],
    [128.27,511.622,134.419,126.653,204.141,14.616,29.914],
    [125.228,513.526,130.389,124.51,204.606,14.336,29.961],
    [123.347,514.697,127.849,123.166,204.899,14.161,29.99],
    [122.7,515.099,126.967,122.7,205,14.1,30],
    [122.546,517,129.558,122.852,204.519,14.07,29.97],
    [122.021,522.383,137.176,123.29,203.131,13.982,29.882],
    [120.931,530.634,149.749,123.989,200.918,13.842,29.742],
    [118.959,540.992,167.33,124.922,197.963,13.656,29.556],
    [115.685,552.575,190.005,126.064,194.348,13.427,29.327],
    [110.608,564.409,217.798,127.388,190.156,13.163,29.063],
    [103.178,575.467,250.593,128.868,185.469,12.866,28.766],
    [92.844,584.713,288.075,130.478,180.37,12.544,28.444],
    [79.106,591.156,329.699,132.192,174.941,12.202,28.102],
    [61.584,593.912,374.675,133.985,169.265,11.843,27.743],
    [40.075,592.27,422,135.829,163.424,11.474,27.374],
    [14.602,585.744,470.507,137.7,157.5,11.1,27],
    [-14.551,574.127,518.935,139.571,151.576,10.726,26.626],
    [-46.833,557.528,566.024,141.415,145.735,10.357,26.257],
    [-81.44,536.384,610.595,143.208,140.059,9.998,25.898],
    [-117.357,511.456,651.638,144.922,134.63,9.656,25.556],
    [-153.417,483.807,688.367,146.532,129.531,9.334,25.234],
    [-188.368,454.757,720.254,148.012,124.844,9.037,24.938],
    [-220.939,425.819,747.027,149.336,120.652,8.773,24.673],
    [-249.9,398.634,768.644,150.478,117.037,8.544,24.444],
    [-274.102,374.881,785.22,151.411,114.082,8.358,24.258],
    [-292.495,356.2,796.951,152.11,111.869,8.218,24.118],
    [-304.138,344.091,804,152.548,110.481,8.13,24.03],
    [-308.19,339.826,806.386,152.7,110,8.1,24],
]

# Planos macro (sección de detalles)
CARD = [-216.012,297.861,646.729,152.7,114,8.1,24]

MACROS = {
    "m-push": [226.536,272.695,140.557,182.7,200,42.1,30],
    "m-dose": [66.658,250.043,102.527,102.7,205,40.1,30],
    "m-wheel": [347.208,226.288,-90.229,218.7,190,-21.9,30],
    "m-capsules": [137.91,352.795,-122.015,145.7,200,-47.9,30],
    "m-nozzle": [178.103,112.555,150.05,146.7,165,24.1,34],
    "m-mat": [275.841,93.683,168.774,187.7,30,38.1,30],
    "m-rear": [41.341,42.031,-158.269,88.7,13,-51.9,30],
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


STUDIO = "C:\\Users\\Fake Fan\\Desktop\\Metegol 1\\Final Entrega Metegol\\Portfolio\\cleanunit\\keyshot\\cu-studio.hdr"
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
BODY_COLORS = {"white":None,"carbon-black":"#3b3b3c","midnight-blue":"#1f3b5c","silver-purple":"#3a2541"}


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
