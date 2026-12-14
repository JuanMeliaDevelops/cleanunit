// Retoque de la foto de arriba (vista display): lo impreso alrededor de la perilla (DOSE, los arcos, − y +) sale gris
// claro con la luz del estudio y mide ~15 px de alto en 4K: en la web casi no se lee. Acá se oscurece y se engrosa
// apenas, solo en el anillo donde está lo impreso (alrededor del centro de la perilla); la perilla, su aro y el resto
// del render no se tocan.
//   node tools/retouch-dose.mjs <display.png de 3840> <salida.png> [GAIN] [BOLD] [MAX]
// MAX: lo más oscuro que puede quedar, respecto del fondo (0–255). Con un tope gris medio se ve como la serigrafía
// original; sin tope (o muy alto) queda negro y parece pegado encima. Con la luz del recorrido: 2.6 0 110.
import sharp from 'sharp';

const [src, out, gainArg, boldArg] = process.argv.slice(2);
const KNOB = { x: 0.41948, y: 0.65591 }; // centro de la perilla en el cuadro (igual que en src/main.js)
// Radios del anillo impreso, en fracciones del ancho (medidos en 3840: aro de la perilla hasta r 120, impreso r 130–162).
const R0 = 128 / 3840, R1 = 166 / 3840, YMAX = 1362 / 2160;
const GAIN = +gainArg || 2.1; // cuánto más oscuro queda lo impreso respecto del fondo
const BOLD = boldArg !== undefined ? +boldArg : 0; // cuánto se engrosa (mezcla con la versión dilatada 1 px)
const MAX = +process.argv[6] || 110; // tope de oscuridad

const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const cx = KNOB.x * W, cy = KNOB.y * H, r0 = R0 * W, r1 = R1 * W, ymax = YMAX * H;
const x0 = Math.floor(cx - r1 - 4), x1 = Math.ceil(cx + r1 + 4), y0 = Math.floor(cy - r1 - 4), y1 = Math.ceil(ymax);
const lum = (i) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
const inRing = (x, y) => { const d = Math.hypot(x - cx, y - cy); return d >= r0 && d <= r1 && y <= ymax; };
// Fondo: el panel blanco alrededor (percentil alto de la zona).
const ls = [];
for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (inRing(x, y)) ls.push(lum((y * W + x) * 4));
ls.sort((a, b) => a - b);
const bg = ls[Math.floor(ls.length * 0.9)];
// Oscuridad de cada pixel respecto del fondo, y su versión dilatada (para engrosar el trazo).
const w = x1 - x0, h = y1 - y0, dark = new Float32Array(w * h);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  dark[y * w + x] = inRing(x + x0, y + y0) ? Math.max(0, bg - lum(((y + y0) * W + x + x0) * 4)) : 0;
}
let n = 0;
for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
  if (!inRing(x + x0, y + y0)) continue;
  // m: lo más oscuro alrededor (engrosa); s: el promedio (une los cortes del trazo fino).
  let m = 0, s = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const v = dark[(y + j) * w + x + i]; m = Math.max(m, v); s += v; }
  const d0 = Math.max(dark[y * w + x], s / 9), d = Math.min(bg, MAX, (d0 + (m - d0) * BOLD) * GAIN);
  if (d < 6) continue;
  // Borde suave del anillo, para que no quede un corte.
  const r = Math.hypot(x + x0 - cx, y + y0 - cy), e = Math.min(1, (r - r0) / 3, (r1 - r) / 3, (ymax - y - y0) / 3);
  const k = ((y + y0) * W + x + x0) * 4, target = Math.max(0, bg - d), t = Math.max(0, e);
  for (let c = 0; c < 3; c++) data[k + c] = Math.round(data[k + c] + (Math.min(data[k + c], target) - data[k + c]) * t);
  n++;
}
await sharp(data, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out);
console.log(`DOSE retocado: fondo ${bg.toFixed(0)}, ${n} pixeles → ${out}`);
