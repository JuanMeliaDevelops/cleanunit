// Recorrido por scroll con cuadros renderizados (KeyShot, o los provisorios de three.js):
// el scroll elige el cuadro, las flechas salen de la posición guardada de cada pieza,
// y el video de la interfaz se apoya sobre el display. Las teclas disparan cada animación.
import { VIEWS, FPT, CALLOUTS, HOTSPOTS } from './views.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const isMobile = () => innerWidth < 760;

const stage = $('.stage');
const box = $('.box');
const canvas = $('.box canvas');
const g = canvas.getContext('2d');
const svg = $('.box .callouts svg');
const labelsEl = $('.box .callouts .labels');
const disp = $('.box .disp');
const idle = $('.disp .idle');
const action = $('.disp .action');
const statusEl = $('.box .status');
const steps = $$('.step[data-view]');
const stepView = steps.map((s) => s.dataset.view);
const kOf = (v) => stepView.indexOf(v);

let D = null; // assets/frames/frames.json
let size = 800;
const imgs = [];
const colorImgs = {};
let dirty = true;
let stageVisible = true;
let lastP = 0;

// ---------- Cuadros ----------
function loadFrames() {
  size = box.clientWidth * Math.min(devicePixelRatio, 2) > 900 ? 1400 : 800;
  const n = D.frames;
  // Primero las vistas, después el resto, de cerca a lejos del punto actual.
  const cur = Math.round(lastP * FPT);
  const order = [...Array(n).keys()].sort((a, b) => (b % FPT === 0) - (a % FPT === 0) || Math.abs(a - cur) - Math.abs(b - cur));
  let i = 0;
  const next = () => {
    if (i >= order.length) return;
    const f = order[i++];
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => { imgs[f] = im; if (Math.abs(f - lastP * FPT) < FPT) dirty = true; next(); };
    im.onerror = next;
    im.src = `/assets/frames/${size}/f${String(f).padStart(3, '0')}.webp`;
  };
  for (let k = 0; k < 6; k++) next();
}
function nearest(f) {
  for (let d = 0; d < D.frames; d++) {
    if (imgs[f - d]) return imgs[f - d];
    if (imgs[f + d]) return imgs[f + d];
  }
  return null;
}

// ---------- Progreso ----------
function progress() {
  const mid = innerHeight * 0.5;
  let idx = 0;
  for (let i = 0; i < steps.length; i++) {
    const r = steps[i].getBoundingClientRect();
    if (r.top + r.height / 2 <= mid) idx = i;
  }
  const a = steps[idx].getBoundingClientRect();
  const b = steps[idx + 1]?.getBoundingClientRect();
  if (!b) return idx;
  const ca = a.top + a.height / 2, cb = b.top + b.height / 2;
  const t = clamp((mid - ca) / (cb - ca));
  const hold = 0.2; // se queda quieto en cada vista; los cuadros ya traen la aceleración
  return idx + clamp((t - hold) / (1 - 2 * hold));
}

// ---------- Ubicación del cuadro en pantalla ----------
function placeBox(p) {
  const W = innerWidth, H = innerHeight;
  const i = Math.min(Math.floor(p), steps.length - 2), t = ease(p - i);
  const A = VIEWS[stepView[i]], B = VIEWS[stepView[i + 1]];
  let s, x, y;
  if (isMobile()) {
    s = Math.min(W, H * 0.56);
    const top = (v) => (v === 'hero' ? Math.min(210, H * 0.25) : 52);
    x = (W - s) / 2;
    y = lerp(top(stepView[i]), top(stepView[i + 1]), t);
  } else {
    const base = Math.min(H * 0.94, W * 0.58);
    s = base * lerp(A.box[2], B.box[2], t);
    const room = W / 2 - s / 2 - Math.max(24, W * 0.03);
    x = W / 2 + lerp(A.box[0], B.box[0], t) * room - s / 2;
    y = H / 2 + lerp(A.box[1], B.box[1], t) * H - s / 2;
  }
  box.style.width = box.style.height = s + 'px';
  box.style.transform = `translate(${x}px, ${y}px)`;
  return s;
}

// ---------- Flechas ----------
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
    callouts.push({ ...c, k: kOf(view), label, path, dots });
  }
}
const anchorAt = (name, f, s) => [D.anchors[name][f * 2] * s, D.anchors[name][f * 2 + 1] * s];

function drawCallouts(p, f, s) {
  svg.setAttribute('viewBox', `0 0 ${s} ${s}`);
  for (const c of callouts) {
    const o = clamp(1 - Math.abs(p - c.k) * 5);
    c.label.style.opacity = o;
    c.path.style.opacity = o;
    c.dots.forEach((d) => (d.style.opacity = o));
    if (o <= 0) continue;
    const pts = c.from.map((n) => anchorAt(n, f, s));
    const lw = c.label.offsetWidth, lh = c.label.offsetHeight;
    // La etiqueta no se sale del cuadro.
    const lx = clamp(c.to[0] * s, lw / 2 + 2, s - lw / 2 - 2), ly = clamp(c.to[1] * s, lh / 2 + 2, s - lh / 2 - 2);
    const leftOfAnchor = lx < pts[0][0];
    const gap = 8;
    const ex = leftOfAnchor ? lx + lw / 2 + gap : lx - lw / 2 - gap;
    c.label.style.transform = `translate(${lx - lw / 2}px, ${ly - lh / 2}px)`;
    let d = '';
    if (pts.length > 1) {
      const xs = pts.map((q) => q[0]);
      d += `M${ex},${ly} H${leftOfAnchor ? Math.max(...xs) : Math.min(...xs)}`;
      for (const [x, y] of pts) d += ` M${x},${ly} V${y}`;
    } else {
      const [x, y] = pts[0];
      d = Math.abs(y - ly) < 2 ? `M${ex},${ly} H${x}` : `M${ex},${ly} H${x} V${y}`;
    }
    c.path.setAttribute('d', d);
    c.dots.forEach((dot, i) => { dot.setAttribute('cx', pts[i][0]); dot.setAttribute('cy', pts[i][1]); });
  }
}

// ---------- Display: video apoyado sobre el vidrio ----------
// Lleva el rectángulo del video (830×300) a las 4 esquinas del display en el cuadro.
function quadMatrix(q, w, h) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  const G = (dx3 * dy2 - dx2 * dy3) / det, Hh = (dx1 * dy3 - dx3 * dy1) / det;
  const a = x1 - x0 + G * x1, b = x3 - x0 + Hh * x3, c = x0, d = y1 - y0 + G * y1, e = y3 - y0 + Hh * y3, f = y0;
  return `matrix3d(${a / w},${d / w},0,${G / w},${b / h},${e / h},0,${Hh / h},0,0,1,0,${c},${f},0,1)`;
}
let playing = null;
function placeDisplay(f, s) {
  const q = D.quad.slice(f * 8, f * 8 + 8).map((v) => v * s);
  disp.style.transform = quadMatrix(q, 830, 300);
  const vis = D.vis[f];
  disp.style.opacity = vis;
  const want = vis > 0 && stageVisible;
  const v = playing ? action : idle;
  if (want && v.paused) v.play().catch(() => {});
  if (!want && !v.paused) v.pause();
}
// La animación de reposo salta la intro del logo.
idle.addEventListener('loadedmetadata', () => { idle.currentTime = 6.8; });
idle.addEventListener('timeupdate', () => { if (idle.currentTime < 6.8) idle.currentTime = 6.8; });

// ---------- Teclas: cada acción muestra su animación y arriba se lee qué pasa ----------
const READY = 'READY · GEL 2 · DOSE MEDIUM';
const CLIPS = {
  power: [[0, 'POWER ON'], [2.4, 'HELLO.']],
  dose: [[0, 'DOSE → SHORT'], [3, 'DOSE → MEDIUM'], [6, 'DOSE → FULL'], [9, 'DOSE → MANUAL']],
  gel: [[0, 'GEL 2 · ORANGE'], [2.4, 'GEL 1 · BLUE'], [5.4, 'GEL 3 · PINK']],
  push: [[0, 'PUSH'], [0.6, 'DISPENSING · MEDIUM DOSE'], [14.2, 'DONE. MOO!']],
  empty: [[0, 'GEL 1 · LOW'], [2.2, 'GEL 1 · EMPTY'], [11, 'TURN THE WHEEL · SWAP THE CAPSULE']],
};
const setStatus = (t) => { statusEl.querySelector('b').textContent = t; };
function act(name) {
  playing = name;
  action.src = `/assets/video/clips/${name}.mp4`;
  action.play().catch(() => {});
  idle.pause();
  disp.classList.add('acting');
  box.classList.add('live');
  $$('[data-act]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.act === name));
  setStatus(CLIPS[name][0][1]);
  dirty = true;
}
action.addEventListener('timeupdate', () => {
  if (!playing) return;
  const cue = CLIPS[playing].filter(([t]) => action.currentTime >= t).pop();
  if (cue) setStatus(cue[1]);
});
action.addEventListener('ended', () => {
  playing = null;
  disp.classList.remove('acting');
  $$('[data-act]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  setTimeout(() => { if (!playing) { setStatus(READY); box.classList.remove('live'); dirty = true; } }, 1400);
  idle.play().catch(() => {});
});
$$('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act)));

const hotspots = HOTSPOTS.map((h) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'hot';
  b.setAttribute('aria-label', h.label);
  b.addEventListener('click', () => act(h.action));
  $('.box .hots').appendChild(b);
  return { ...h, b };
});
function placeHotspots(p, f, s) {
  const o = Math.max(clamp(1 - Math.abs(p - kOf('panel')) * 5), clamp(1 - Math.abs(p - kOf('display')) * 5));
  for (const h of hotspots) {
    const [x, y] = anchorAt(h.anchor, f, s);
    h.b.style.transform = `translate(${x}px, ${y}px)`;
    h.b.style.opacity = o;
    h.b.tabIndex = o > 0.5 ? 0 : -1;
    h.b.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
  }
  statusEl.style.opacity = Math.max(o, playing ? clamp(1 - Math.abs(p - kOf('display')) * 1.2) : 0);
}

// ---------- Colores ----------
let color = 'white';
let colorAlpha = 0;
let shownColor = null;
$$('[data-color]').forEach((b) =>
  b.addEventListener('click', () => {
    $$('[data-color]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    color = b.dataset.color;
    if (color !== 'white' && !(color in colorImgs)) {
      const c = color;
      colorImgs[c] = null;
      const im = new Image();
      im.onload = () => { colorImgs[c] = im; dirty = true; };
      im.src = `/assets/frames/${size}/c-${c}.webp`;
    }
    dirty = true;
  })
);

// ---------- Dibujo ----------
function draw(p, f, s) {
  const px = Math.round(s * Math.min(devicePixelRatio, 2));
  if (canvas.width !== px) canvas.width = canvas.height = px;
  const im = nearest(f);
  if (!im) return true;
  g.drawImage(im, 0, 0, px, px);
  stage.classList.add('drawn');
  // Foto del color elegido encima de la vista de colores (con fundido).
  const want = color !== 'white' && Math.abs(p - kOf('colors')) < 0.35 && colorImgs[color] ? color : null;
  if (want) shownColor = want;
  const target = want ? 1 : 0;
  colorAlpha = lerp(colorAlpha, target, 0.18);
  if (Math.abs(colorAlpha - target) < 0.01) colorAlpha = target;
  if (shownColor && colorAlpha > 0) {
    g.globalAlpha = colorAlpha;
    g.drawImage(colorImgs[shownColor], 0, 0, px, px);
    g.globalAlpha = 1;
  }
  return colorAlpha !== target;
}

function update() {
  const p = progress();
  lastP = p;
  const f = clamp(Math.round(p * FPT), 0, D.frames - 1);
  const s = placeBox(p);
  const animating = draw(p, f, s);
  drawCallouts(p, f, s);
  placeDisplay(f, s);
  placeHotspots(p, f, s);
  return animating;
}
function frame() {
  requestAnimationFrame(frame);
  if (!D || !dirty) return;
  dirty = update();
}

new IntersectionObserver(([e]) => { stageVisible = e.isIntersecting; dirty = true; }).observe($('.tour'));
addEventListener('scroll', () => (dirty = true), { passive: true });
addEventListener('resize', () => (dirty = true));

(async () => {
  try {
    await document.fonts.load('300 40px "Inter Tight"').catch(() => {});
    D = await (await fetch('/assets/frames/frames.json')).json();
    lastP = progress();
    placeBox(lastP);
    loadFrames();
    setStatus(READY);
    stage.classList.add('ready');
    if (location.search.includes('debug')) window.__cu = { update, D, imgs, act, goto: (i) => steps[i].scrollIntoView({ block: 'center' }) };
    requestAnimationFrame(frame);
  } catch (err) {
    console.error(err);
    stage.classList.add('fallback');
  }
})();

// Video completo: se baja recién al tocar play.
const full = $('.film video');
$('.film .play')?.addEventListener('click', (e) => {
  if (!full.src) full.src = full.dataset.src;
  e.currentTarget.hidden = true;
  full.controls = true;
  full.play();
});
