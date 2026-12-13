// Solo desarrollo: renderiza los cuadros provisorios del recorrido con three.js y guarda
// la posición de cada pieza en cada cuadro (assets/frames/frames.json). Los cuadros de KeyShot
// usan las mismas cámaras, así que el JSON sirve para los dos.
import * as THREE from 'three';
import { createScene } from '../scene.js';
import { ORDER, FPT, FRAMES, ASPECT, MACROS, cameraAt, cameraOf, frameP, COLORS } from '../views.js';

const W = +new URLSearchParams(location.search).get('w') || 1920;
const H = Math.round(W / ASPECT);
const canvas = document.querySelector('canvas');
const S = await createScene(canvas, { screenOff: true, pixelRatio: 1 });
S.resize(W, H);

const names = Object.keys(S.anchors);
const ray = new THREE.Raycaster();
const v = new THREE.Vector3();
const r4 = (x) => Math.round(x * 10000) / 10000;

function setCam(p) {
  const c = typeof p === 'object' ? cameraOf(p) : cameraAt(p);
  S.camera.fov = c.fov;
  S.camera.aspect = W / H;
  S.camera.updateProjectionMatrix();
  S.camera.position.set(...c.pos);
  S.camera.lookAt(new THREE.Vector3(...c.target));
  S.camera.updateMatrixWorld();
}
// El fondo pasa por el tono de color del render: se corrige hasta que la esquina dé #f4f4f2.
{
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const want = [244, 244, 242];
  const bg = S.scene.background;
  setCam(0);
  for (let k = 0; k < 6; k++) {
    S.render();
    probe.drawImage(canvas, 3, 3, 1, 1, 0, 0, 1, 1);
    const px = probe.getImageData(0, 0, 1, 1).data;
    const lin = (v) => Math.pow(v / 255, 2.2);
    bg.r += lin(want[0]) - lin(px[0]); bg.g += lin(want[1]) - lin(px[1]); bg.b += lin(want[2]) - lin(px[2]);
    window.__bg = [...px.slice(0, 3)];
  }
}
const proj = (p) => { v.copy(p).project(S.camera); return [r4(v.x * 0.5 + 0.5), r4(-v.y * 0.5 + 0.5)]; };

function meta() {
  const a = {};
  for (const n of names) a[n] = proj(S.anchors[n]);
  const q = [[0, 0], [1, 0], [1, 1], [0, 1]].flatMap(([u, w]) => proj(S.displayPoint(u, w)));
  const c = S.displayPoint(0.5, 0.5);
  const toCam = S.camera.position.clone().sub(c);
  const dist = toCam.length();
  const facing = toCam.normalize().dot(S.screenNormal);
  ray.set(S.camera.position, c.clone().sub(S.camera.position).normalize());
  const hit = ray.intersectObject(S.model, true)[0];
  const occluded = hit && hit.distance < dist - 0.003 && hit.object.name !== 'display';
  return { a, q, v: occluded ? 0 : r4(Math.min(1, Math.max(0, (facing - 0.05) * 5))) };
}

async function save(name, ext = 'png', body) {
  if (!body) body = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  await fetch(`/__shot?name=frames/${name}&ext=${ext}`, { method: 'POST', body });
}

window.preview = (p) => { setCam(p); S.render(); return meta(); };
// Una imagen de cada plano, para componer: tools/dev/shots/frames/k-<plano>.png
window.S = S; // solo desarrollo: para inspeccionar el modelo
window.anchors = () => Object.fromEntries(names.map((n) => [n, S.anchors[n].toArray().map(r4)]));
window.macros = async () => { for (const [n, v] of Object.entries(MACROS)) { setCam(v); S.render(); await save(n); } return 'ok'; };
window.keys = async () => { for (let i = 0; i < ORDER.length; i++) { setCam(i); S.render(); await save('k-' + ORDER[i]); } return 'ok'; };

window.renderAll = async ({ images = true } = {}) => {
  const out = { fpt: FPT, frames: FRAMES, order: ORDER, aspect: +ASPECT.toFixed(4), anchors: {}, quad: [], vis: [] };
  for (const n of names) out.anchors[n] = [];
  for (let f = 0; f < FRAMES; f++) {
    setCam(frameP(f));
    S.render();
    const m = meta();
    for (const n of names) out.anchors[n].push(...m.a[n]);
    out.quad.push(...m.q);
    out.vis.push(m.v);
    if (images) await save('f' + String(f).padStart(3, '0'));
    document.title = `${f + 1}/${FRAMES}`;
  }
  await save('frames', 'json', JSON.stringify(out));
  return 'ok';
};

window.renderColors = async () => {
  setCam(ORDER.indexOf('colors'));
  for (const c of COLORS) {
    S.setColor(c.slug, true);
    S.render();
    await save('c-' + c.slug);
  }
  S.setColor('white', true);
  return 'ok';
};

document.body.dataset.ready = '1';
