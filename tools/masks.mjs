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
  // Huecos dentro del producto (entre el panel y el pie, el fondo que se ve a través) cuentan como producto: una
  // etiqueta ahí queda metida adentro. Lleno lo que tiene producto arriba y abajo en su columna.
  const on = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) on[i] = data[i] > 110 ? 1 : 0;
  for (let x = 0; x < W; x++) {
    let y0 = -1, y1 = -1;
    for (let y = 0; y < H; y++) if (on[y * W + x]) { if (y0 < 0) y0 = y; y1 = y; }
    for (let y = y0 + 1; y0 >= 0 && y < y1; y++) on[y * W + x] = 1;
  }
  for (let i = 0; i < W * H; i++) if (on[i]) { bits[i >> 3] |= 1 << (i & 7); n++; }
  out[v] = Buffer.from(bits).toString('base64');
  console.log(v, Math.round((n / (W * H)) * 100) + '%');
}
// Ancho que ocupa el producto en cada cuadro del recorrido (x0, x1 en milésimos del cuadro; 0xffff = sin cuadro):
// en el celular el producto se centra cuadro a cuadro y solo gira, sin correrse de costado.
const { readdirSync } = await import('node:fs');
const files = new Set(readdirSync(`${ROOT}assets/frames/960`));
const N = 865, xs = new Uint16Array(N * 2).fill(0xffff);
for (let f = 0; f < N; f++) {
  const name = `f${String(f).padStart(3, '0')}.webp`;
  if (!files.has(name)) continue;
  const { data, info } = await sharp(`${ROOT}assets/frames/960/${name}`).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, x1 = -1;
  for (let y = 0; y < info.height; y += 2) for (let x = 0; x < info.width; x++) if (data[y * info.width + x] > 110) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
  if (x1 >= 0) { xs[f * 2] = Math.round((x0 / info.width) * 1000); xs[f * 2 + 1] = Math.round(((x1 + 1) / info.width) * 1000); }
}
writeFileSync(`${ROOT}src/masks.js`, `// Generado por tools/masks.mjs: silueta del producto (${W}×${H}) en cada parada y su ancho en cada cuadro.\nexport const MASK_W = ${W}, MASK_H = ${H};\nexport const MASKS = ${JSON.stringify(out, null, 1)};\nexport const SPAN = ${JSON.stringify(Buffer.from(xs.buffer).toString('base64'))};\n`);
