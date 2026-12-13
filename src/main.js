// Recorrido por scroll con cuadros renderizados en KeyShot (fondo transparente, 16:9, a pantalla completa):
// el scroll elige el cuadro, detrás va un charco de luz que sigue al producto, las flechas salen de la posición
// guardada de cada pieza y el video de la interfaz se apoya sobre el display. Las teclas disparan cada animación.
import { VIEWS, ORDER, FPT, ASPECT, CALLOUTS, HOTSPOTS } from './views.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const isMobile = () => innerWidth < 760 || innerWidth / innerHeight < 0.9;

const stage = $('.stage');
const box = $('.box');
const pool = $('.pool');
const canvas = $('.box canvas');
const g = canvas.getContext('2d');
const svg = $('.box .callouts svg');
const labelsEl = $('.box .callouts .labels');
const disp = $('.box .disp');
const idle = $('.disp .idle');
const action = $('.disp .action');
const statusEl = $('.stage .status');
const steps = $$('.step[data-p]');
const stepP = steps.map((s) => +s.dataset.p);
const pOf = (view) => ORDER.indexOf(view);

let D = null; // assets/frames/frames.json
let width = 960;
const imgs = [];
let dirty = true;
let stageVisible = true;
let lastP = 0;
let rect = { x: 0, y: 0, w: 1, h: 1 };

// ---------- Cuadros ----------
function loadFrames() {
  width = rect.w * Math.min(devicePixelRatio, 2) > 1100 ? 1600 : 960;
  const n = D.frames;
  // Primero los planos, después el resto, de cerca a lejos del punto actual.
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
    im.src = `/assets/frames/${width}/f${String(f).padStart(3, '0')}.webp`;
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

// ---------- Progreso: cada texto tiene su punto del recorrido (data-p) ----------
function progress() {
  const mid = innerHeight * 0.5;
  let idx = 0;
  for (let i = 0; i < steps.length; i++) {
    const r = steps[i].getBoundingClientRect();
    if (r.top + r.height / 2 <= mid) idx = i;
  }
  const a = steps[idx].getBoundingClientRect();
  const b = steps[idx + 1]?.getBoundingClientRect();
  if (!b) return stepP[idx];
  const ca = a.top + a.height / 2, cb = b.top + b.height / 2;
  const t = clamp((mid - ca) / (cb - ca));
  const hold = 0.18; // se queda quieto en cada plano; los cuadros ya traen la aceleración
  return lerp(stepP[idx], stepP[idx + 1], clamp((t - hold) / (1 - 2 * hold)));
}
const viewLerp = (p, key) => {
  const i = Math.min(Math.floor(p), ORDER.length - 2), t = ease(clamp(p - i));
  const A = VIEWS[ORDER[i]][key], B = VIEWS[ORDER[i + 1]][key];
  return Array.isArray(A) ? A.map((v, k) => lerp(v, B[k], t)) : lerp(A, B, t);
};

// ---------- Dónde va el cuadro: cubre la pantalla; en el celular, franja de arriba centrada en el producto ----------
function placeBox(p) {
  const W = innerWidth, H = innerHeight;
  let w, h, x, y;
  if (isMobile()) {
    h = Math.max(H * 0.62, W / ASPECT);
    w = h * ASPECT;
    x = clamp(W / 2 - viewLerp(p, 'fx') * w, W - w, 0);
    y = Math.max(44, H * 0.04);
  } else {
    w = Math.max(W, H * ASPECT);
    h = w / ASPECT;
    x = (W - w) / 2;
    y = (H - h) / 2;
  }
  rect = { x, y, w, h };
  box.style.width = w + 'px';
  box.style.height = h + 'px';
  box.style.transform = `translate(${x}px, ${y}px)`;
  const [px, py, pr] = viewLerp(p, 'pool');
  pool.style.transform = `translate(${x + px * w}px, ${y + py * h}px) scale(${(pr * w) / 100})`;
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
      d.setAttribute('r', c.pill ? 3.5 : 2.4);
      d.setAttribute('class', c.pill ? 'dot pill' : 'dot');
      svg.appendChild(d);
      return d;
    });
    callouts.push({ ...c, k: pOf(view), label, path, dots });
  }
}
const anchorAt = (name, f) => [D.anchors[name][f * 2] * rect.w, D.anchors[name][f * 2 + 1] * rect.h];

function drawCallouts(p, f) {
  const { w, h } = rect;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  // Lo que se ve del cuadro (en el celular el cuadro es más ancho que la pantalla).
  const pad = 14;
  const vx0 = -rect.x + pad, vx1 = -rect.x + innerWidth - pad;
  const vy0 = Math.max(-rect.y + 64, pad), vy1 = Math.min(-rect.y + innerHeight, h) - pad;
  for (const c of callouts) {
    const o = clamp(1 - Math.abs(p - c.k) * 5);
    c.label.style.opacity = o;
    c.path.style.opacity = o;
    c.dots.forEach((d) => (d.style.opacity = o));
    if (o <= 0) continue;
    const pts = c.from.map((n) => anchorAt(n, f));
    const lw = c.label.offsetWidth, lh = c.label.offsetHeight;
    const lx = clamp(c.to[0] * w, vx0 + lw / 2, vx1 - lw / 2), ly = clamp(c.to[1] * h, vy0 + lh / 2, vy1 - lh / 2);
    const leftOfAnchor = lx < pts[0][0];
    const gap = 10;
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
function placeDisplay(f) {
  const q = D.quad.slice(f * 8, f * 8 + 8).map((v, i) => v * (i % 2 ? rect.h : rect.w));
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
  stage.classList.add('live');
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
  setTimeout(() => { if (!playing) { setStatus(READY); stage.classList.remove('live'); dirty = true; } }, 1400);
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
function placeHotspots(p, f) {
  const o = Math.max(clamp(1 - Math.abs(p - pOf('panel')) * 5), clamp(1 - Math.abs(p - pOf('display')) * 5));
  for (const h of hotspots) {
    const [x, y] = anchorAt(h.anchor, f);
    h.b.style.transform = `translate(${x}px, ${y}px)`;
    h.b.style.opacity = o;
    h.b.tabIndex = o > 0.5 ? 0 : -1;
    h.b.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
  }
  statusEl.style.opacity = Math.max(o, playing ? clamp(1 - Math.abs(p - pOf('display')) * 1.2) : 0);
}

// ---------- Dibujo ----------
function draw(f) {
  const dpr = Math.min(devicePixelRatio, 2, 2600 / rect.w);
  const pw = Math.round(rect.w * dpr), ph = Math.round(rect.h * dpr);
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  const im = nearest(f);
  if (!im) return;
  g.clearRect(0, 0, pw, ph);
  g.drawImage(im, 0, 0, pw, ph);
  stage.classList.add('drawn');
}

function update() {
  const p = progress();
  lastP = p;
  const f = clamp(Math.round(p * FPT), 0, D.frames - 1);
  placeBox(p);
  draw(f);
  drawCallouts(p, f);
  placeDisplay(f);
  placeHotspots(p, f);
  stage.dataset.view = ORDER[Math.round(p)];
}
function frame() {
  requestAnimationFrame(frame);
  if (!D || !dirty) return;
  dirty = false;
  update();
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

// Las secciones aparecen suave al entrar (bloques quietos, como en TE).
const reveal = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
$$('.reveal').forEach((el) => reveal.observe(el));

// Colores: el botón del recorrido lleva a la tarjeta de ese color.
$$('button[data-color]').forEach((b) =>
  b.addEventListener('click', () => {
    $$('button[data-color]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    $$('.colorways li').forEach((li) => li.classList.toggle('on', li.dataset.color === b.dataset.color));
    $('.colorways')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  })
);

// Video completo: se baja recién al tocar play.
const full = $('.film video');
$('.film .play')?.addEventListener('click', (e) => {
  if (!full.src) full.src = full.dataset.src;
  e.currentTarget.hidden = true;
  full.controls = true;
  full.play();
});

// Encabezado: se aclara cuando pasa por encima de un bloque claro.
const top = $('.top');
const lights = $$('.colorways, .behind');
const tone = () => {
  const y = top.offsetHeight / 2;
  top.classList.toggle('on-light', lights.some((el) => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom >= y; }));
};
addEventListener('scroll', tone, { passive: true });
addEventListener('resize', tone);
tone();
