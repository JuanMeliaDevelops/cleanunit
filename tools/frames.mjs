// Pasa los cuadros del recorrido (f000.png … y c-<color>.png) a webp livianos para la web.
// Sirve igual para los provisorios de three.js y para los que salen de KeyShot:
//   node tools/frames.mjs "C:/Users/.../Desktop/cleanunit_frames"
// Si los PNG tienen transparencia, se apoyan sobre el gris del escenario (--stage en css/style.css, #c9c9c4).
// Para otro fondo: FRAMES_BG=0xRRGGBB node tools/frames.mjs <carpeta>
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.resolve(process.argv[2] || path.join(ROOT, 'tools/dev/shots/frames'));
const OUT = path.join(ROOT, 'assets/frames');
const SIZES = [1400, 800];
const BG = process.env.FRAMES_BG || '0xC9C9C4';
const QUALITY = 74;
// KeyShot deja un velo blanco de ~10 % de opacidad en todo el cuadro (el piso). Sobre el gris se ve como un
// rectángulo claro: se recorta lo que está por debajo de VEIL y se suaviza el resto del borde.
const VEIL = Number(process.env.FRAMES_VEIL ?? 34);
const alpha = VEIL > 0 ? `,lutrgb=a='255*pow(max(val-${VEIL}\\,0)/${255 - VEIL}\\,1.6)'` : '';

const files = fs.readdirSync(SRC);
const ext = ['png', 'tif', 'tiff', 'jpg', 'jpeg'].find((e) => files.includes('f000.' + e));
if (!ext) { console.error('No encuentro f000.png (ni .tif/.jpg) en ' + SRC); process.exit(1); }
const count = files.filter((f) => /^f\d{3}\./.test(f) && f.endsWith('.' + ext)).length;

const filter = (n) => {
  const big = SIZES[0];
  return `[0:v]scale=${big}:${big}:flags=lanczos,format=rgba${alpha}[f];color=c=${BG}:s=${big}x${big}:r=25[bg];` +
    `[bg][f]overlay=shortest=1:format=auto,format=rgb24,split=${n}` + SIZES.map((_, i) => `[s${i}]`).join('') + ';' +
    SIZES.map((s, i) => `[s${i}]scale=${s}:${s}:flags=lanczos[o${i}]`).join(';');
};
const outputs = (name) => SIZES.flatMap((s, i) => {
  fs.mkdirSync(path.join(OUT, String(s)), { recursive: true });
  return ['-map', `[o${i}]`, '-c:v', 'libwebp', '-quality', String(QUALITY), '-compression_level', '6', ...(name.includes('%') ? ['-start_number', '0', '-f', 'image2'] : ['-frames:v', '1']), path.join(OUT, String(s), name)];
});
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });

// Recorrido
ff(['-framerate', '25', '-i', path.join(SRC, 'f%03d.' + ext), '-filter_complex', filter(SIZES.length), ...outputs('f%03d.webp')]);
// Colores
for (const f of files.filter((f) => /^c-[\w-]+\.(png|tif|tiff|jpg|jpeg)$/.test(f))) {
  ff(['-i', path.join(SRC, f), '-filter_complex', filter(SIZES.length), ...outputs(f.replace(/\.\w+$/, '.webp'))]);
}
// Posiciones de las piezas (las genera tools/dev/frames.html; KeyShot usa las mismas cámaras).
const json = path.join(SRC, 'frames.json');
if (fs.existsSync(json)) fs.copyFileSync(json, path.join(OUT, 'frames.json'));

const kb = (s) => Math.round(fs.readdirSync(path.join(OUT, String(s))).reduce((t, f) => t + fs.statSync(path.join(OUT, String(s), f)).size, 0) / 1024);
console.log(`${count} cuadros (${ext}) → assets/frames/` + SIZES.map((s) => `${s}: ${kb(s)} KB`).join(' · '));
