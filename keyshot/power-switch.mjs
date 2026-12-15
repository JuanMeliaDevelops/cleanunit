// Llave de encendido nueva (atrás, 03): genera las mallas OBJ que reemplazan a la pieza "Power button" del modelo.
// La pieza original es un solo bloque naranja: al correrla se veía el agujero del corte. La nueva tiene tres partes:
//   power-knob.obj  perilla naranja (cilindro con borde redondeado) que sobresale de la tapa
//   power-strip.obj tira naranja rebajada dentro del corte; al apagar se corre con la perilla y se mete en la pared
//   power-base.obj  base negra mate en el fondo del corte: es lo que queda a la vista del lado apagado
// Medidas en mm, en las coordenadas de la escena (las de la caja de "Power button": x 88.02–96.52, y 6.51–9.51,
// cara de atrás en z = -50, afuera es z < -50). Visto desde atrás, +x va hacia la izquierda.
// Prendida: perilla a la derecha (x chica) y todo el corte naranja. Apagada (corrida TRAVEL mm en +x, a la
// izquierda en la foto): la perilla sola sobre la base negra; la tira entra en la pared.
//   node keyshot/power-switch.mjs <carpeta de salida>
import fs from 'fs';
import path from 'path';

export const SLOT = { x0: 88.02, x1: 96.52, y0: 6.51, y1: 9.51, face: -50 };
export const TRAVEL = 5.5;
export const STRIP_EXTRA = 0; // con 0.6 la tira terminaba debajo de la perilla y esta parecía flotar
const yc = (SLOT.y0 + SLOT.y1) / 2;
const R = 1.45, TOP = -51.8, FILLET = 0.35, SEAT = -49.6, SEG = 72;
const KX = SLOT.x0 + 1.5; // centro de la perilla prendida

function writeObj(file, name, verts, norms, faces) {
  const lines = [`# ${name}`, `o ${name}`];
  // KeyShot lee el OBJ en metros y la escena está en mm: se escribe en metros (mm / 1000).
  for (const v of verts) lines.push(`v ${v.map((x) => (x / 1000).toFixed(8)).join(' ')}`);
  for (const n of norms) lines.push(`vn ${n.map((x) => x.toFixed(5)).join(' ')}`);
  for (const f of faces) lines.push('f ' + f.map(([v, n]) => `${v + 1}//${n + 1}`).join(' '));
  fs.writeFileSync(file, lines.join('\n') + '\n');
}

// Perilla: perfil (radio, z, normal radial, normal z) girado alrededor del eje z.
function knob() {
  const prof = [];
  prof.push([R, SEAT, 1, 0]);
  prof.push([R, TOP + FILLET, 1, 0]);
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    prof.push([R - FILLET + FILLET * Math.cos(a), TOP + FILLET - FILLET * Math.sin(a), Math.cos(a), -Math.sin(a)]);
  }
  const verts = [], norms = [], faces = [];
  for (let s = 0; s < SEG; s++) {
    const t = (s / SEG) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
    for (const [r, z, nr, nz] of prof) { verts.push([KX + r * c, yc + r * sn, z]); norms.push([nr * c, nr * sn, nz]); }
  }
  const P = prof.length;
  for (let s = 0; s < SEG; s++) {
    const a = s * P, b = ((s + 1) % SEG) * P;
    for (let k = 0; k < P - 1; k++) faces.push([[a + k, a + k], [b + k, b + k], [b + k + 1, b + k + 1], [a + k + 1, a + k + 1]]);
  }
  // Tapa de arriba (plana, normal hacia afuera: -z) y de abajo.
  const top = verts.length, nTop = norms.length;
  verts.push([KX, yc, TOP]); norms.push([0, 0, -1]);
  const ring = [];
  for (let s = 0; s < SEG; s++) { const t = (s / SEG) * Math.PI * 2; ring.push(verts.length); verts.push([KX + (R - FILLET) * Math.cos(t), yc + (R - FILLET) * Math.sin(t), TOP]); norms.push([0, 0, -1]); }
  for (let s = 0; s < SEG; s++) faces.push([[top, nTop], [ring[(s + 1) % SEG], ring[(s + 1) % SEG]], [ring[s], ring[s]]]);
  const bot = verts.length;
  verts.push([KX, yc, SEAT]); norms.push([0, 0, 1]);
  const ring2 = [];
  for (let s = 0; s < SEG; s++) { const t = (s / SEG) * Math.PI * 2; ring2.push(verts.length); verts.push([KX + R * Math.cos(t), yc + R * Math.sin(t), SEAT]); norms.push([0, 0, 1]); }
  for (let s = 0; s < SEG; s++) faces.push([[bot, bot], [ring2[s], ring2[s]], [ring2[(s + 1) % SEG], ring2[(s + 1) % SEG]]]);
  return { verts, norms, faces };
}

// Caja con normales por cara.
function box(x0, x1, y0, y1, z0, z1) {
  const verts = [], norms = [], faces = [];
  const quad = (pts, n) => { const i = verts.length; pts.forEach((p) => { verts.push(p); norms.push(n); }); faces.push([0, 1, 2, 3].map((k) => [i + k, i + k])); };
  quad([[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], [0, 0, -1]);
  quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
  quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
  quad([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0]);
  quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
  quad([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0]);
  return { verts, norms, faces };
}

{
  const out = path.resolve(process.argv[2] || '.');
  fs.mkdirSync(out, { recursive: true });
  const k = knob();
  writeObj(path.join(out, 'power-knob.obj'), 'power-knob', k.verts, k.norms, k.faces);
  // Tira: más alta que el corte (las paredes la recortan). En cada punta entra 0.3 mm en la pared (prendida no queda
  // raya negra); al apagar corre con la perilla (STRIP_EXTRA) y la perilla queda parada entera sobre ella. No es más
  // larga: al correrse se metería en el puerto USB de al lado y se vería por su abertura.
  const s = box(SLOT.x0 - 0.3, SLOT.x1 + 0.3, SLOT.y0 - 0.25, SLOT.y1 + 0.25, SLOT.face + 0.06, SEAT);
  writeObj(path.join(out, 'power-strip.obj'), 'power-strip', s.verts, s.norms, s.faces);
  const b = box(SLOT.x0 - 0.6, SLOT.x1 + 0.6, SLOT.y0 - 0.5, SLOT.y1 + 0.5, SEAT + 0.02, SEAT + 0.25);
  writeObj(path.join(out, 'power-base.obj'), 'power-base', b.verts, b.norms, b.faces);
  console.log('power-knob/strip/base.obj →', out);
}
