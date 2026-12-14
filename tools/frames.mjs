// Pasa los cuadros del recorrido (f000.png …) a webp livianos para la web.
// Los cuadros de KeyShot salen con fondo transparente: la web pone detrás el fondo oscuro y el charco de luz,
// así que acá se mantiene la transparencia (la sombra de contacto queda en el canal alfa).
// La transparencia se comprime con pérdida (alphaQuality): sin eso, el ruido de la sombra triplica el peso.
//   node tools/frames.mjs "C:/Users/.../Desktop/cleanunit_frames/v2"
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
  // Cada PNG → <nombre>.webp (1600), <nombre>-960.webp y <nombre>-full.webp (ancho original, para verla en grande).
  const [src, dest] = [path.resolve(process.argv[3]), path.join(ROOT, process.argv[4] || 'assets/img')];
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.png'))) {
    const name = f.replace(/\.png$/, '');
    await save(path.join(src, f), SIZES[0], path.join(dest, name + '.webp'));
    await save(path.join(src, f), SIZES[1], path.join(dest, name + '-960.webp'));
    await sharp(path.join(src, f)).webp({ quality: 84, alphaQuality: 75, effort: 6 }).toFile(path.join(dest, name + '-full.webp'));
    console.log(name);
  }
  process.exit(0);
}

if (process.argv[2] === '--eject') {
  // Rueda y cápsulas (MODE = "eject"): <vista>-c<n>-NN.png → assets/frames/eject/{1600,960}/.
  // Antes se borran los cuadros viejos (c<n>-eNN) para no dejar archivos sueltos.
  const src = path.resolve(process.argv[3]);
  const files = fs.readdirSync(src).filter((f) => /^(side|back)-c\d-\d+\.png$/.test(f) && fs.statSync(path.join(src, f)).size > 0);
  for (const s of SIZES) {
    const dir = path.join(ROOT, 'assets/frames/eject', String(s));
    fs.mkdirSync(dir, { recursive: true });
    for (const old of fs.readdirSync(dir)) if (/^c\d-e\d+\.webp$/.test(old)) fs.unlinkSync(path.join(dir, old));
  }
  await Promise.all(files.map((f) => Promise.all(SIZES.map((s) => save(path.join(src, f), s, path.join(ROOT, 'assets/frames/eject', String(s), f.replace('.png', '.webp')))))));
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

const SRC = path.resolve(process.argv[2] || path.join(ROOT, 'tools/dev/shots/frames'));
const files = fs.readdirSync(SRC).filter((f) => /^f\d{3}\.png$/.test(f)).sort();
if (!files.includes('f000.png')) { console.error('No encuentro f000.png en ' + SRC); process.exit(1); }

for (const s of SIZES) {
  const dir = path.join(OUT, String(s));
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}
// De a 8 en paralelo.
for (let i = 0; i < files.length; i += 8) {
  await Promise.all(files.slice(i, i + 8).flatMap((f) =>
    SIZES.map((s) => save(path.join(SRC, f), s, path.join(OUT, String(s), f.replace('.png', '.webp'))))));
}

// Posiciones de las piezas en cada cuadro (las genera tools/dev/frames.html con las mismas cámaras).
const json = path.join(ROOT, 'tools/dev/shots/frames/frames.json');
if (fs.existsSync(json)) fs.copyFileSync(json, path.join(OUT, 'frames.json'));
bump();

console.log(`${files.length} cuadros → assets/frames/` + SIZES.map((s) => `${s}: ${kbOf(path.join(OUT, String(s)))} KB`).join(' · '));
