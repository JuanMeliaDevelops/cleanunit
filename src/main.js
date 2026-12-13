// Recorrido por scroll: la cámara pasa por las vistas del producto y aparecen las flechas de cada paso.
import * as THREE from 'three';
import { createScene } from './scene.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Vistas: az = giro alrededor del producto (0 = frente, 90 = lado de la rueda, 180 = atrás),
// el = altura en grados, d = distancia (m), t = punto al que mira, shift = corre el producto en pantalla (-1..1).
const VIEWS = {
  hero:    { az: -28, el: 22, d: 0.92, t: [0, 0.172, 0], shift: 0, w: 0.24 },
  touch:   { az: -8,  el: 10, d: 0.74, t: [0, 0.117, 0], shift: 0.3, w: 0.2 },
  back:    { az: 205, el: 16, d: 0.74, t: [0, 0.115, -0.01], shift: -0.28, w: 0.2 },
  side:    { az: 92,  el: 8,  d: 0.66, t: [0, 0.125, 0], shift: 0.26, w: 0.19 },
  under:   { az: 28,  el: -2, d: 0.56, t: [0, 0.105, 0.005], shift: -0.24, w: 0.2 },
  panel:   { az: 4,   el: 46, d: 0.42, t: [0.004, 0.198, 0.03], shift: 0.14, w: 0.19 },
  display: { az: 0,   el: 66, d: 0.29, t: [-0.007, 0.214, -0.004], shift: 0, w: 0.17 },
  colors:  { az: -34, el: 18, d: 0.8,  t: [0, 0.122, 0], shift: 0.28, w: 0.22 },
};

// Flechas de cada paso. to: punto de la etiqueta en la pantalla (fracción del ancho/alto).
// Las líneas salen del punto del producto en ángulo recto, como en la lámina.
const CALLOUTS = {
  back: [
    { text: 'GEL CAPSULES', from: ['capsule1', 'capsule2', 'capsule3'], to: [0.62, 0.2], mto: [0.5, 0.12] },
    { text: 'USB-C', from: ['usb'], to: [0.2, 0.78], mto: [0.18, 0.66] },
    { text: 'POWER SWITCH', from: ['power'], to: [0.66, 0.86], mto: [0.74, 0.7] },
  ],
  side: [{ text: 'CAPSULE EJECTION WHEEL', from: ['wheel'], to: [0.12, 0.2], mto: [0.5, 0.12] }],
  under: [
    { text: 'GEL DISPENSER', from: ['nozzle'], to: [0.8, 0.26], mto: [0.66, 0.14] },
    { text: 'MICROFIBER MAT', from: ['mat'], to: [0.8, 0.8], mto: [0.6, 0.66] },
  ],
  panel: [
    { text: 'DOSE', from: ['dose'], to: [0.25, 0.8], mto: [0.14, 0.16] },
    { text: 'GEL SELECT 1 · 2 · 3', from: ['key1', 'key2', 'key3'], to: [0.42, 0.86], mto: [0.3, 0.64] },
    { text: 'MODE', from: ['mode'], to: [0.9, 0.42], mto: [0.86, 0.16] },
    { text: 'PUSH', from: ['push'], to: [0.9, 0.62], mto: [0.86, 0.6] },
  ],
  display: [
    { text: 'STATUS LED INDICATOR', from: ['led'], to: [0.14, 0.16], mto: [0.26, 0.2], pill: true },
    { text: 'DOSE REGULATOR', from: ['doseBar'], to: [0.12, 0.62], mto: [0.22, 0.83], pill: true },
    { text: 'DISPENSE ANIMATION', from: ['moo'], to: [0.42, 0.16], mto: [0.5, 0.28], pill: true },
    { text: 'SELECTED GEL', from: ['gel'], to: [0.86, 0.16], mto: [0.78, 0.2], pill: true },
    { text: 'EMPTY GEL INDICATOR', from: ['empty'], to: [0.88, 0.6], mto: [0.5, 0.89], pill: true, small: true },
    { text: 'GEL LEVEL INDICATOR', from: ['level'], to: [0.88, 0.68], mto: [0.79, 0.83], pill: true, small: true },
  ],
};

const stageEl = $('.stage');
const canvas = $('#product');
const svg = $('.callouts svg');
const labelsEl = $('.callouts .labels');
const steps = $$('.step[data-view]');
const isMobile = () => innerWidth < 760;

let S = null;
let dirty = true;

// Etiquetas y líneas (se crean una vez y se mueven en cada cuadro).
const callouts = [];
for (const [view, list] of Object.entries(CALLOUTS)) {
  for (const c of list) {
    const label = document.createElement('span');
    label.className = 'callout' + (c.pill ? ' pill' : '') + (c.small ? ' small' : '');
    label.textContent = c.text;
    labelsEl.appendChild(label);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('class', c.pill ? 'line pill' : 'line');
    svg.appendChild(path);
    const dots = c.from.map(() => {
      const d = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      d.setAttribute('r', c.pill ? 4 : 2.2);
      d.setAttribute('class', c.pill ? 'dot pill' : 'dot');
      svg.appendChild(d);
      return d;
    });
    callouts.push({ ...c, view, label, path, dots });
  }
}

const v3 = new THREE.Vector3();
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
function lerpAngle(a, b, t) {
  let d = ((b - a + 540) % 360) - 180;
  return a + d * t;
}

// Progreso del recorrido: índice fraccionario entre pasos según el scroll.
function progress() {
  const mid = innerHeight * 0.5;
  let idx = 0;
  for (let i = 0; i < steps.length; i++) {
    const r = steps[i].getBoundingClientRect();
    const c = r.top + r.height / 2;
    if (c <= mid) idx = i;
  }
  const a = steps[idx].getBoundingClientRect();
  const b = steps[idx + 1]?.getBoundingClientRect();
  if (!b) return idx;
  const ca = a.top + a.height / 2, cb = b.top + b.height / 2;
  const t = THREE.MathUtils.clamp((mid - ca) / (cb - ca), 0, 1);
  // Se queda quieto en cada vista y transiciona entre medio.
  const hold = 0.22;
  return idx + ease(THREE.MathUtils.clamp((t - hold) / (1 - 2 * hold), 0, 1));
}

function placeCamera(p) {
  const i = Math.floor(p), t = p - i;
  const A = VIEWS[steps[i].dataset.view], B = VIEWS[steps[Math.min(i + 1, steps.length - 1)].dataset.view];
  const az = THREE.MathUtils.degToRad(lerpAngle(A.az, B.az, t));
  const el = THREE.MathUtils.degToRad(lerp(A.el, B.el, t));
  const mobile = isMobile();
  const cam = S.camera;
  // Distancia mínima para que entre el ancho de la vista (en pantallas angostas la cámara se aleja).
  const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * cam.aspect);
  const need = lerp(A.w, B.w, t) / (2 * Math.tan(hfov / 2));
  const d = Math.max(lerp(A.d, B.d, t), need);
  const fit = d / lerp(A.d, B.d, t);
  const tg = new THREE.Vector3(lerp(A.t[0], B.t[0], t), lerp(A.t[1], B.t[1], t), lerp(A.t[2], B.t[2], t));
  if (mobile) tg.y -= 0.012 * fit; // deja aire arriba para el texto
  cam.position.set(tg.x + d * Math.cos(el) * Math.sin(az), tg.y + d * Math.sin(el), tg.z + d * Math.cos(el) * Math.cos(az));
  cam.lookAt(tg);
  const shift = mobile ? 0 : lerp(A.shift, B.shift, t);
  cam.filmOffset = -shift * cam.getFilmWidth() * 0.5;
  cam.updateProjectionMatrix();
}

function project(name) {
  v3.copy(S.anchors[name]).project(S.camera);
  return [(v3.x * 0.5 + 0.5) * innerWidth, (-v3.y * 0.5 + 0.5) * innerHeight];
}

function drawCallouts(p) {
  const W = innerWidth, H = innerHeight, mobile = isMobile();
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  for (const c of callouts) {
    const k = steps.findIndex((s) => s.dataset.view === c.view);
    const o = THREE.MathUtils.clamp(1 - Math.abs(p - k) * 5, 0, 1);
    c.label.style.opacity = o;
    c.path.style.opacity = o;
    c.dots.forEach((d) => (d.style.opacity = o));
    if (o <= 0) continue;
    const [lx, ly] = (mobile ? c.mto : c.to).map((f, i) => f * (i ? H : W));
    const pts = c.from.map(project);
    // La etiqueta se ancla del lado que mira al producto.
    const leftOfAnchor = lx < pts[0][0];
    const lw = c.label.offsetWidth, lh = c.label.offsetHeight;
    const gap = 8;
    const ex = leftOfAnchor ? lx + lw / 2 + gap : lx - lw / 2 - gap; // donde termina la línea, junto a la etiqueta
    c.label.style.transform = `translate(${lx - lw / 2}px, ${ly - lh / 2}px)`;
    // Línea: de la etiqueta en horizontal hasta la columna del punto, y de ahí en vertical (ángulo recto).
    let d = '';
    if (pts.length > 1) {
      // Varias piezas: una barra horizontal a la altura de la etiqueta y bajadas a cada una.
      const xs = pts.map((q) => q[0]);
      const far = leftOfAnchor ? Math.max(...xs) : Math.min(...xs);
      d += `M${ex},${ly} H${far}`;
      for (const [x, y] of pts) d += ` M${x},${ly} V${y}`;
    } else {
      const [x, y] = pts[0];
      d = Math.abs(y - ly) < 2 ? `M${ex},${ly} H${x}` : `M${ex},${ly} H${x} V${y}`;
    }
    c.path.setAttribute('d', d);
    c.dots.forEach((dot, i) => { dot.setAttribute('cx', pts[i][0]); dot.setAttribute('cy', pts[i][1]); });
  }
}

function frame() {
  requestAnimationFrame(frame);
  if (!S) return;
  if (!dirty && !S.animating()) return;
  dirty = false;
  update();
}
function update() {
  const p = progress();
  placeCamera(p);
  const k = steps.findIndex((s) => s.dataset.view === 'display');
  S.setVideo(Math.abs(p - k) < 1.2 && stageVisible);
  S.render();
  drawCallouts(p);
  document.documentElement.style.setProperty('--tour', p.toFixed(3));
}

let stageVisible = true;
new IntersectionObserver(([e]) => { stageVisible = e.isIntersecting; dirty = true; }).observe($('.tour'));

function resize() {
  if (!S) return;
  S.resize(stageEl.clientWidth, stageEl.clientHeight);
  dirty = true;
}
addEventListener('scroll', () => (dirty = true), { passive: true });
addEventListener('resize', resize);

// Colores
$$('[data-color]').forEach((b) =>
  b.addEventListener('click', () => {
    $$('[data-color]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    S?.setColor(b.dataset.color);
    dirty = true;
  })
);

(async () => {
  try {
    await document.fonts.load('300 40px "Inter Tight"');
    S = await createScene(canvas);
    if (location.search.includes('debug')) {
      window.__cu = { S, dirty: () => (dirty = true), update: () => update(),
        shot: async (name) => { update(); const b = await new Promise((r) => S.renderer.domElement.toBlob(r)); await fetch('/__shot?name=' + name, { method: 'POST', body: b }); return 'ok'; } };
    }
    resize();
    stageEl.classList.add('ready');
    requestAnimationFrame(frame);
  } catch (err) {
    console.error(err);
    stageEl.classList.add('fallback');
  }
})();

// Video completo: se baja recién al tocar play.
const full = $('.film video');
$('.film .play')?.addEventListener('click', (e) => {
  const v = full;
  if (!v.src) v.src = v.dataset.src;
  e.currentTarget.hidden = true;
  v.controls = true;
  v.play();
});
