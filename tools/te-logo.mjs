// Logo de TE (imagen que pasó Juani): oscuro sobre claro → del color del texto sobre transparente, recortado y chico.
import sharp from 'sharp';
const [src, dst] = process.argv.slice(2);
const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, out = Buffer.alloc(W * H * 4);
let x0 = W, y0 = H, x1 = 0, y1 = 0;
for (let i = 0; i < W * H; i++) {
  const l = (data[i * 3] + data[i * 3 + 1] + data[i * 3 + 2]) / 765;
  const a = Math.round(Math.min(1, Math.max(0, (0.93 - l) / 0.8)) * 255);
  out[i * 4] = 0xed; out[i * 4 + 1] = 0xed; out[i * 4 + 2] = 0xeb; out[i * 4 + 3] = a;
  if (a > 20) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
}
const pad = 2;
await sharp(out, { raw: { width: W, height: H, channels: 4 } })
  .extract({ left: x0 - pad, top: y0 - pad, width: x1 - x0 + 1 + 2 * pad, height: y1 - y0 + 1 + 2 * pad })
  .resize({ height: 96 }).webp({ quality: 90, alphaQuality: 95, effort: 6 }).toFile(dst);
const m = await sharp(dst).metadata(); console.log(m.width, m.height);
