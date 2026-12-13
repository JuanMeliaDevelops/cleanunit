// Vistas del recorrido. De acá salen las cámaras de KeyShot (tools/keyshot-kit.mjs),
// los cuadros provisorios (tools/dev/frames.html) y la web (src/main.js). Sin three.js.

// Centro del producto en coordenadas del modelo (metros; en KeyShot son milímetros ×1000).
export const CENTER = [0.1527, 0, 0.0081];
export const FOV = 26; // grados; los cuadros son cuadrados, así que vale igual en horizontal y vertical
export const FPT = 24; // cuadros por transición entre dos vistas

// az = giro alrededor del producto (0 = frente, 90 = lado de la rueda, 180 = atrás), el = altura (grados),
// d = distancia (m), t = punto al que mira (relativo al centro).
// box = dónde va el cuadro en escritorio: [x de -1 (izquierda) a 1 (derecha), y en fracción de alto, escala].
export const VIEWS = {
  hero:    { az: -28, el: 20, d: 0.82, t: [0, 0.118, 0],        box: [0, 0.1, 0.84] },
  touch:   { az: -10, el: 10, d: 0.68, t: [0, 0.116, 0],        box: [0.72, 0, 1] },
  back:    { az: 205, el: 16, d: 0.76, t: [0, 0.112, -0.01],    box: [-0.72, 0, 1] },
  side:    { az: 92,  el: 8,  d: 0.76, t: [0, 0.118, 0.008],        box: [0.72, 0, 1] },
  under:   { az: 28,  el: -2, d: 0.66, t: [0.004, 0.11, 0.01],      box: [-0.72, 0, 1] },
  panel:   { az: 4,   el: 46, d: 0.42, t: [0.003, 0.19, 0.03], box: [0.72, 0, 1] },
  display: { az: 0,   el: 66, d: 0.37, t: [-0.002, 0.21, 0.004],   box: [0, -0.04, 0.84] },
  colors:  { az: -34, el: 18, d: 0.76, t: [0, 0.118, 0],         box: [0.72, 0, 1] },
};
export const ORDER = Object.keys(VIEWS);
export const FRAMES = (ORDER.length - 1) * FPT + 1;

// Colores del cuerpo (los cuadros de colores se renderizan aparte: c-<slug>.png).
export const COLORS = [
  { slug: 'white', name: 'WHITE', hex: '#e9e9e6', chip: '#f1f1ee' },
  { slug: 'carbon-black', name: 'CARBON BLACK', hex: '#3b3b3c', chip: '#3b3b3c' },
  { slug: 'midnight-blue', name: 'MIDNIGHT BLUE', hex: '#1f3b5c', chip: '#1f3b5c' },
  { slug: 'silver-purple', name: 'SILVER PURPLE', hex: '#3a2541', chip: '#3a2541' },
];

// Flechas de cada vista. to = punto de la etiqueta dentro del cuadro (0..1).
export const CALLOUTS = {
  back: [
    { text: 'GEL CAPSULES', from: ['capsule1', 'capsule2', 'capsule3'], to: [0.5, 0.1] },
    { text: 'USB-C', from: ['usb'], to: [0.14, 0.86] },
    { text: 'POWER SWITCH', from: ['power'], to: [0.8, 0.9] },
  ],
  side: [{ text: 'CAPSULE EJECTION WHEEL', from: ['wheel'], to: [0.26, 0.12] }],
  under: [
    { text: 'GEL DISPENSER', from: ['nozzle'], to: [0.8, 0.14] },
    { text: 'MICROFIBER MAT', from: ['mat'], to: [0.8, 0.88] },
  ],
  panel: [
    { text: 'DOSE', from: ['dose'], to: [0.12, 0.88] },
    { text: 'GEL SELECT 1 · 2 · 3', from: ['key1', 'key2', 'key3'], to: [0.57, 0.7] },
    { text: 'MODE', from: ['mode'], to: [0.9, 0.12] },
    { text: 'PUSH', from: ['push'], to: [0.9, 0.86] },
  ],
  display: [
    { text: 'STATUS LED INDICATOR', from: ['led'], to: [0.2, 0.16], pill: true },
    { text: 'DOSE REGULATOR', from: ['doseBar'], to: [0.17, 0.9], pill: true },
    { text: 'DISPENSE ANIMATION', from: ['moo'], to: [0.5, 0.24], pill: true },
    { text: 'SELECTED GEL', from: ['gel'], to: [0.82, 0.16], pill: true },
    { text: 'EMPTY GEL INDICATOR', from: ['empty'], to: [0.5, 0.9], pill: true, small: true },
    { text: 'GEL LEVEL INDICATOR', from: ['level'], to: [0.84, 0.82], pill: true, small: true },
  ],
};

// Teclas que se pueden tocar en el producto (vistas panel y display).
export const HOTSPOTS = [
  { anchor: 'dose', action: 'dose', label: 'Turn the dose' },
  { anchor: 'key1', action: 'gel', label: 'Gel 1' },
  { anchor: 'key2', action: 'gel', label: 'Gel 2' },
  { anchor: 'key3', action: 'gel', label: 'Gel 3' },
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
export function cameraAt(p) {
  const i = Math.min(Math.floor(p), ORDER.length - 2), t = ease(p - i);
  const A = VIEWS[ORDER[i]], B = VIEWS[ORDER[i + 1]];
  const az = rad(lerpAngle(A.az, B.az, t)), el = rad(lerp(A.el, B.el, t)), d = lerp(A.d, B.d, t);
  const target = A.t.map((v, k) => lerp(v, B.t[k], t));
  const pos = [target[0] + d * Math.cos(el) * Math.sin(az), target[1] + d * Math.sin(el), target[2] + d * Math.cos(el) * Math.cos(az)];
  return { pos, target };
}
export const frameP = (f) => f / FPT;

// Coordenadas de KeyShot (milímetros, sin centrar).
export const toKeyShot = (v) => v.map((x, k) => +((x + CENTER[k]) * 1000).toFixed(3));
