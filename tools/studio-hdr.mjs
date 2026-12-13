// Genera la luz de estudio tipo TE como HDR propio (equirectangular, Radiance .hdr):
// fondo negro, un softbox grande arriba y atrás, dos filos finos atrás a los costados y un relleno suave adelante.
// Uso: node tools/studio-hdr.mjs [salida.hdr] [json con luces para pruebas]
//      HDR_SKY=light node tools/studio-hdr.mjs keyshot/cu-studio-light.hdr   (estudio claro)
import fs from 'fs';

const W = 1024, H = 512;
const out = process.argv[2] || 'keyshot/cu-studio.hdr';
// az: grados alrededor del producto en el mismo sentido que src/views.js (0 = frente, 90 = lado de la rueda, 180 = atrás).
// el: altura en grados. w, h: tamaño en grados. e: intensidad. soft: borde suave (0..1). c: color.
const LIGHTS = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : [
  { az: 0, el: 68, w: 76, h: 40, e: 3.2, soft: 0.5 },            // key: softbox cenital, adelante
  { az: 180, el: 52, w: 64, h: 30, e: 1.8, soft: 0.6 },          // softbox alto atrás: el panel brilla en los planos bajos
  { az: -72, el: 14, w: 42, h: 70, e: 2.0, soft: 0.8 },          // panel grande izquierdo
  { az: 74, el: 14, w: 32, h: 70, e: 1.3, soft: 0.8 },           // panel derecho, más bajo
  { az: 158, el: 18, w: 22, h: 66, e: 1.5, soft: 0.7 },          // atrás-derecha
  { az: 206, el: 18, w: 22, h: 66, e: 1.5, soft: 0.7 },          // atrás-izquierda
  { az: 0, el: 4, w: 64, h: 16, e: 0.45, soft: 1 },              // relleno bajo al frente (planos desde abajo)
  { az: -10, el: -16, w: 110, h: 26, e: 0.55, soft: 1 },         // charco de luz en el piso, adelante: lo refleja el frente
];
// Cielo del estudio: gris que sube hacia arriba; por debajo del horizonte casi negro (el metal toma un degradé).
// HDR_SKY=light: estudio claro, como un ciclorama de papel (fotos de las tarjetas de color, que van sobre fondo claro).
const LIGHT = process.env.HDR_SKY === 'light';
const SKY = LIGHT
  ? (el) => (el > 0 ? 0.55 + 0.35 * Math.sin((el * Math.PI) / 180) : 0.42)
  : (el) => (el > 0 ? 0.05 + 0.16 * Math.sin((el * Math.PI) / 180) : 0.012);
const AMBIENT = 0;
// Mapeo de KeyShot (calibrado con luces de color): el centro de la imagen es el frente y el giro va al revés que en la web.
const U_DIR = +(process.env.HDR_UDIR ?? -1), U_OFF = +(process.env.HDR_UOFF ?? 0);

const px = new Float32Array(W * H * 3);
const wrap = (d) => ((d + 540) % 360) - 180;
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
for (let y = 0; y < H; y++) {
  const el = 90 - (y + 0.5) / H * 180;
  for (let x = 0; x < W; x++) {
    let az = ((x + 0.5) / W - 0.5 - U_OFF) * 360 * U_DIR;
    let r = SKY(el), g = r, b = r * 1.03;
    for (const L of LIGHTS) {
      let d;
      if (L.r) { // círculo: distancia angular real al centro
        const R = Math.PI / 180, a1 = az * R, e1 = el * R, a2 = L.az * R, e2 = L.el * R;
        const cos = Math.sin(e1) * Math.sin(e2) + Math.cos(e1) * Math.cos(e2) * Math.cos(a1 - a2);
        d = Math.acos(Math.min(1, Math.max(-1, cos))) / R / L.r;
      } else { // rectángulo
        const dx = wrap(az - L.az) * Math.cos((el * Math.PI) / 180) / (L.w / 2);
        const dy = (el - L.el) / (L.h / 2);
        d = Math.max(Math.abs(dx), Math.abs(dy));
      }
      const s = L.soft ?? 0.3;
      const k = 1 - smooth((d - (1 - s)) / Math.max(s, 1e-3));
      if (k > 0) { const c = L.c || [1, 1, 1]; r += L.e * k * c[0]; g += L.e * k * c[1]; b += L.e * k * c[2]; }
    }
    const i = (y * W + x) * 3; px[i] = r; px[i + 1] = g; px[i + 2] = b;
  }
}
// RGBE plano (sin RLE).
const header = Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`, 'ascii');
const body = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2];
  const m = Math.max(r, g, b);
  if (m < 1e-32) continue;
  const e = Math.ceil(Math.log2(m) + 1e-9);
  const f = 256 / Math.pow(2, e);
  body[i * 4] = Math.min(255, Math.floor(r * f)); body[i * 4 + 1] = Math.min(255, Math.floor(g * f));
  body[i * 4 + 2] = Math.min(255, Math.floor(b * f)); body[i * 4 + 3] = e + 128;
}
fs.writeFileSync(out, Buffer.concat([header, body]));
console.log(`${out}: ${W}×${H}, ${LIGHTS.length} luces`);
