// Cuadros del recorrido en 2048 (AVIF) para el movimiento en pantallas grandes: más nítidos que los de 1600 sin el
// peso de los de 2560 (esos quedan para cuando el producto está quieto).
// Uso: node tools/frames-mid.mjs <carpeta de renders> [carpeta que pisa algunos cuadros …]
// Toma cada cuadro de la última carpeta que lo tenga (sin contar archivos vacíos) y solo los que el sitio usa
// (los que hay en assets/frames/1600).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/frames/2048');
const W = 2048;
const AVIF = { quality: 60, effort: 5 };
const dirs = process.argv.slice(2).map((d) => path.resolve(d));
if (!dirs.length) { console.error('Falta la carpeta de renders'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const want = fs.readdirSync(path.join(ROOT, 'assets/frames/1600')).filter((f) => /^f\d{3}\.avif$/.test(f)).map((f) => f.slice(0, 4)).sort();
const pick = (n) => {
  for (const d of [...dirs].reverse()) { const p = path.join(d, n + '.png'); if (fs.existsSync(p) && fs.statSync(p).size > 1024) return p; }
  return null;
};
const missing = want.filter((n) => !pick(n));
if (missing.length) { console.error('Faltan renders: ' + missing.join(' ')); process.exit(1); }
let done = 0;
const t0 = Date.now();
for (let i = 0; i < want.length; i += 8) {
  await Promise.all(want.slice(i, i + 8).map(async (n) => {
    const dest = path.join(OUT, n + '.avif');
    if (!fs.existsSync(dest)) await sharp(pick(n)).resize(W).avif(AVIF).toFile(dest);
  }));
  done = Math.min(want.length, i + 8);
  if (done % 80 === 0) console.log(done + '/' + want.length + ' · ' + Math.round((Date.now() - t0) / 1000) + ' s');
}
const kb = fs.readdirSync(OUT).reduce((t, f) => t + fs.statSync(path.join(OUT, f)).size, 0) / 1024;
console.log(want.length + ' cuadros de 2048 · ' + Math.round(kb / 1024) + ' MB · ' + Math.round((Date.now() - t0) / 1000) + ' s');
