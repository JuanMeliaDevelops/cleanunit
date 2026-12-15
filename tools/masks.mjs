// Silueta del producto en cada parada con etiquetas, en una grilla chica (sale de las fotos 4K con transparencia).
// En el celular las etiquetas buscan un lugar fuera de la silueta. Genera src/masks.js.
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const W = 96, H = 54, VIEWS = ['side', 'back', 'rear', 'under', 'panel', 'display'];
const out = {};
for (const v of VIEWS) {
  // Alfa alto = producto (la sombra del piso queda por debajo de ~70).
  const { data } = await sharp(`${ROOT}assets/frames/still/${v}.webp`).ensureAlpha().extractChannel(3)
    .resize(W, H, { kernel: 'cubic' }).raw().toBuffer({ resolveWithObject: true });
  const bits = new Uint8Array(Math.ceil((W * H) / 8));
  let n = 0;
  for (let i = 0; i < W * H; i++) if (data[i] > 110) { bits[i >> 3] |= 1 << (i & 7); n++; }
  out[v] = Buffer.from(bits).toString('base64');
  console.log(v, Math.round((n / (W * H)) * 100) + '%');
}
writeFileSync(`${ROOT}src/masks.js`, `// Generado por tools/masks.mjs: silueta del producto (${W}×${H}) en cada parada.\nexport const MASK_W = ${W}, MASK_H = ${H};\nexport const MASKS = ${JSON.stringify(out, null, 1)};\n`);
