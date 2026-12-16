// Vistas del recorrido. De acá salen las cámaras de KeyShot (tools/keyshot-kit.mjs),
// los cuadros provisorios (tools/dev/frames.html) y la web (src/main.js). Sin three.js.

// Centro del producto en coordenadas del modelo (metros; en KeyShot son milímetros ×1000).
export const CENTER = [0.1527, 0, 0.0081];
export const FOV = 30; // ángulo de visión vertical por defecto (grados); cada plano puede tener el suyo
export const ASPECT = 16 / 9; // cuadros apaisados, a pantalla completa
export const FPT = 96; // cuadros por transición entre dos planos (muchos: el giro se ve fluido sin fundir cuadros)

// Planos del recorrido, cerca del producto y como en una película (ver keyshot/ESTILO-TE.md).
// az = giro alrededor del producto (0 = frente, 90 = lado de la rueda, 180 = atrás), el = altura (grados),
// d = distancia (m), t = punto al que mira (relativo al centro), fov = ángulo vertical (grados).
// En la web: fx = centro del producto en el cuadro (0..1, medido sobre los cuadros; centra el producto en el celular),
// pool = charco de luz detrás del producto [x, y, radio] en fracciones del cuadro.
export const VIEWS = {
  // Hero: 3/4 desde el lado de la rueda y un poco de arriba (se ven el panel, el PUSH naranja, la rueda y el perfil en C).
  hero:    { az: 40,  el: 18,  d: 0.58, t: [0.02, 0.117, 0],       fov: 30, fx: 0.46, pool: [0.46, 0.8, 0.42], near: 2.4 },
  side:    { az: 104, el: 10,  d: 0.19, t: [0.06, 0.185, 0.005],   fov: 30, fx: 0.62, pool: [0.62, 0.5, 0.45] },
  back:    { az: 146, el: 22,  d: 0.56, t: [0.02, 0.15, -0.02],   fov: 30, fx: 0.6, mfx: 0.55, pool: [0.6, 0.74, 0.4] },
  rear:    { az: 204, el: 16,  d: 0.15, t: [-0.025, 0.016, -0.058], fov: 30, fx: 0.64, pool: [0.64, 0.62, 0.45] },
  under:   { az: 24,  el: -14, d: 0.27, t: [0, 0.13, 0.03],       fov: 34, fx: 0.511, pool: [0.52, 0.5, 0.5] },
  // Panel: más lejos que antes (0.33) para que entre el producto entero, con la base (en el celular se veía cortado).
  panel:   { az: 18,  el: 40,  d: 0.58, t: [0.062, 0.155, 0.018], fov: 28, fx: 0.386, pool: [0.39, 0.56, 0.42] },
  display: { az: 0,   el: 70,  d: 0.33, t: [-0.03, 0.205, 0.006], fov: 30, fx: 0.584, pool: [0.57, 0.5, 0.46] },
  colors:  { az: -30, el: 14,  d: 0.95, t: [0, 0.11, 0],          fov: 24, fx: 0.492, pool: [0.48, 0.7, 0.3] },
};
// Ancho del producto en cada cuadro [izquierda, derecha, cortado: 1 abajo, 2 arriba, 3 los dos] (medido en las fotos 4K):
// en el celular el producto se achica hasta entrar entero a lo ancho.
const BX = { hero: [0.298, 0.63], side: [0.227, 0.883, 3], back: [0.358, 0.691], rear: [0.016, 0.925, 2], under: [0.239, 0.783, 1], panel: [0.212, 0.56], display: [0.348, 0.82], colors: [0.366, 0.619] };
for (const [k, b] of Object.entries(BX)) VIEWS[k].bx = b;
// Celular: recorte propio cuando el producto entero quedaría muy chico. Atrás: solo la zona del USB y la llave, así
// se leen USB y POWER impresos (con todo el ancho el render medía ~240 px de alto y POWER unos 4 px).
const MBX = { rear: [0.5, 0.86, 2] };
for (const [k, b] of Object.entries(MBX)) VIEWS[k].mbx = b;
// Celular: aire a cada costado del producto (px) para que entren las etiquetas al lado de lo que señalan:
// en el panel las de los botones, en el display las de los indicadores.
const MPAD = { panel: 58, display: 84 };
for (const [k, m] of Object.entries(MPAD)) VIEWS[k].mpad = m;
export const ORDER = Object.keys(VIEWS);
// mfx = centro del recorte en el celular, cuando no es el mismo que fx (en el panel, para que entre la rueda de dosis).
for (const v of Object.values(VIEWS)) v.mfx ??= v.fx;

// En compu el cuadro se corre de costado para que el producto quede del lado libre del texto:
// [punto del recorrido, corrimiento en fracciones del ancho de la pantalla]. En el celular no se usa.
// Paradas del recorrido que no son un plano (el texto frena entre dos vistas): también llevan foto 4K.
export const STOPS = { touch: 0.5 };

// En compu, cómo entra el cuadro en cada parada (p): box = alto del producto en el cuadro [arriba, abajo], para que entre
// entero entre el encabezado y el borde de abajo; s = achicar más (en los primeros planos, que están cortados, el borde de
// abajo se esfuma); top = altura del borde de arriba del producto, para bajarlo justo debajo del encabezado. Las paradas que no figuran cubren la pantalla.
export const FIT = {
  0: { box: [0.086, 0.95] },
  0.5: { box: [0.094, 0.99] },
  // Hands under: el borde de arriba del producto (donde está impreso cleanunit_1) queda bajo el encabezado, a la vista.
  4: { top: 0.011 },
  5: { box: [0.06, 0.66], max: 1.6 }, // en compu, del display a la mitad del pie: las teclas grandes (en el celular entra entero)
  // span: [borde izquierdo del producto, borde derecho de las etiquetas] en el cuadro; entre el texto y el producto
  // queda lugar para las etiquetas de la izquierda.
  6: { box: [0.114, 0.936], s: 0.82, span: [0.348, 0.95] },
  7: { box: [0.172, 0.833] },
};

export const SHIFT = [[0, 0.16], [0.5, 0.14], [1, 0], [4, 0], [5, 0.37], [6, 0.04], [7, 0.08]];

// Planos macro para la sección de detalles (fotos sueltas, 16:9). Mismo formato que VIEWS.
export const MACROS = {
  'm-push':     { az: 24,  el: 34, d: 0.13, t: [0.03, 0.2, 0.034],     fov: 30 },
  'm-dose':     { az: -30, el: 32, d: 0.085, t: [-0.05, 0.205, 0.032], fov: 30 },
  'm-wheel':    { az: 118, el: 14, d: 0.15, t: [0.066, 0.19, -0.03],   fov: 30 },
  'm-capsules': { az: 186, el: 64, d: 0.17, t: [-0.007, 0.2, -0.056],  fov: 30 },
  'm-nozzle':   { az: 14,  el: -22, d: 0.14, t: [-0.006, 0.165, 0.016], fov: 34 },
  'm-mat':      { az: 34,  el: 22, d: 0.17, t: [0.035, 0.03, 0.03], fov: 30 },
  'm-rear':     { az: 204, el: 14, d: 0.12, t: [-0.064, 0.013, -0.06], fov: 30 },
};
// Cuadros de cada tramo entre dos planos. El primero (hero → rueda) tiene una parada en el medio (01) y la cámara
// gira mucho: lleva el triple para que se vea igual de suave que los demás.
export const SEG = ORDER.slice(1).map((_, i) => (i === 0 ? FPT * 3 : FPT));
// Cuadro donde empieza cada plano (KEYF[i] = plano ORDER[i]).
export const KEYF = ORDER.map((_, i) => SEG.slice(0, i).reduce((a, b) => a + b, 0));
export const FRAMES = KEYF[KEYF.length - 1] + 1;
// Punto del recorrido → cuadro (con decimales) y al revés.
export function frameOf(p) {
  const i = Math.max(0, Math.min(Math.floor(p), ORDER.length - 2));
  return KEYF[i] + (p - i) * SEG[i];
}

// Colores del cuerpo (los cuadros de colores se renderizan aparte: c-<slug>.png).
// Foto de cada color para las tarjetas: 3/4 de frente, el producto llena el cuadrado central.
export const CARD = { az: -30, el: 14, d: 0.76, t: [0, 0.114, 0], fov: 24 };

export const COLORS = [
  { slug: 'white', name: 'WHITE', hex: '#e9e9e6', chip: '#f1f1ee' },
  { slug: 'carbon-black', name: 'CARBON BLACK', hex: '#3b3b3c', chip: '#3b3b3c' },
  { slug: 'midnight-blue', name: 'MIDNIGHT BLUE', hex: '#1f3b5c', chip: '#1f3b5c' },
  { slug: 'silver-purple', name: 'SILVER PURPLE', hex: '#3a2541', chip: '#3a2541' },
];

// Flechas de cada plano. to = punto de la etiqueta dentro del cuadro (0..1). En compu quedan quietas: van fuera de la
// columna del texto (si un texto les pasa por encima, se esconden); en el celular se acomodan al lugar que hay.
// pill = etiqueta con fondo, para las que caen sobre el aluminio claro.
export const CALLOUTS = {
  side: [{ text: 'SELECT I · II · III, THEN PRESS', from: ['wheel'], to: [0.62, 0.2], pill: true }], // más abajo: no al ras del encabezado
  back: [
    { text: 'GEL CAPSULES ×3', from: ['capsule1', 'capsule2', 'capsule3'], to: [0.8, 0.1] },
    { text: 'SELECT + PRESS TO EJECT', from: ['wheel'], to: [0.4, 0.22], pill: true },
  ],
  rear: [
    { text: 'USB-C · 5 V IN', from: ['usb'], to: [0.5, 0.3] },
    { text: 'POWER SWITCH', from: ['power'], to: [0.86, 0.3], pill: true },
  ],
  // El sensor de movimiento está junto al pico (no está modelado): misma flecha, en modo auto dispensa solo.
  // En el celular: en un renglón, abajo del pico, con una línea recta y corta; no se reacomoda (se apaga con el texto).
  under: [{ text: 'DISPENSER + MOTION SENSOR', from: ['nozzle'], to: [0.86, 0.44], mside: 'below', mgap: 46 }],
  // Pegadas a lo que señalan, con una línea recta y corta (side en compu, mside en el celular; main.js):
  // DOSE al lado de la perilla, GEL SELECT debajo de las tres teclas, MODE y PUSH derecho a la derecha.
  panel: [
    // El punto va al borde de la perilla o de la tecla (off/moff, en fracción del cuadro): la línea no pasa por lo impreso.
    { text: 'DOSE', from: ['dose'], to: [0.3, 0.27], side: 'right', gap: 32, off: [0.011, 0], mside: 'left', mgap: 20, moff: [-0.011, 0], pill: true },
    { text: 'GEL SELECT', from: ['key1', 'key2', 'key3'], to: [0.354, 0.478], side: 'below', gap: 16, off: [0, 0.014], mside: 'below', mgap: 10, moff: [0, 0.014], pill: true },
    { text: 'MODE', from: ['mode'], to: [0.5, 0.34], side: 'right', gap: 40, off: [0.012, 0], mside: 'right', mgap: 18, moff: [0.012, 0], pill: true },
    // en el celular MODE y PUSH quedan a 15 px de altura: PUSH va abajo
    { text: 'PUSH', from: ['push'], to: [0.5, 0.433], side: 'right', gap: 40, off: [0.0135, 0], mside: 'below', mgap: 14, moff: [0, 0.016], pill: true },
  ],
  display: [
    // A la altura de lo que señalan, a los costados del producto: líneas rectas que no se cruzan ni tapan lo impreso.
    // mto = lugar en el celular (no hay costados): las de la fila de arriba del display van arriba del vidrio,
    // así sus líneas bajan sin cruzar la interfaz.
    { text: 'STATUS LED', from: ['led'], to: [0.24, 0.255], mside: 'above', mgap: 14, malign: 'end', pill: true },
    { text: 'DOSE REGULATOR', from: ['doseBar'], to: [0.24, 0.406], mside: 'left', mgap: 8, mwrap: true, pill: true },
    // Solo los indicadores del display: las teclas y la perilla ya se señalan en la vista del panel.
    { text: 'DISPENSE ANIMATION', from: ['moo'], to: [0.572, 0.07], mside: 'above', mgap: 14, pill: true }, // en el celular, justo arriba de lo que señala
    { text: 'SELECTED GEL', from: ['gel'], to: [0.9, 0.29], mside: 'above', mgap: 14, malign: 'start', pill: true },
    // GEL LEVEL antes que EMPTY GEL: en el celular se ubican en ese orden y así entran las dos al costado.
    { text: 'GEL LEVEL', from: ['level'], to: [0.9, 0.445], mside: 'right', mgap: 8, pill: true, small: true },
    // en el celular, a la derecha del vidrio, debajo de GEL LEVEL (la línea dobla una vez)
    { text: 'EMPTY GEL', from: ['empty'], to: [0.9, 0.36], mside: 'right', mgap: 8, mdy: 34, pill: true, small: true },
  ],
};


// Teclas que se pueden tocar en el producto (vistas panel y display).
export const HOTSPOTS = [
  { anchor: 'dose', action: 'dose', label: 'Dose knob: drag sideways or use the arrow keys' },
  { anchor: 'key1', action: 'gel', arg: 1, label: 'Gel 1' },
  { anchor: 'key2', action: 'gel', arg: 2, label: 'Gel 2' },
  { anchor: 'key3', action: 'gel', arg: 3, label: 'Gel 3' },
  { anchor: 'mode', action: 'mode', label: 'Mode: automatic or manual dose' },
  { anchor: 'push', action: 'push', label: 'Push' },
];

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const rad = (d) => (d * Math.PI) / 180;
function lerpAngle(a, b, t) {
  const d = ((b - a + 540) % 360) - 180;
  return a + d * t;
}

// Cámara en el punto p del recorrido (0 = primera vista, 1 = segunda, ...). Coordenadas centradas, en metros.
export function cameraOf(v) {
  const az = rad(v.az), el = rad(v.el), d = v.d, target = v.t;
  const pos = [target[0] + d * Math.cos(el) * Math.sin(az), target[1] + d * Math.sin(el), target[2] + d * Math.cos(el) * Math.cos(az)];
  return { pos, target, fov: v.fov ?? FOV };
}
export function cameraAt(p) {
  const i = Math.min(Math.floor(p), ORDER.length - 2), t = ease(p - i);
  const A = VIEWS[ORDER[i]], B = VIEWS[ORDER[i + 1]];
  // near (en la vista de salida): la cámara gira primero de lejos y se acerca recién al final del tramo
  // (del hero a la rueda: en 01 el producto entra entero). Es la potencia de la curva del acercamiento.
  const tn = A.near ? Math.pow(t, A.near) : t;
  const az = rad(lerpAngle(A.az, B.az, t)), el = rad(lerp(A.el, B.el, t)), d = lerp(A.d, B.d, tn);
  const target = A.t.map((v, k) => lerp(v, B.t[k], tn));
  const fov = lerp(A.fov ?? FOV, B.fov ?? FOV, t);
  const pos = [target[0] + d * Math.cos(el) * Math.sin(az), target[1] + d * Math.sin(el), target[2] + d * Math.cos(el) * Math.cos(az)];
  return { pos, target, fov };
}
export function frameP(f) {
  let i = 0;
  while (i < SEG.length - 1 && f > KEYF[i + 1]) i++;
  return i + (f - KEYF[i]) / SEG[i];
}

// Coordenadas de KeyShot (milímetros, sin centrar).
export const toKeyShot = (v) => v.map((x, k) => +((x + CENTER[k]) * 1000).toFixed(3));
