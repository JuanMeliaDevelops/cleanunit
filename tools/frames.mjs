// Pasa los cuadros del recorrido (f000.png …) a webp livianos para la web.
// Los cuadros de KeyShot salen con fondo transparente: la web pone detrás el fondo oscuro y el charco de luz,
// así que acá se mantiene la transparencia (la sombra de contacto queda en el canal alfa).
// La transparencia se comprime con pérdida (alphaQuality): sin eso, el ruido de la sombra triplica el peso.
//   node tools/frames.mjs "C:/Users/.../Desktop/cleanunit_frames/v2"
// Llave de encendido (easter egg de rear): node tools/frames.mjs --power <carpeta con power-00.png …>
// Solo las posiciones de las flechas: node tools/frames.mjs --anchors
// Un tramo vuelto a renderizar (los demás cuadros como archivos vacíos): node tools/frames.mjs --some <carpeta>
// Retoque de lo impreso alrededor de la perilla en la foto de arriba: node tools/retouch-dose.mjs <display.png> <salida.png>
// (después, la salida va como base.png de --press)
// Fotos sueltas (macros): node tools/frames.mjs --stills <carpeta> <salida en assets/img>
// Planos 4K para el reposo: node tools/frames.mjs --keys "C:/Users/.../Desktop/cleanunit_frames/hires/keys"
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/frames');
const SIZES = [1600, 960]; // ancho; 16:9
const WEBP = { quality: 80, alphaQuality: 70, effort: 6 };
const kbOf = (dir) => Math.round(fs.readdirSync(dir).reduce((t, f) => t + fs.statSync(path.join(dir, f)).size, 0) / 1024);
const save = (src, width, dest) => sharp(src).resize(width).webp(WEBP).toFile(dest);
// En compu (1600) además van en AVIF: 20–35% menos peso, igual o más fiel al render, y el navegador los abre más rápido
// que el webp. En el celular (960) queda webp: ahí el AVIF casi no ahorra y los teléfonos lo abren más lento.
const AVIF = { quality: 60, effort: 5 };
const saveAvif = (src, dest, width = 1600) => sharp(src).resize(width).avif(AVIF).toFile(dest);
// Pantallas grandes o densas: cuadros de 2560 (solo AVIF; sin AVIF se usan los de 1600 en webp).
const HD = 2560;
// Nueva versión en frames.json (v): la web la agrega a cada cuadro, foto y clip para no usar copias viejas guardadas.
function bump() {
  const f = path.join(OUT, 'frames.json');
  if (!fs.existsSync(f)) return;
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  j.v = Date.now().toString(36);
  fs.writeFileSync(f, JSON.stringify(j));
  console.log('versión de los cuadros: ' + j.v);
}

if (process.argv[2] === '--bump') { bump(); process.exit(0); } // solo una versión nueva (por ejemplo, después de cambiar un clip)

if (process.argv[2] === '--stills') {
  // Renders 4K (CU_WIDTH=3840) → <nombre>-960/-1600/-2400/-3840 en webp y en avif: la web elige según la pantalla
  // (srcset), así se ven nítidas también a pantalla completa y en retina. <nombre>-full.webp = la de 3840, para verla en grande.
  const [src, dest] = [path.resolve(process.argv[3]), path.join(ROOT, process.argv[4] || 'assets/img')];
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.png'))) {
    const name = f.replace(/\.png$/, '');
    const file = path.join(src, f);
    for (const w of [960, 1600, 2400, 3840]) {
      await sharp(file).resize(w).webp({ quality: w > 1600 ? 82 : 80, alphaQuality: 75, effort: 6 }).toFile(path.join(dest, `${name}-${w}.webp`));
      await sharp(file).resize(w).avif({ quality: 66, effort: 5 }).toFile(path.join(dest, `${name}-${w}.avif`));
    }
    fs.copyFileSync(path.join(dest, name + '-3840.webp'), path.join(dest, name + '-full.webp'));
    console.log(name);
  }
  process.exit(0);
}

if (process.argv[2] === '--eject') {
  // Rueda y cápsulas (MODE = "eject"): <vista>-c<n>-NN.png → assets/frames/eject/{1920,1600,960}/.
  // Antes se borran los cuadros viejos (c<n>-eNN) para no dejar archivos sueltos.
  const src = path.resolve(process.argv[3]);
  const files = fs.readdirSync(src).filter((f) => /^(side|back)-c\d-\d+\.png$/.test(f) && fs.statSync(path.join(src, f)).size > 0);
  // 1920: el render tal cual, para pantallas grandes (la web lo pide cuando usa los cuadros de 2048).
  const EJ = [1920, ...SIZES];
  for (const s of EJ) {
    const dir = path.join(ROOT, 'assets/frames/eject', String(s));
    fs.mkdirSync(dir, { recursive: true });
    for (const old of fs.readdirSync(dir)) if (/^c\d-e\d+\.webp$/.test(old)) fs.unlinkSync(path.join(dir, old));
  }
  await Promise.all(files.map((f) => Promise.all(EJ.map((s) => save(path.join(src, f), s, path.join(ROOT, 'assets/frames/eject', String(s), f.replace('.png', '.webp')))))));
  console.log(`${files.length} cuadros de la rueda y las cápsulas → assets/frames/eject`);
  bump();
  process.exit(0);
}

if (process.argv[2] === '--rest') {
  // Rueda quieta en II y III en 4K (MODE = "eject" con CU_EJECT_TURN_ONLY=1, CU_KNOB_STEP=1, CU_WIDTH=3840):
  // <vista>-c2-01 = II y <vista>-c3-02 = III → assets/frames/still/<vista>-w2.webp y -w3.webp.
  const src = path.resolve(process.argv[3]);
  const dest = path.join(OUT, 'still');
  for (const v of ['side', 'back']) for (const [from, to] of [['c2-01', 'w2'], ['c3-02', 'w3']]) {
    const file = path.join(src, `${v}-${from}.png`);
    if (!fs.existsSync(file)) continue;
    await sharp(file).resize(2880).webp({ quality: 86, alphaQuality: 75, effort: 6 }).toFile(path.join(dest, `${v}-${to}.webp`));
    console.log(`${v}-${to}`);
  }
  bump();
  process.exit(0);
}

if (process.argv[2] === '--avif') {
  // Solo los AVIF de 1600 del recorrido, desde los mismos PNG: node tools/frames.mjs --avif <carpeta con f000.png …>
  const src = path.resolve(process.argv[3]);
  const files = fs.readdirSync(src).filter((f) => /^f\d{3}\.png$/.test(f)).sort();
  for (let i = 0; i < files.length; i += 8) await Promise.all(files.slice(i, i + 8).map((f) => saveAvif(path.join(src, f), path.join(OUT, '1600', f.replace('.png', '.avif')))));
  const kb = (ext) => Math.round(fs.readdirSync(path.join(OUT, '1600')).filter((f) => f.endsWith(ext)).reduce((t, f) => t + fs.statSync(path.join(OUT, '1600', f)).size, 0) / 1024);
  console.log(files.length + ' cuadros avif · 1600: webp ' + kb('.webp') + ' KB, avif ' + kb('.avif') + ' KB');
  bump();
  process.exit(0);
}

if (process.argv[2] === '--power') {
  // Easter egg de 03 (rear): la llave de encendido (MODE = "press", CU_ONLY=power, CU_WIDTH=3840) → power-00 … power-NN.
  // power-00 (prendido) pasa a ser la foto 4K de rear; de los demás se recorta solo la llave (assets/frames/power).
  const src = path.resolve(process.argv[3]);
  const W = 2880, PAD = 16, FEATHER = 10;
  const names = fs.readdirSync(src).filter((f) => /^power-\d\d\.png$/.test(f)).sort().map((f) => f.slice(0, -4));
  const bufs = await Promise.all(names.map(async (n) => (await sharp(path.join(src, n + '.png')).resize(W).ensureAlpha().raw().toBuffer({ resolveWithObject: true }))));
  const H = bufs[0].info.height, base = bufs[0].data;
  // Zona que cambia: bloques de 8×8 donde cambia al menos un tercio de los pixeles (el ruido del render cambia
  // pixeles sueltos en toda la foto y no cuenta).
  const B = 8, bw = Math.ceil(W / B), bh = Math.ceil(H / B), hits = new Uint16Array(bw * bh);
  for (const { data: b } of bufs.slice(1)) {
    const seen = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (!seen[y * W + x] && Math.abs(b[i] - base[i]) + Math.abs(b[i + 1] - base[i + 1]) + Math.abs(b[i + 2] - base[i + 2]) > 36) { seen[y * W + x] = 1; hits[((y / B) | 0) * bw + ((x / B) | 0)]++; }
    }
  }
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    if (hits[by * bw + bx] < (B * B) / 3) continue;
    x0 = Math.min(x0, bx * B); y0 = Math.min(y0, by * B); x1 = Math.max(x1, bx * B + B - 1); y1 = Math.max(y1, by * B + B - 1);
  }
  x0 = Math.max(0, x0 - PAD); y0 = Math.max(0, y0 - PAD); x1 = Math.min(W - 1, x1 + PAD); y1 = Math.min(H - 1, y1 + PAD);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const dest = path.join(OUT, 'power');
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  for (let k = 1; k < names.length; k++) {
    const buf = bufs[k].data, out = Buffer.alloc(w * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const s = ((y0 + j) * W + x0 + i) * 4, d = (j * w + i) * 4;
      const e = Math.min(1, Math.min(i, j, w - 1 - i, h - 1 - j) / FEATHER);
      out[d] = buf[s]; out[d + 1] = buf[s + 1]; out[d + 2] = buf[s + 2]; out[d + 3] = Math.round(buf[s + 3] * e);
    }
    await sharp(out, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile(path.join(dest, names[k] + '.webp'));
  }
  await sharp(path.join(src, names[0] + '.png')).resize(W).webp({ quality: 86, alphaQuality: 75, effort: 6 }).toFile(path.join(OUT, 'still', 'rear.webp'));
  const f = path.join(OUT, 'frames.json');
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  j.power = { rect: [x0 / W, y0 / H, w / W, h / H].map((v) => +v.toFixed(5)), n: names.length - 1 };
  fs.writeFileSync(f, JSON.stringify(j));
  console.log('power:', names.length - 1, 'cuadros', `${kbOf(dest)} KB`);
  bump();
  process.exit(0);
}
if (process.argv[2] === '--press') {
  // Teclas de la vista de arriba (MODE = "press", CU_WIDTH=3840): <carpeta>/press/key-1 … mode, y base (o knob-00) = el producto quieto.
  // La base: pasa a ser la foto 4K del display, así los pedazos calzan justo (misma luz y ruido).
  // De cada estado se recorta solo lo que cambia (con borde difuminado) → assets/frames/press/<nombre>.webp,
  // y el lugar de cada pedazo (fracciones del cuadro) va a frames.json (press).
  const src = path.resolve(process.argv[3]);
  const W = 2880, PAD = 14, FEATHER = 10;
  const raw = async (f) => (await sharp(path.join(src, f + '.png')).resize(W).ensureAlpha().raw().toBuffer({ resolveWithObject: true }));
  const BASE = fs.existsSync(path.join(src, 'base.png')) ? 'base' : 'knob-00';
  const base = await raw(BASE);
  const H = base.info.height;
  // Lo que cambia: bloques de 8×8 donde cambia al menos un tercio de los pixeles. Pixel por pixel, el ruido del render
  // y el retoque de DOSE agrandaban el recorte hasta la perilla, y al apretar una tecla DOSE volvía a la versión sin retocar.
  const box = (bufs) => {
    if (!bufs.length) return null;
    const B = 8, bw = Math.ceil(W / B), bh = Math.ceil(H / B), hits = new Uint16Array(bw * bh);
    for (const b of bufs) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (Math.abs(b[i] - base.data[i]) + Math.abs(b[i + 1] - base.data[i + 1]) + Math.abs(b[i + 2] - base.data[i + 2]) > 36) hits[((y / B) | 0) * bw + ((x / B) | 0)]++;
    }
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
      if (hits[by * bw + bx] < (B * B * bufs.length) / 3) continue;
      x0 = Math.min(x0, bx * B); y0 = Math.min(y0, by * B); x1 = Math.max(x1, bx * B + B - 1); y1 = Math.max(y1, by * B + B - 1);
    }
    if (x1 < 0) return null;
    x0 = Math.max(0, x0 - PAD); y0 = Math.max(0, y0 - PAD); x1 = Math.min(W - 1, x1 + PAD); y1 = Math.min(H - 1, y1 + PAD);
    return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  };
  const patch = async (buf, [x, y, w, h], name) => {
    const out = Buffer.alloc(w * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const s = ((y + j) * W + x + i) * 4, d = (j * w + i) * 4;
      const e = Math.min(1, Math.min(i, j, w - 1 - i, h - 1 - j) / FEATHER);
      out[d] = buf[s]; out[d + 1] = buf[s + 1]; out[d + 2] = buf[s + 2]; out[d + 3] = Math.round(buf[s + 3] * e);
    }
    await sharp(out, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile(path.join(dest, name + '.webp'));
  };
  const dest = path.join(OUT, 'press');
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  const rects = {};
  for (const k of ['key-1', 'key-2', 'key-3', 'push', 'mode']) {
    if (!fs.existsSync(path.join(src, k + '.png'))) continue;
    const b = (await raw(k)).data;
    const r = box([b]);
    if (!r) { console.log(k + ': no cambia'); continue; }
    await patch(b, r, k);
    rects[k] = r;
  }
  const knobs = fs.readdirSync(src).filter((f) => /^knob-\d\d\.png$/.test(f)).sort().map((f) => f.slice(0, -4));
  const kb = await Promise.all(knobs.map(async (k) => (await raw(k)).data));
  const kr = box(kb.slice(1));
  if (kr) { await Promise.all(kb.map((b, i) => patch(b, kr, knobs[i]))); rects.knob = kr; }
  await sharp(path.join(src, BASE + '.png')).resize(W).webp({ quality: 86, alphaQuality: 75, effort: 6 }).toFile(path.join(OUT, 'still', 'display.webp'));
  const f = path.join(OUT, 'frames.json');
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  const frac = ([x, y, w, h]) => [x / W, y / H, w / W, h / H].map((v) => +v.toFixed(5));
  j.press = { rects: Object.fromEntries(Object.entries(rects).map(([k, r]) => [k, frac(r)])), knobN: knobs.length, knobStep: Number(process.argv[4] || 1.5) }; // grados entre cuadros de la perilla (CU_KNOB_DEG)
  fs.writeFileSync(f, JSON.stringify(j));
  console.log('press:', Object.keys(rects).join(' '), `${kbOf(dest)} KB`);
  bump();
  process.exit(0);
}

if (process.argv[2] === '--keys') {
  // Planos 4K (MODE = "keys", CU_WIDTH=3840) → assets/frames/still/<plano>.webp de 2880: la web los muestra
  // cuando el scroll se frena en cada plano, para que se lean las marcas chicas del producto.
  const src = path.resolve(process.argv[3]);
  const dest = path.join(OUT, 'still');
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.png') && fs.statSync(path.join(src, f)).size > 0)) {
    await sharp(path.join(src, f)).resize(2880).webp({ quality: 86, alphaQuality: 75, effort: 6 }).toFile(path.join(dest, f.replace('.png', '.webp')));
  }
  console.log(`still: ${kbOf(dest)} KB`);
  bump();
  process.exit(0);
}

if (process.argv[2] === '--anchors') {
  // Solo las posiciones de las piezas (tools/dev/frames.html → renderAll({ images: false })), sin volver a convertir los cuadros.
  const src = path.join(ROOT, 'tools/dev/shots/frames/frames.json'), dst = path.join(OUT, 'frames.json');
  fs.writeFileSync(dst, JSON.stringify({ ...JSON.parse(fs.readFileSync(dst, 'utf8')), ...JSON.parse(fs.readFileSync(src, 'utf8')) }));
  bump();
  process.exit(0);
}

// --some <carpeta>: solo los cuadros que hay en esa carpeta (por ejemplo, un tramo renderizado de nuevo), sin borrar el resto.
const SOME = process.argv[2] === '--some';
const SRC = path.resolve((SOME ? process.argv[3] : process.argv[2]) || path.join(ROOT, 'tools/dev/shots/frames'));
// Los cuadros vacíos (0 bytes) no se renderizan ni se usan: el tramo de la franja entre atrás y abajo.
const files = fs.readdirSync(SRC).filter((f) => /^f\d{3}\.png$/.test(f) && fs.statSync(path.join(SRC, f)).size > 0).sort();
if (!SOME && !files.includes('f000.png')) { console.error('No encuentro f000.png en ' + SRC); process.exit(1); }

for (const s of [...SIZES, HD]) {
  const dir = path.join(OUT, String(s));
  if (!SOME) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}
// De a 8 en paralelo.
for (let i = 0; i < files.length; i += 8) {
  await Promise.all(files.slice(i, i + 8).flatMap((f) =>
    [...SIZES.map((s) => save(path.join(SRC, f), s, path.join(OUT, String(s), f.replace('.png', '.webp')))), saveAvif(path.join(SRC, f), path.join(OUT, '1600', f.replace('.png', '.avif'))), saveAvif(path.join(SRC, f), path.join(OUT, String(HD), f.replace('.png', '.avif')), HD)]));
}

// Posiciones de las piezas en cada cuadro (las genera tools/dev/frames.html con las mismas cámaras).
const json = path.join(ROOT, 'tools/dev/shots/frames/frames.json');
// Se mezcla con el que ya está: quedan press, power y los demás datos que agregan los otros modos.
if (fs.existsSync(json)) {
  const dst = path.join(OUT, 'frames.json');
  const old = fs.existsSync(dst) ? JSON.parse(fs.readFileSync(dst, 'utf8')) : {};
  fs.writeFileSync(dst, JSON.stringify({ ...old, ...JSON.parse(fs.readFileSync(json, 'utf8')) }));
}
bump();

console.log(`${files.length} cuadros → assets/frames/` + [...SIZES, HD].map((s) => `${s}: ${kbOf(path.join(OUT, String(s)))} KB`).join(' · '));
