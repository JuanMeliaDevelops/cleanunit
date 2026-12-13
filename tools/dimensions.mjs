// Planos: el original es negro puro con líneas claras. Se pasa a líneas del color del texto sobre transparente.
import sharp from 'sharp';
const [src, dst] = process.argv.slice(2);
const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const out = Buffer.alloc(info.width * info.height * 4);
for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
  const l = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
  out[j] = 0xe6; out[j + 1] = 0xe6; out[j + 2] = 0xe3;
  out[j + 3] = Math.round(Math.min(1, l / 0.9) * 255);
}
await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 90, alphaQuality: 90, effort: 6 }).toFile(dst);
console.log(info.width, info.height);
