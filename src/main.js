// Recorrido por scroll con cuadros renderizados en KeyShot (fondo transparente, 16:9, a pantalla completa):
// el scroll elige el cuadro, detrás va un charco de luz que sigue al producto, las flechas salen de la posición
// guardada de cada pieza y el video de la interfaz se apoya sobre el display. Las teclas disparan cada animación.
import { VIEWS, ORDER, FPT, ASPECT, CALLOUTS, HOTSPOTS } from './views.js';
import { sounds, cueSound, startMusic, stopMusic, musicOn, level } from './sound.js';
import { mountDisplay, render as renderUI, state as ui, doseName, cost } from './display.js';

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
// Cuando el scroll se frena en un plano, ese plano se cambia por una foto 4K (2880 px): así se leen
// las marcas chicas del producto (1·2·3, MODE, PUSH). Se pide solo al acercarse y solo en pantallas grandes o densas.
const stills = {};
const wantsStill = () => rect.w * Math.min(devicePixelRatio, 3) > 1100;
function loadStill(view) {
  if (stills[view] !== undefined) return;
  stills[view] = null;
  const im = new Image();
  im.decoding = 'async';
  im.onload = () => { stills[view] = im; dirty = true; };
  im.src = `/assets/frames/still/${ORDER[view]}.webp`;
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

// ---------- Display: dibujo en vivo (src/display.js) y videos de acción, apoyados sobre el vidrio ----------
// Lleva el rectángulo del display (830×300) a las 4 esquinas del vidrio en el cuadro.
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
  if (!playing) return;
  const want = vis > 0 && stageVisible;
  if (want && action.paused && !action.ended) action.play().catch(() => {});
  if (!want && !action.paused) action.pause();
}
mountDisplay(disp);

// ---------- Teclas: cambian el display y lo dejan así; arriba se lee qué pasa ----------
// Los videos quedan para lo que es animación: encender, dispensar (la vaca) y la cápsula vacía.
const GELS = ['BLUE', 'ORANGE', 'PINK'];
const HUE = ['184deg', '0deg', '-57deg']; // las gotas del video son naranjas: se tiñen con el color del gel elegido
const ready = () => `READY · GEL ${ui.gel} · ${ui.manual ? 'MANUAL DOSE' : 'DOSE ' + doseName()}`;
const CLIPS = {
  power: [[0, 'POWER ON'], [2.4, 'HELLO.']],
  push: [[0, 'PUSH'], [0.6, 'DISPENSING'], [14.2, 'DONE. MOO!']],
  empty: [[0, 'GEL 1 · LOW'], [2.2, 'GEL 1 · EMPTY'], [11, 'TURN THE WHEEL · SWAP THE CAPSULE']],
};
let via = 'push'; // push o sensor: se dispensa apretando PUSH o pasando la mano por debajo
const cueText = (t) => (t === 'PUSH' && via === 'sensor' ? 'HAND DETECTED' : t === 'DISPENSING' ? `DISPENSING · GEL ${ui.gel} · ${ui.manual ? 'MANUAL' : doseName() + ' DOSE'}` : t);
let lastCue = '';
const setStatus = (t, sound = false) => {
  statusEl.querySelector('b').textContent = t;
  if (sound && t !== lastCue) cueSound(t);
  lastCue = t;
};
// Mensaje corto y vuelta al estado de reposo.
function flash(text) {
  setStatus(text);
  stage.classList.add('live');
  clearTimeout(flash.t);
  flash.t = setTimeout(() => { if (!playing) { setStatus(ready()); stage.classList.remove('live'); dirty = true; } }, 1700);
  dirty = true;
}
function sync() {
  $$('[data-gel]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.gel === ui.gel));
  $$('[data-mode]').forEach((b) => { b.setAttribute('aria-pressed', ui.manual); b.textContent = ui.manual ? 'manual' : 'auto'; });
  const on = playing === 'push' ? via : playing;
  $$('[data-act]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.act === on));
  if (knob) knob.style.setProperty('--a', `${-135 + 270 * ui.dose}deg`);
  renderUI();
  dirty = true; // las lucecitas del panel siguen al gel elegido
}
function selectGel(n) {
  ui.gel = n;
  sounds.gel(n);
  flash(ui.level[n - 1] ? `GEL ${n} · ${GELS[n - 1]}` : `GEL ${n} · EMPTY · SWAP THE CAPSULE`);
  sync();
}
function toggleMode() {
  ui.manual = !ui.manual;
  sounds.key();
  flash(ui.manual ? 'MODE → MANUAL DOSE' : `MODE → AUTOMATIC · ${doseName()}`);
  sync();
}
// La perilla: girarla para los costados mueve la dosis; un toque salta al paso siguiente.
const STEPS = [0.12, 0.45, 1];
function setDose(v) {
  const before = Math.round(ui.dose * 10);
  ui.dose = Math.round(clamp(v, 0.05, 1) * 100) / 100;
  if (Math.round(ui.dose * 10) !== before) sounds.detent();
  ui.manual = false;
  flash(`DOSE → ${doseName()}`);
  sync();
}
function stepDose(dir) {
  if (dir) return setDose(Math.round(ui.dose * 10) / 10 + dir * 0.1);
  const next = STEPS.find((s) => s > ui.dose + 0.01) ?? STEPS[0];
  setDose(next);
  sounds.dose();
}
function push(from = 'push') {
  if (playing === 'push') return;
  via = from;
  const n = ui.gel;
  if (!ui.level[n - 1]) {
    sounds.key(); sounds.empty();
    flash(`GEL ${n} · EMPTY · SWAP THE CAPSULE`);
    // Cápsula nueva al rato, para que se pueda seguir probando.
    setTimeout(() => { ui.level[n - 1] = 10; sounds.wheel(); flash(`NEW CAPSULE · GEL ${n} FULL`); sync(); }, 1900);
    return;
  }
  disp.style.setProperty('--hue', HUE[n - 1]);
  act('push');
}
function control(name, arg) {
  if (name === 'gel') selectGel(arg);
  else if (name === 'mode') toggleMode();
  else if (name === 'dose') stepDose(arg);
  else if (name === 'push' || name === 'sensor') push(name);
  else act(name);
}
function act(name) {
  playing = name;
  action.src = `/assets/video/clips/${name}.mp4`;
  action.play().catch(() => {});
  disp.classList.add('acting');
  disp.classList.toggle('full', name !== 'push'); // encender y vaciar ocupan todo el display
  stage.classList.add('live');
  clearTimeout(flash.t);
  lastCue = '';
  setStatus(cueText(CLIPS[name][0][1]), true);
  sync();
  dirty = true;
}
action.addEventListener('timeupdate', () => {
  if (!playing) return;
  const cue = CLIPS[playing].filter(([t]) => action.currentTime >= t).pop();
  if (cue) setStatus(cueText(cue[1]), true);
});
action.addEventListener('ended', () => {
  const was = playing;
  playing = null;
  disp.classList.remove('acting', 'full');
  if (was === 'push') {
    const n = ui.gel;
    ui.level[n - 1] = Math.max(0, ui.level[n - 1] - cost());
    if (!ui.level[n - 1]) { sounds.empty(); setStatus(`GEL ${n} · EMPTY`); }
  } else if (was === 'empty') ui.level[0] = 10;          // cápsula cambiada
  else if (was === 'power') Object.assign(ui, { gel: 2, dose: 0.45, manual: false, level: [6, 9, 8] });
  sync();
  setTimeout(() => { if (!playing) { setStatus(ready()); stage.classList.remove('live'); dirty = true; } }, 1400);
});
$$('[data-act]').forEach((b) => b.addEventListener('click', () => control(b.dataset.act)));
$$('[data-gel]').forEach((b) => b.addEventListener('click', () => control('gel', +b.dataset.gel)));
$$('[data-mode]').forEach((b) => b.addEventListener('click', () => control('mode')));
$$('[data-dose]').forEach((b) => b.addEventListener('click', () => control('dose', +b.dataset.dose)));

let knob = null;
const hotspots = HOTSPOTS.map((h) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'hot' + (h.action === 'dose' ? ' knob' : '');
  b.setAttribute('aria-label', h.label);
  if (h.action === 'dose') {
    knob = b;
    b.appendChild(document.createElement('i'));
    // Arrastrar para los costados gira la perilla; la rueda del mouse y las flechas también.
    let drag = null, dragged = false;
    b.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, v: ui.dose, moved: false }; b.setPointerCapture(e.pointerId); });
    b.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const d = e.clientX - drag.x - (e.clientY - drag.y);
      if (Math.abs(d) > 5) drag.moved = true;
      if (drag.moved) setDose(drag.v + d / 150);
    });
    const end = () => { dragged = !!drag?.moved; drag = null; };
    b.addEventListener('pointerup', end);
    b.addEventListener('pointercancel', end);
    b.addEventListener('click', () => { if (dragged) { dragged = false; return; } stepDose(); });
    b.addEventListener('wheel', (e) => { e.preventDefault(); stepDose(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    b.addEventListener('keydown', (e) => {
      const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (dir) { e.preventDefault(); stepDose(dir); }
    });
  } else b.addEventListener('click', () => control(h.action, h.arg));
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
// Lucecitas sobre 1·2·3: la del gel elegido se prende en naranja tenue. Se ven cuando se ve el panel
// (la misma visibilidad que el display) y su tamaño sigue la distancia entre teclas en el cuadro.
const leds = [1, 2, 3].map(() => {
  const i = document.createElement('i');
  i.className = 'gled';
  $('.box .hots').appendChild(i);
  return i;
});
function placeLeds(f) {
  const a = anchorAt('key1', f), b = anchorAt('key2', f);
  const s = Math.hypot(a[0] - b[0], a[1] - b[1]) / 60;
  leds.forEach((el, i) => {
    const [x, y] = anchorAt('gled' + (i + 1), f);
    el.style.transform = `translate(${x}px, ${y}px) scale(${s.toFixed(3)})`;
    el.style.opacity = ui.gel === i + 1 ? D.vis[f] : 0;
  });
}
sync();

// ---------- Dibujo ----------
function draw(f, p) {
  const view = Math.round(p);
  if (wantsStill() && Math.abs(p - view) < 0.6) loadStill(view);
  const still = f === view * FPT ? stills[view] : null;
  const dpr = Math.min(devicePixelRatio, still ? 3 : 2, (still ? 2880 : 2600) / rect.w);
  const pw = Math.round(rect.w * dpr), ph = Math.round(rect.h * dpr);
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  const im = still || nearest(f);
  if (!im) return;
  g.imageSmoothingQuality = 'high';
  g.clearRect(0, 0, pw, ph);
  g.drawImage(im, 0, 0, pw, ph);
  stage.classList.add('drawn');
}

function update() {
  const p = progress();
  lastP = p;
  const f = clamp(Math.round(p * FPT), 0, D.frames - 1);
  placeBox(p);
  draw(f, p);
  drawCallouts(p, f);
  placeDisplay(f);
  placeHotspots(p, f);
  placeLeds(f);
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
    setStatus(ready());
    stage.classList.add('ready');
    if (location.search.includes('debug')) window.__cu = { update, D, imgs, act, control, ui, level, sounds, goto: (i) => steps[i].scrollIntoView({ block: 'center' }) };
    requestAnimationFrame(frame);
  } catch (err) {
    console.error(err);
    stage.classList.add('fallback');
  }
})();

// Las secciones aparecen suave al entrar (bloques quietos, como en TE).
const reveal = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
$$('.reveal').forEach((el) => reveal.observe(el));

// Colores: tocar un producto lo pone adelante en la fila.
function pickColor(slug) {
  $$('button[data-color]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.color === slug));
  const b = $(`.lineup button[data-color="${slug}"]`);
  b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  sounds.tick();
}
$$('button[data-color]').forEach((b) => b.addEventListener('click', () => pickColor(b.dataset.color)));
// El fondo de la sección toma un tinte suave del color elegido.
const colorsEl = $('.colors');
const tint = () => colorsEl.style.setProperty('--tint', $('.lineup [aria-pressed="true"]').style.getPropertyValue('--c'));
$$('button[data-color]').forEach((b) => b.addEventListener('click', tint));
tint();

// Música de fondo: se genera en el navegador; el botón la prende y la apaga.
const musicBtn = $('.music');
musicBtn.addEventListener('click', () => {
  if (musicOn()) stopMusic(); else startMusic();
  musicBtn.setAttribute('aria-pressed', musicOn());
  musicBtn.setAttribute('aria-label', musicOn() ? 'Stop background music' : 'Play background music');
});
// Las teclas de prueba y el play suenan como teclas.
$$('.film .play').forEach((b) => b.addEventListener('click', () => sounds.key()));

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
const lights = $$('.behind, .colors');
function tone() {
  const y = top.offsetHeight / 2;
  top.classList.toggle('on-light', lights.some((el) => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom >= y; }));
}
addEventListener('scroll', tone, { passive: true });
addEventListener('resize', tone);
tone();

// Galería: tocar una foto la abre a pantalla completa (versión grande, se baja recién ahí).
// Flechas, Esc, deslizar en el celular o tocar el fondo para cerrar.
const lb = $('.lightbox');
const figs = $$('.macros figure[data-full]');
let shown = 0;
function showPhoto(i) {
  shown = (i + figs.length) % figs.length;
  const fig = figs[shown], img = $('img', lb), cap = $('.cap', lb);
  img.src = fig.dataset.full;
  img.alt = $('img', fig).alt;
  const b = document.createElement('b');
  b.textContent = $('.label', fig).textContent;
  cap.replaceChildren(b, $('figcaption span', fig).textContent);
  // La siguiente queda pedida para que el paso sea inmediato.
  new Image().src = figs[(shown + 1) % figs.length].dataset.full;
}
figs.forEach((fig, i) => {
  fig.tabIndex = 0;
  fig.setAttribute('role', 'button');
  fig.setAttribute('aria-label', 'See full size: ' + $('img', fig).alt);
  const open = () => { showPhoto(i); lb.showModal(); document.documentElement.style.overflow = 'hidden'; sounds.tick(); };
  fig.addEventListener('click', open);
  fig.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
});
lb.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
$('.lb-close', lb).addEventListener('click', () => lb.close());
$('.lb-prev', lb).addEventListener('click', () => showPhoto(shown - 1));
$('.lb-next', lb).addEventListener('click', () => showPhoto(shown + 1));
lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
lb.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') showPhoto(shown + 1);
  if (e.key === 'ArrowLeft') showPhoto(shown - 1);
});
let swipe = null;
lb.addEventListener('touchstart', (e) => { swipe = e.touches[0].clientX; }, { passive: true });
lb.addEventListener('touchend', (e) => {
  const d = e.changedTouches[0].clientX - (swipe ?? 0);
  if (swipe !== null && Math.abs(d) > 50) showPhoto(shown + (d < 0 ? 1 : -1));
  swipe = null;
});
