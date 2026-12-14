// Sección de colores: recorta las 4 fotos de color (c-<color>.png, con transparencia) con el mismo
// recuadro, para que los productos queden alineados y del mismo tamaño, y las pasa a webp.
// Las fotos salen de KeyShot sin sombra en el piso (CU_SHADOWS = False), solo el producto.
//   node tools/lineup.mjs "C:/Users/.../Desktop/cleanunit_frames/hires-dark/colors"
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.resolve(process.argv[2] || 'C:/Users/Fake Fan/Desktop/cleanunit_frames/hires-dark/colors');
const OUT = path.join(ROOT, 'assets/img');
const HEIGHT = 960; // alcanza para pantallas densas (la tarjeta llega a 320 px de ancho)
const files = fs.readdirSync(SRC).filter((f) => /^c-.+\.png$/.test(f));

// Recuadro común a las 4 fotos: lo que ocupa el producto en cualquiera de ellas.
let box = null;
for (const f of files) {
  const { data, info } = await sharp(path.join(SRC, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const a = data[(y * info.width + x) * 4 + 3];
      if (a > 8) { if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    }
  }
  box = box ? { x0: Math.min(box.x0, x0), y0: Math.min(box.y0, y0), x1: Math.max(box.x1, x1), y1: Math.max(box.y1, y1), W: info.width, H: info.height } : { x0, y0, x1, y1, W: info.width, H: info.height };
}
const pad = Math.round(box.H * 0.01);
const left = Math.max(0, box.x0 - pad), top = Math.max(0, box.y0 - pad);
const width = Math.min(box.W, box.x1 + pad) - left, height = Math.min(box.H, box.y1 + pad) - top;

for (const f of files) {
  const slug = f.slice(2, -4);
  const cut = await sharp(path.join(SRC, f)).extract({ left, top, width, height }).png().toBuffer();
  await sharp(cut).resize({ height: HEIGHT })
    .webp({ quality: 84, alphaQuality: 80, effort: 6 }).toFile(path.join(OUT, `lineup-${slug}.webp`));
  // Versión grande para verla a pantalla completa (al tocar la foto), con el recorte en su tamaño original.
  await sharp(cut).webp({ quality: 86, alphaQuality: 85, effort: 6 }).toFile(path.join(OUT, `lineup-${slug}-full.webp`));
}
const w = Math.round((width / height) * HEIGHT);
console.log(`${files.length} fotos → assets/img/lineup-*.webp (${w}×${HEIGHT})`);
