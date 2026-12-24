// Recorrido por scroll con cuadros renderizados en KeyShot (fondo transparente, 16:9, a pantalla completa):
// el scroll elige el cuadro, detrás va un charco de luz que sigue al producto, las flechas salen de la posición
// guardada de cada pieza y el video de la interfaz se apoya sobre el display. Las teclas disparan cada animación.
import { VIEWS, ORDER, FPT, KEYF, frameOf, ASPECT, CALLOUTS, HOTSPOTS, SHIFT, STOPS, FIT } from './views.js';
import { sounds, cueSound, startMusic, stopMusic, musicOn, level, volume, setVolume, musicAt } from './sound.js';
import { MASKS, MASK_W, MASK_H, SPAN } from './masks.js';
import { mountDisplay, render as renderUI, state as ui, doseName, cost } from './display.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const isMobile = () => innerWidth < 760 || innerWidth / innerHeight < 0.9;

// Safari (iPad, iPhone, Mac) descomprime las imágenes frenando la página: ahí los cuadros se abren en hilos aparte.
// LITE: pantallas táctiles (iPad, tablets, celulares). Menos memoria y menos trabajo por cuadro, para que el giro no se trabe.
const APPLE = /^Apple/.test(navigator.vendor || '');
const LITE = matchMedia('(pointer: coarse)').matches || (APPLE && navigator.maxTouchPoints > 1);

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
// Versión de los cuadros, fotos y clips (la pone tools/frames.mjs en frames.json): cuando se re-renderiza,
// los archivos cambian de contenido pero no de nombre, y así el navegador no muestra los viejos guardados.
const qv = () => (D && D.v ? `?v=${D.v}` : '');
let width = 960;
// Cada cuadro se baja una vez comprimido (Blob, liviano) y se descomprime (ImageBitmap) solo cerca del punto actual:
// así el celular no descomprime en el medio del scroll, que es lo que lo trababa, y no se queda sin memoria.
const blobs = [];
const bmps = new Map();
const decoding = new Set();
const decodeWin = () => (isMobile() ? 48 : width === 2048 ? 48 : 72); // 2048: 1,6× más memoria por cuadro
// Quieto entre dos paradas (sin foto 4K): un momento después se cambia ese cuadro por su versión de 2560, en pantallas
// grandes o densas. En movimiento quedan los de 1600: se descomprimen rápido y el giro no se traba.
const hd = { f: -1, im: null, want: -1, t: 0 };
const wantsHD = () => !isMobile() && rect.w * Math.min(devicePixelRatio, 2) > 1700;
async function loadHD(f) {
  hd.want = f;
  try {
    if (!(await avifOK)) return;
    const r = await fetch(`/assets/frames/2560/f${String(f).padStart(3, '0')}.avif${qv()}`);
    if (!r.ok || hd.want !== f) return;
    const b = await decodeFrame(await r.blob());
    if (hd.want !== f) { b.close?.(); return; }
    hd.im?.close?.();
    Object.assign(hd, { f, im: b });
    dirty = true;
  } catch (e) { /* queda el de 1600 */ }
}
let dirty = true;
let stageVisible = true;
let lastP = 0;
let rect = { x: 0, y: 0, w: 1, h: 1 };

// ---------- Cuadros ----------
// ¿Abre AVIF? Se prueba con una imagen de 1×1 con transparencia, como los cuadros.
const avifOK = new Promise((ok) => {
  const im = new Image();
  im.onload = () => ok(im.width === 1);
  im.onerror = () => ok(false);
  im.src = 'data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAAXBtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAADRpbG9jAAAAAERAAAIAAQAAAAABlAABAAAAAAAAACQAAgAAAAABuAABAAAAAAAAABQAAAA4aWluZgAAAAAAAgAAABVpbmZlAgAAAAABAABhdjAxAAAAABVpbmZlAgAAAAACAABhdjAxAAAAAA5waXRtAAAAAAABAAAAr2lwcnAAAACKaXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAcAAAAAA5waXhpAAAAAAEIAAAAOGF1eEMAAAAAdXJuOm1wZWc6bXBlZ0I6Y2ljcDpzeXN0ZW1zOmF1eGlsaWFyeTphbHBoYQAAAAAdaXBtYQAAAAAAAAACAAEDgQIDAAIEhAIFhgAAABppcmVmAAAAAAAAAA5hdXhsAAIAAQABAAAAQG1kYXQSAAoHOAAGkBDQaTIXGUJjBMAANAAAkEDJHGFLjRrWEFSx+yASAAoEGAAGFTIKGAAAAQACIRujYA==';
});
let urgent = 0; // táctil: hay cuadros de la rueda bajando; el recorrido les deja lugar
async function loadFrames() {
  // En el celular, cuadros de 960 en movimiento (se descomprimen rápido); al frenar en un plano igual se ve la foto 4K.
  // En pantallas grandes o densas (donde el producto pasa los 1700 px reales), cuadros de 2048: más nítidos en
  // movimiento; quieto igual se cambia por el de 2560. Solo AVIF (sin AVIF, los de 1600 en webp).
  // Se mide con la pantalla (el cuadro más grande que llega a ocupar), no con la vista de la portada, que es más chica.
  // En iPad y tablets, los de 1600 en webp: se abren tres veces más rápido que los de 2048 en AVIF.
  const big = !LITE && !isMobile() && Math.max(innerWidth, innerHeight * ASPECT) * Math.min(devicePixelRatio, 2) > 1700 && (await avifOK);
  width = big ? 2048 : !isMobile() && rect.w * Math.min(devicePixelRatio, 2) > 1100 ? 1600 : 960;
  // En compu los cuadros van en AVIF (pesan un tercio menos y se abren más rápido); en el celular, webp.
  const ext = !LITE && width >= 1600 && (await avifOK) ? 'avif' : 'webp';
  const n = D.frames;
  // Primero los planos, después el resto, de cerca a lejos del punto actual.
  const cur = Math.round(frameOf(lastP));
  const order = [...Array(n).keys()].filter((f) => !inCut(f)).sort((a, b) => KEYF.includes(b) - KEYF.includes(a) || Math.abs(a - cur) - Math.abs(b - cur));
  // Táctil: después de lo cercano, uno de cada 8 de todo el recorrido, así un scroll rápido ya tiene por dónde pasar.
  if (LITE) { const rank = (f) => (KEYF.includes(f) ? 0 : Math.abs(f - cur) < 40 ? 1 : f % 8 === 0 ? 2 : 3); order.sort((a, b) => rank(a) - rank(b)); }
  let i = 0;
  const next = async (k) => {
    while (i < order.length) {
      while (urgent && k > 1) await new Promise((ok) => setTimeout(ok, 60));
      const f = order[i++];
      try {
        const r = await fetch(`/assets/frames/${width}/f${String(f).padStart(3, '0')}.${ext}${qv()}`);
        if (r.ok) { blobs[f] = await r.blob(); if (Math.abs(f - frameOf(lastP)) < decodeWin()) dirty = true; }
      } catch (e) { /* sin red: queda el cuadro más cercano */ }
    }
  };
  for (let k = 0; k < 6; k++) next(k);
}
// Hilos que abren imágenes (Safari y táctiles). Si no se pueden crear o fallan, se abre como siempre.
const threads = (() => {
  if (!(APPLE || LITE) || !window.Worker || !window.createImageBitmap) return null;
  try {
    const src = 'onmessage=async(e)=>{const{id,blob}=e.data;try{const b=await createImageBitmap(blob);postMessage({id,b},[b])}catch(x){postMessage({id})}}';
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const jobs = new Map();
    let n = 0;
    const ws = [0, 1, 2].map(() => {
      const w = new Worker(url);
      w.load = 0;
      const end = (id, b) => { const j = jobs.get(id); if (!j) return; jobs.delete(id); w.load--; b ? j.ok(b) : createImageBitmap(j.blob).then(j.ok, j.no); };
      w.onmessage = (e) => end(e.data.id, e.data.b);
      w.onerror = () => { w.dead = true; for (const [id, j] of jobs) if (j.w === w) end(id); };
      return w;
    });
    return (blob) => new Promise((ok, no) => {
      const w = ws.filter((x) => !x.dead).sort((a, b) => a.load - b.load)[0];
      if (!w) return createImageBitmap(blob).then(ok, no);
      jobs.set(++n, { ok, no, blob, w });
      w.load++;
      w.postMessage({ id: n, blob });
      const id = n;
      setTimeout(() => { if (jobs.has(id)) w.onerror(); }, 6000); // un hilo que no contesta: se deja de usar
    });
  } catch (e) { return null; }
})();
const decodeFrame = (blob) => threads ? threads(blob) : window.createImageBitmap
  ? createImageBitmap(blob)
  : new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(blob); });
// Mantiene descomprimidos los cuadros alrededor de c (de a 4) y suelta los que quedaron lejos. Primero uno cada 8,
// después cada 4, cada 2 y todos: con un scroll muy rápido siempre hay un cuadro cerca, aunque no estén todos.
const OFFSETS = (win) => {
  const seen = new Set(), out = [];
  for (const step of [8, 4, 2, 1]) for (let d = 0; d <= win; d += step) if (!seen.has(d)) { seen.add(d); out.push(d); }
  return out;
};
let offsets = null;
// Táctil: todos los cuadros cerca, y más lejos cada vez más salteados (uno de 4, uno de 8). Ocupa un tercio de la
// memoria y con un scroll rápido siempre hay uno a 4 cuadros o menos.
const RINGS = [[1, 16], [4, 32], [8, 72]];
const ringK = () => (width === 960 ? 1.5 : 1);
// De 03 a 04 el recorrido salta de cuadro (la franja): cerca del salto también se abren los primeros del otro lado.
const acrossCut = (f, c) => {
  const a = KEYF[CUT], b = KEYF[CUT + 1];
  return (Math.abs(c - a) < 40 && f >= b && f <= b + 12) || (Math.abs(c - b) < 40 && f <= a && f >= a - 12);
};
const inRing = (f, c, extra) => acrossCut(f, c) || RINGS.some(([s, r]) => f % s === 0 && Math.abs(f - c) <= r * ringK() + extra);
let ringC = 0, ringDir = 1;
function keepRings(c) {
  if (c !== ringC) { ringDir = Math.sign(c - ringC); ringC = c; }
  for (const [f, b] of bmps) if (!inRing(f, c, 6)) { b.close?.(); bmps.delete(f); }
  const ask = (f) => {
    if (f < 0 || f >= D.frames || bmps.has(f) || decoding.has(f) || !blobs[f]) return;
    decoding.add(f);
    decodeFrame(blobs[f]).then((b) => {
      decoding.delete(f);
      if (!inRing(f, Math.round(frameOf(lastP)), 6)) { b.close?.(); return; }
      bmps.set(f, b);
      dirty = true;
    }, () => decoding.delete(f));
  };
  ask(c);
  // Primero los salteados de cerca, hacia donde va el scroll; después se completan.
  for (const [s, r] of [[8, 24], [4, 16], [2, 16], [1, 16], [4, 32], [8, 72]]) {
    const R = r * ringK();
    for (const dir of [ringDir, -ringDir]) for (let f = dir > 0 ? Math.ceil(c / s) * s : Math.floor(c / s) * s; Math.abs(f - c) <= R; f += s * dir) {
      if (decoding.size >= 4) return;
      ask(f);
    }
  }
  for (let j = 0; j <= 12 && decoding.size < 4; j += 2) for (const f of [KEYF[CUT + 1] + j, KEYF[CUT] - j]) if (acrossCut(f, c)) ask(f);
}
function keepDecoded(c) {
  if (LITE) return keepRings(c);
  const win = decodeWin();
  if (!offsets || offsets.win !== win) { offsets = OFFSETS(win); offsets.win = win; }
  for (const [f, b] of bmps) if (Math.abs(f - c) > win + 12) { b.close?.(); bmps.delete(f); }
  for (const d of offsets) {
    if (decoding.size >= 4) break;
    for (const f of d ? [c + d, c - d] : [c]) {
      if (f < 0 || f >= D.frames || bmps.has(f) || decoding.has(f) || !blobs[f] || decoding.size >= 4) continue;
      decoding.add(f);
      decodeFrame(blobs[f]).then((b) => {
        decoding.delete(f);
        if (Math.abs(f - frameOf(lastP)) > win + 12) { b.close?.(); return; }
        bmps.set(f, b);
        dirty = true;
      }, () => decoding.delete(f));
    }
  }
}
// Cuando el scroll se frena en un plano, ese plano se cambia por una foto 4K (2880 px): así se leen
// las marcas chicas del producto (1·2·3, MODE, PUSH). Se pide solo al acercarse y solo en pantallas grandes o densas.
const stills = {};
const wantsStill = () => rect.w * Math.min(devicePixelRatio, 3) > 1100;
// Cuadros que tienen foto 4K: cada plano y cada parada intermedia (STOPS, por ejemplo el 01).
const STILL_AT = Object.fromEntries([...ORDER.map((n, i) => [KEYF[i], n]), ...Object.entries(STOPS).map(([n, p]) => [Math.round(frameOf(p)), n])]);
const STILL_F = Object.keys(STILL_AT).map(Number);
function loadStill(name) {
  if (stills[name] !== undefined) return;
  stills[name] = null;
  if (LITE) {
    fetch(`/assets/frames/still/${name}.webp${qv()}`).then((r) => (r.ok ? r.blob() : Promise.reject())).then(decodeFrame)
      .then((b) => { stills[name] = b; dirty = true; }, () => setTimeout(() => { delete stills[name]; }, 3000));
    return;
  }
  const im = new Image();
  im.decoding = 'async';
  im.onload = () => { stills[name] = im; dirty = true; };
  im.src = `/assets/frames/still/${name}.webp${qv()}`;
}
// Táctil: suelta las fotos 4K de los planos que quedaron lejos (cada una ocupa 19 MB abierta).
const STILL_P = Object.fromEntries([...ORDER.map((n, i) => [n, i]), ...Object.entries(STOPS)]);
function dropStills(p) {
  for (const [name, im] of Object.entries(stills)) {
    if (im && Math.abs((STILL_P[name] ?? STILL_P[name.split('-')[0]] ?? p) - p) > 1.6) { im.close?.(); delete stills[name]; }
  }
}
// Número del cuadro listo más cercano a f (-1 si no hay ninguno).
function nearestF(f) {
  for (let d = 0; d < D.frames; d++) {
    if (bmps.has(f - d)) return f - d;
    if (bmps.has(f + d)) return f + d;
  }
  return -1;
}
// Cuadro que quedó dibujado en el canvas. Con un scroll rápido puede ser uno vecino (el justo todavía no está listo):
// la pantalla, las luces y las etiquetas se ubican sobre este, así no quedan flotando corridas del render.
let drawnF = 0;

// ---------- Progreso: cada texto tiene su punto del recorrido (data-p) ----------
function progress() {
  // Cada texto tiene una posición en la que su plano queda quieto (0 = justo ahí; negativo = ya pasó).
  // En compu: el centro del texto en el medio de la pantalla. En el celular el texto (con sus botones) va abajo de todo
  // y el producto arriba: el plano queda quieto alrededor del momento en que el final del bloque llega al pie de la pantalla.
  const mob = isMobile(), H = innerHeight;
  const pos = (el) => {
    const r = el.getBoundingClientRect();
    const last = mob ? el.lastElementChild : null;
    // data-mob-at: en qué altura de la pantalla queda el final del texto cuando el plano está quieto (05 sube antes).
    if (last && last.offsetHeight) return last.getBoundingClientRect().bottom - H * (+el.dataset.mobAt || 0.93);
    return r.top + r.height / 2 - H * 0.5;
  };
  const P = steps.map(pos);
  let idx = 0;
  for (let i = 0; i < steps.length; i++) if (P[i] <= 0) idx = i;
  if (idx + 1 >= steps.length) return stepP[idx];
  const span = P[idx + 1] - P[idx];
  const t = span > 1 ? clamp(-P[idx] / span) : 1;
  const hold = mob ? 0.28 : 0.18; // se queda quieto en cada plano (en el celular más, para leer y llegar a los botones)
  return lerp(stepP[idx], stepP[idx + 1], clamp((t - hold) / (1 - 2 * hold)));
}
const viewLerp = (p, key) => {
  const i = Math.min(Math.floor(p), ORDER.length - 2), t = ease(clamp(p - i));
  const A = VIEWS[ORDER[i]][key], B = VIEWS[ORDER[i + 1]][key];
  return Array.isArray(A) ? A.map((v, k) => lerp(v, B[k], t)) : lerp(A, B, t);
};

// En el celular, paradas a mitad de camino entre dos vistas (p con decimales): dónde está el centro del producto
// en el cuadro (fx) y cuánto más grande se lo muestra (zoom). En 01 (p 0.5) el producto está en el medio del cuadro.
const MOBILE_MID = { 0.5: { fx: 0.495, zoom: 1, fade: 0, fadeT: 0 } };
// Cada vista en el celular: si el producto es más ancho que la pantalla, se achica hasta entrar (con un margen)
// y se centra; si además está cortado abajo, ese borde se esfuma.
function mobileView(v, W, w0) {
  const V = VIEWS[v], bx = V.mbx || V.bx, [x0, x1, cut] = bx || [0, 0];
  const zoom = bx ? Math.min(1, (W - 2 * Math.max(12, V.mpad || 0)) / ((x1 - x0) * w0)) : 1;
  return { fx: zoom < 1 ? (x0 + x1) / 2 : V.mfx, zoom, fade: zoom < 1 && cut & 1 ? 1 : 0, fadeT: zoom < 1 && cut & 2 ? 1 : 0 };
}
// Centro del producto en cada cuadro (src/masks.js): en el celular, de los controles en adelante, el producto queda
// centrado cuadro a cuadro y solo cambia la perspectiva (antes se corría a la izquierda en el medio del giro).
const spanU = (() => { const b = Uint8Array.from(atob(SPAN), (ch) => ch.charCodeAt(0)); return new Uint16Array(b.buffer); })();
function spanCenter(f) {
  const i = Math.round(f);
  for (let d = 0; d < 24; d++) for (const g of [i - d, i + d]) {
    if (g < 0 || g * 2 + 1 >= spanU.length || spanU[g * 2] === 0xffff) continue;
    return (spanU[g * 2] + spanU[g * 2 + 1]) / 2000;
  }
  return null;
}
function mobileAt(p, W, w0) {
  const i = Math.min(Math.floor(p), ORDER.length - 2);
  const A = mobileView(ORDER[i], W, w0), B = mobileView(ORDER[i + 1], W, w0);
  for (const [k, M] of Object.entries(MOBILE_MID)) {
    const m = +k;
    if (m <= i || m >= i + 1) continue;
    const [a, b, t] = p <= m ? [A, M, ease(clamp((p - i) / (m - i)))] : [M, B, ease(clamp((p - m) / (i + 1 - m)))];
    return { fx: lerp(a.fx, b.fx, t), zoom: lerp(a.zoom, b.zoom, t), fade: lerp(a.fade, b.fade, t), fadeT: lerp(a.fadeT, b.fadeT, t) };
  }
  const t = ease(clamp(p - i));
  return { fx: lerp(A.fx, B.fx, t), zoom: lerp(A.zoom, B.zoom, t), fade: lerp(A.fade, B.fade, t), fadeT: lerp(A.fadeT, B.fadeT, t) };
}

// Corrimiento horizontal del cuadro en compu, por tramos suaves entre los puntos de SHIFT.
function shiftAt(p) {
  for (let i = 0; i < SHIFT.length - 1; i++) {
    const [p0, a] = SHIFT[i], [p1, b] = SHIFT[i + 1];
    if (p <= p1) return lerp(a, b, ease(clamp((p - p0) / (p1 - p0))));
  }
  return SHIFT[SHIFT.length - 1][1];
}

// ---------- Dónde va el cuadro: cubre la pantalla; en el celular, franja de arriba centrada en el producto ----------
const duoEls = $$('.duo-body > *');
// Celular: dónde empieza el texto fijo de 06 cuando ya quedó pegado abajo (no mientras sube), así el producto
// no cambia de tamaño ni de lugar con cada píxel de scroll. Se mezcla con "sin límite" durante el giro abajo → panel
// (ahí el producto ya se está moviendo) y queda fijo en las paradas. Cuando el texto se suelta y se va hacia arriba,
// el límite baja al mismo ritmo (el producto vuelve a crecer de a poco).
function duoTop(p, H) {
  const body = duoEls[0]?.parentElement;
  if (!body) return Infinity;
  const bodyTop = body.getBoundingClientRect().top;
  let t = Infinity;
  for (const e of duoEls) { const r = e.getBoundingClientRect(); if (r.height) t = Math.min(t, r.top - bodyTop); }
  if (t === Infinity) return t;
  const base = t + Math.max(0, -bodyTop);
  const k = clamp((p - (pOf('under') + pOf('panel')) / 2) / ((pOf('panel') - pOf('under')) / 2));
  return k >= 1 ? base : lerp(H, base, ease(k));
}
// En compu, cuánto se achica el cuadro y a qué altura va en cada parada (FIT en views.js), según la pantalla.
// Los planos con el producto entero (box) entran completos entre el encabezado y el borde de abajo.
const FIT_K = [...new Set([...ORDER.map((_, i) => i), ...Object.keys(FIT).map(Number)])].sort((a, b) => a - b);
function fitOf(k, H, h) {
  const F = FIT[k] || {}, ft = 84, fb = H - 28;
  if (F.box) {
    const [b0, b1] = F.box, s = Math.min(F.max ?? 1, (fb - ft) / (h * (b1 - b0))) * (F.s ?? 1);
    // Vista de arriba: la sombra del render llega al borde de abajo del cuadro y se cortaba en una línea recta;
    // se esfuma el último 6 % (fade 1/3 de 18 %), por debajo de la base del producto (que termina en el 92 %).
    return { s, y: (ft + fb) / 2 - ((b0 + b1) / 2) * h * s, fade: F.span ? 1 / 3 : 0, sp: F.span ? 1 : 0, span: F.span };
  }
  // Cortado arriba y abajo (primer plano): se achica con el borde de arriba bajo el encabezado y el de abajo esfumado.
  if (F.top != null) return { s: 1, y: Math.max((H - h) / 2, ft - F.top * h), fade: 0, sp: 0 };
  if (F.s) return { s: F.s, y: 16, fade: 1, sp: 0 };
  return { s: 1, y: (H - h) / 2, fade: 0, sp: 0 };
}
function fitAt(p, H, h) {
  let i = 0;
  while (i < FIT_K.length - 2 && p > FIT_K[i + 1]) i++;
  const a = fitOf(FIT_K[i], H, h), b = fitOf(FIT_K[i + 1], H, h);
  const t = ease(clamp((p - FIT_K[i]) / (FIT_K[i + 1] - FIT_K[i])));
  return { s: lerp(a.s, b.s, t), y: lerp(a.y, b.y, t), fade: lerp(a.fade, b.fade, t), sp: lerp(a.sp, b.sp, t), span: a.span || b.span };
}
// Dónde va el cuadro del producto en el punto p del recorrido (sin tocar nada).
function boxAt(p) {
  const W = innerWidth, H = innerHeight;
  let w, h, x, y, fade = 0, fadeT = 0;
  if (isMobile()) {
    y = Math.max(44, H * 0.04);
    h = Math.max(H * 0.62, W / ASPECT);
    // En controles y display el texto queda fijo abajo: el producto se achica hasta donde empieza el texto,
    // así las teclas y la rueda no quedan debajo del texto y se pueden tocar.
    const top = duoTop(p, H);
    if (top < H) h = Math.max(W / ASPECT, Math.min(h, top - 10 - y));
    const m = mobileAt(p, W, h * ASPECT);
    const centered = p >= pOf('panel') && p <= pOf('colors');
    if (centered) m.fx = spanCenter(frameOf(p)) ?? m.fx;
    y += (h - h * m.zoom) / 2; // más chico: centrado en la misma franja
    h *= m.zoom;
    w = h * ASPECT;
    fade = m.fade;
    fadeT = m.fadeT;
    x = centered ? W / 2 - m.fx * w : clamp(W / 2 - m.fx * w, W - w, 0);
  } else {
    w = Math.max(W, H * ASPECT);
    h = w / ASPECT;
    const f = fitAt(p, H, h);
    w *= f.s;
    h = w / ASPECT;
    x = (W - w) / 2 + shiftAt(p) * W; // el producto se corre al lado libre del texto (SHIFT en views.js)
    y = f.y;
    fade = f.fade;
    // Vista de arriba (06/07): producto y etiquetas entre el texto de la izquierda y el borde derecho, en cualquier ancho.
    if (f.sp > 0) {
      // l = borde izquierdo del producto en el cuadro: a su izquierda quedan GAP px para las etiquetas.
      const GAP = 176, [l, r] = f.span, L = Math.max(0, ...duoEls.map((e) => e.getBoundingClientRect().right)) + 16, R = W - 12;
      const w2 = Math.min(w, (R - L - GAP) / (r - l)), h2 = w2 / ASPECT;
      // El bloque producto + etiquetas (en el cuadro va de 0.19, la etiqueta más a la izquierda, a 0.94, la más a la
      // derecha) centrado entre el texto y el borde derecho de la pantalla: el mismo aire a los dos lados en cualquier ancho.
      const x2 = clamp((L + W - (0.19 + 0.94) * w2) / 2, L + GAP - l * w2, Math.max(L + GAP - l * w2, R - r * w2));
      const y2 = y + (h - h2) / 2;
      x = lerp(x, x2, f.sp); y = lerp(y, y2, f.sp); w = lerp(w, w2, f.sp); h = w / ASPECT;
    }
  }
  return { x, y, w, h, fade, fadeT };
}
function placeBox(p) {
  const { x, y, w, h, fade, fadeT } = boxAt(p);
  rect = { x, y, w, h };
  box.style.setProperty('--fade', fade.toFixed(3));
  box.style.setProperty('--fade-t', fadeT.toFixed(3));
  // Sin bordes esfumados no hace falta la máscara (se ve igual y la placa trabaja menos).
  if (LITE) box.classList.toggle('nofade', !isMobile() && fade < 0.001 && fadeT < 0.001);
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
    callouts.push({ ...c, k: pOf(view), view, label, path, dots });
  }
}
// Silueta del producto en la parada (src/masks.js), como tabla de sumas: cuánto del producto tapa un rectángulo.
const sat = {};
function satOf(view) {
  if (sat[view] !== undefined) return sat[view];
  const b64 = MASKS[view];
  if (!b64) return (sat[view] = null);
  const bits = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)), W1 = MASK_W + 1;
  const s = new Uint16Array(W1 * (MASK_H + 1));
  for (let y = 0; y < MASK_H; y++) for (let x = 0; x < MASK_W; x++) {
    const i = y * MASK_W + x, on = (bits[i >> 3] >> (i & 7)) & 1;
    s[(y + 1) * W1 + x + 1] = on + s[y * W1 + x + 1] + s[(y + 1) * W1 + x] - s[y * W1 + x];
  }
  return (sat[view] = s);
}
// Fracción del rectángulo (px del cuadro) que cae sobre el producto.
function coverOf(view, L, T, R, B) {
  const s = satOf(view);
  if (!s) return 0;
  const W1 = MASK_W + 1, cx = MASK_W / rect.w, cy = MASK_H / rect.h;
  const x0 = clamp(Math.floor(L * cx), 0, MASK_W), x1 = clamp(Math.ceil(R * cx), 0, MASK_W);
  const y0 = clamp(Math.floor(T * cy), 0, MASK_H), y1 = clamp(Math.ceil(B * cy), 0, MASK_H);
  const n = (x1 - x0) * (y1 - y0);
  return n ? (s[y1 * W1 + x1] - s[y0 * W1 + x1] - s[y1 * W1 + x0] + s[y0 * W1 + x0]) / n : 0;
}
// Segmentos rectos [x1, y1, x2, y2] (horizontales o verticales): se cruzan o corren pegados uno sobre otro.
function segHit(a, b) {
  const av = a[0] === a[2], bv = b[0] === b[2];
  const [ax0, ax1] = [Math.min(a[0], a[2]), Math.max(a[0], a[2])], [ay0, ay1] = [Math.min(a[1], a[3]), Math.max(a[1], a[3])];
  const [bx0, bx1] = [Math.min(b[0], b[2]), Math.max(b[0], b[2])], [by0, by1] = [Math.min(b[1], b[3]), Math.max(b[1], b[3])];
  if (av !== bv) return av ? a[0] > bx0 + 1 && a[0] < bx1 - 1 && b[1] > ay0 + 1 && b[1] < ay1 - 1 : b[0] > ax0 + 1 && b[0] < ax1 - 1 && a[1] > by0 + 1 && a[1] < by1 - 1;
  if (av) return Math.abs(a[0] - b[0]) < 8 && ay0 < by1 && by0 < ay1;
  return Math.abs(a[1] - b[1]) < 8 && ax0 < bx1 && bx0 < ax1;
}
const segInRect = (a, r) => Math.max(a[0], a[2]) > r[0] && Math.min(a[0], a[2]) < r[2] && Math.max(a[1], a[3]) > r[1] && Math.min(a[1], a[3]) < r[3];
const anchorAt = (name, f) => [D.anchors[name][f * 2] * rect.w, D.anchors[name][f * 2 + 1] * rect.h];

// Textos del recorrido: las etiquetas nunca se apoyan encima (se corren al costado o se esconden).
const textEls = $$('.steps .step > *, .duo-body > *');
function textBoxes() {
  const out = [];
  for (const el of textEls) {
    const r = el.getBoundingClientRect();
    if (r.width && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden') out.push(r);
  }
  return out;
}
// Las flechas se ven solo con el plano quieto (en la parada del texto): apenas el producto se mueve se apagan,
// así no se estiran mientras se scrollea.
const calloutO = (p, k) => clamp(1 - Math.abs(p - k) * 40);
// Borde derecho de la columna de texto de la parada k (todo el texto, se vea o no), solo lo que empieza a la
// izquierda de x. Para un ancho de pantalla dado no cambia al scrollear.
const colCache = new Map();
function colRight(k, x) {
  const key = k + ':' + innerWidth + ':' + Math.round(x / 8);
  if (colCache.has(key)) return colCache.get(key);
  let r = -Infinity;
  // Las paradas 06 y 07 comparten un texto fijo (.duo-body): también cuenta.
  const duo = document.querySelector('.duo .step[data-p="' + k + '"]') ? duoEls : [];
  for (const el of [...document.querySelectorAll('.tour .step[data-p="' + k + '"] > *'), ...duo]) {
    const bx = el.getBoundingClientRect();
    if (bx.width && bx.left < x) r = Math.max(r, bx.right);
  }
  if (colCache.size > 200) colCache.clear();
  colCache.set(key, r);
  return r;
}
let lastSY = 0;
function drawCallouts(p, f) {
  const { w, h } = rect;
  // Con la flecha EMPTY GEL a la vista y ninguna cápsula vacía, el display muestra el Ø (cápsula vacía) de muestra.
  const eg = callouts.find((c) => c.text === 'EMPTY GEL');
  disp.classList.toggle('hint', !!eg && !playing && !ui.level.includes(0) && calloutO(p, eg.k) > 0.3);
  const boxes = textBoxes();
  // En el celular: líneas y etiquetas ya puestas, para que las siguientes no las crucen.
  const placedSegs = [], placedRects = [];
  // El lugar se calcula una vez por situación (cuadro, tamaño, textos a la vista) y se guarda: buscarlo cuesta.
  const mkey = isMobile() ? [f, rect.w | 0, rect.h | 0, rect.x | 0, rect.y | 0, innerWidth, innerHeight, ...boxes.map((r) => (r.top | 0) + ',' + (r.left | 0))].join('|') : '';
  // La línea de estado también es un texto: las etiquetas no se le apoyan encima.
  // En el celular, con el producto quieto, las etiquetas tienen prioridad: si necesitan ese lugar la línea de estado
  // se corre (el display ya muestra lo mismo).
  const yieldSt = isMobile() && !playing;
  if (+statusEl.style.opacity > 0.05 && !yieldSt) { const r = statusEl.getBoundingClientRect(); boxes.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, st: true }); }
  // En el celular no hay lugar al costado del producto: las etiquetas tampoco tapan la pantalla del display.
  if (isMobile() && D.vis[f] > 0.3) {
    const q = D.quad.slice(f * 8, f * 8 + 8), xs = q.filter((_, i) => i % 2 === 0), ys = q.filter((_, i) => i % 2);
    boxes.push({ left: rect.x + Math.min(...xs) * w, right: rect.x + Math.max(...xs) * w, top: rect.y + Math.min(...ys) * h, bottom: rect.y + Math.max(...ys) * h, disp: true });
  }
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  // Lo que se ve del cuadro (en el celular el cuadro es más ancho que la pantalla).
  const pad = 14;
  const vx0 = -rect.x + pad, vx1 = -rect.x + innerWidth - pad;
  // En el celular las etiquetas pueden salir del cuadro (arriba y abajo del producto suele quedar lo libre).
  // Abajo, no más allá del texto de la parada (las etiquetas no se mezclan con él).
  const textTop = Math.min(innerHeight, ...boxes.filter((r) => !r.disp && r.top > rect.y + 40 && r.top < innerHeight).map((r) => r.top));
  const vy0 = isMobile() ? -rect.y + 64 + 14 : Math.max(-rect.y + 64, pad);
  const vy1 = isMobile() ? Math.min(textTop - rect.y - 8, h + 70) : Math.min(-rect.y + innerHeight, h) - pad;
  // Celular: una etiqueta ya ubicada no se corre; cuando un texto le pasa por encima se va apagando (del todo cuando
  // el texto la cubre entera), no antes.
  const textOnly = isMobile() ? boxes.filter((r) => !r.disp && !r.st) : [];
  // Con el texto de 06 ya suelto (subiendo), lo que se apagó queda apagado: no vuelve a aparecer cuando el texto pasó.
  // Al volver a subir, sí reaparecen a medida que el texto se aleja.
  const duoB = isMobile() ? duoEls[0]?.parentElement.getBoundingClientRect().top ?? 0 : 0;
  const goingUp = scrollY < lastSY;
  lastSY = scrollY;
  const coveredBy = (L, T, lw, lh) => {
    let d = 0;
    for (const r of textOnly) if (L < r.right && L + lw > r.left && T < r.bottom && T + lh > r.top) d = Math.max(d, Math.min(T + lh - r.top, r.bottom - T, lh));
    return clamp(1 - d / lh);
  };
  for (const c of callouts) {
    const o = playing === 'full' ? 0 : calloutO(p, c.k);
    const to = (isMobile() && c.mto) || c.to;
    c.label.style.opacity = o;
    c.path.style.opacity = o;
    c.dots.forEach((d) => (d.style.opacity = o));
    if (o <= 0) continue;
    // En el celular algunas no van en esta vista (mhide en views.js).
    if (c.mhide && isMobile()) { c.label.style.opacity = 0; c.path.style.opacity = 0; c.dots.forEach((d) => (d.style.opacity = 0)); continue; }
    // off / moff (views.js): el punto se corre al borde de la tecla, así la línea no tapa lo impreso (MODE, PUSH, 1·2·3).
    const off = isMobile() ? c.moff : c.off;
    const pts = c.from.map((n) => anchorAt(n, f)).map(([x, y]) => (off ? [x + off[0] * w, y + off[1] * h] : [x, y]));
    let lw = c.label.offsetWidth, lh = c.label.offsetHeight;
    let lx = clamp(to[0] * w, vx0 + lw / 2, vx1 - lw / 2);
    let ly = clamp(to[1] * h, vy0 + lh / 2, vy1 - lh / 2);
    // Si cae sobre un texto, se corre a la derecha del texto o, si ahí no entra, abajo; si tampoco, no se muestra.
    const m = 12;
    const hitAt = (x, y, w = lw, h = lh) => {
      const L = rect.x + x - w / 2, T = rect.y + y - h / 2;
      return boxes.find((r) => L < r.right + m && L + w > r.left - m && T < r.bottom + m && T + h > r.top - m);
    };
    let hidden = false, mul = 1;
    // side / mside (views.js): la etiqueta va pegada a lo que señala, a un lado, con una línea recta y corta.
    // No se reacomoda: si un texto o el encabezado le pasa por encima, se apaga.
    const side = isMobile() ? c.mside : c.side;
    if (side) {
      c.label.classList.remove('wrap'); c.label.style.width = '';
      // mwrap (celular): en dos renglones, para que entre al costado del vidrio.
      if (isMobile() && c.mwrap) {
        c.label.classList.add('wrap');
        const rg = document.createRange(); rg.selectNodeContents(c.label);
        const cs = getComputedStyle(c.label), tw = Math.max(...[...rg.getClientRects()].map((r) => r.width));
        c.label.style.width = Math.ceil(tw + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 2) + 'px';
      }
      lw = c.label.offsetWidth; lh = c.label.offsetHeight;
      const gap = (isMobile() ? c.mgap : c.gap) ?? 26;
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      const ax = xs.reduce((a, b) => a + b) / xs.length, ay = ys.reduce((a, b) => a + b) / ys.length;
      if (side === 'left') {
        // Igual que a la derecha: si señala algo del vidrio, la etiqueta va afuera, antes del borde izquierdo.
        let left = Math.min(...xs);
        if (D.vis[f] > 0.3) {
          const q = D.quad.slice(f * 8, f * 8 + 8), qx = q.filter((_, i) => i % 2 === 0).map((v) => v * w), qy = q.filter((_, i) => i % 2).map((v) => v * h);
          if (ax > Math.min(...qx) && ax < Math.max(...qx) && ay > Math.min(...qy) && ay < Math.max(...qy)) left = Math.min(left, Math.min(...qx));
        }
        lx = left - gap - lw / 2; ly = ay;
        if (isMobile()) lx = Math.max(lx, -rect.x + 7 + lw / 2);
      }
      else if (side === 'right') {
        // Si lo que señala está en el vidrio del display, la etiqueta va afuera, pasando el borde derecho del vidrio.
        let right = Math.max(...xs);
        if (D.vis[f] > 0.3) {
          const q = D.quad.slice(f * 8, f * 8 + 8), qx = q.filter((_, i) => i % 2 === 0).map((v) => v * w), qy = q.filter((_, i) => i % 2).map((v) => v * h);
          if (ax > Math.min(...qx) && ax < Math.max(...qx) && ay > Math.min(...qy) && ay < Math.max(...qy)) right = Math.max(right, Math.max(...qx));
        }
        lx = right + gap + lw / 2; ly = ay + ((isMobile() ? c.mdy : c.dy) ?? 0);
        // En el celular no se sale de la pantalla: si no entra, se arrima al borde (sin volver a pisar el vidrio de más).
        if (isMobile()) lx = Math.min(lx, -rect.x + innerWidth - 7 - lw / 2);
      }
      else if (side === 'below') { lx = (Math.min(...xs) + Math.max(...xs)) / 2; ly = Math.max(...ys) + (pts.length > 1 ? 22 : 0) + gap + lh / 2; }
      else {
        // Arriba: si lo que señala está en el vidrio del display, la etiqueta va justo arriba del vidrio (no lo tapa).
        let top = Math.min(...ys) - (pts.length > 1 ? 22 : 0);
        if (D.vis[f] > 0.3) {
          const q = D.quad.slice(f * 8, f * 8 + 8), qx = q.filter((_, i) => i % 2 === 0).map((v) => v * w), qy = q.filter((_, i) => i % 2).map((v) => v * h);
          if (ax > Math.min(...qx) && ax < Math.max(...qx) && ay > Math.min(...qy) && ay < Math.max(...qy)) top = Math.min(...qy);
        }
        lx = (Math.min(...xs) + Math.max(...xs)) / 2; ly = top - gap - lh / 2;
      }
      // malign (celular): 'end' = la etiqueta termina justo pasando el punto, 'start' = empieza justo antes (la línea
      // baja recta desde su borde); así tres etiquetas entran en una fila arriba del vidrio sin pisarse.
      const al = isMobile() ? c.malign : c.align;
      if (al === 'end') lx = ax + 12 - lw / 2; else if (al === 'start') lx = ax - 12 + lw / 2;
      const L = rect.x + lx - lw / 2, T = rect.y + ly - lh / 2;
      // El vidrio del display no cuenta: estas van pegadas a sus teclas, fuera de la pantalla.
      // Compu: si un texto la tapa, se esconde. Celular: se va apagando a medida que el texto le pasa por encima.
      const over = !isMobile() && boxes.some((r) => !r.disp && L < r.right + 6 && L + lw > r.left - 6 && T < r.bottom + 6 && T + lh > r.top - 6);
      if (isMobile()) mul = coveredBy(L, T, lw, lh);
      hidden = over || mul <= 0 || L < 6 || L + lw > innerWidth - 6 || T < 64 || T + lh > innerHeight;
      if (!hidden && isMobile()) {
        placedRects.push([lx - lw / 2, ly - lh / 2, lx + lw / 2, ly + lh / 2]);
        const ex = lx < ax ? lx + lw / 2 : lx - lw / 2;
        placedSegs.push(Math.abs(ax - lx) < lw / 2 - 4 ? [ax, ly, ax, ay] : [ex, ly, ax, ly]);
      }
    }
    // En compu quedan fijas mientras se scrollea: si su lugar cae sobre la columna del texto de esa parada, van pegadas
    // al borde de toda la columna (no al del renglón que pasa por al lado, que cambia y las hacía saltar). Si igual
    // un texto les pasa por encima, se esconden un momento.
    else if (!isMobile()) {
      const col = colRight(c.k, rect.x + pts[0][0]);
      const L = rect.x + lx - lw / 2;
      if (col > -Infinity && L < col + m) {
        const rx = col + m - rect.x + lw / 2;
        if (rx + lw / 2 < pts[0][0] - 8) lx = rx;
      }
      hidden = !!hitAt(lx, ly);
    }
    else {
      // En el celular el producto ocupa casi todo el ancho: la etiqueta busca el lugar libre (fuera de la silueta del
      // producto, de los textos y de las otras etiquetas) más cerca de lo que señala, sin que su línea cruce las de
      // las otras ni pase por encima de sus etiquetas. Prueba en una línea y en dos renglones (entra en los costados).
      const ax = pts.reduce((a, q) => a + q[0], 0) / pts.length, ay = pts.reduce((a, q) => a + q[1], 0) / pts.length;
      const segsOf = (x, y, w, h) => {
        if (Math.abs(ax - x) < w / 2 - 4) return [[ax, y + (ay > y ? h / 2 : -h / 2), ax, ay]];
        const ex = x < ax ? x + w / 2 : x - w / 2;
        return [[ex, y, ax, y], [ax, y, ax, ay]];
      };
      const find = (w, h) => {
        let best = null;
        for (let y = vy0 + h / 2; y <= vy1 - h / 2; y += 5) {
          for (let x = vx0 + w / 2; x <= vx1 - w / 2; x += 5) {
            const cov = coverOf(c.view, x - w / 2 - 9, y - h / 2 - 9, x + w / 2 + 9, y + h / 2 + 9); // con aire alrededor
            if (cov > 0.04) continue;
            // Lo más prolijo es una línea recta: alinearse con lo que señala pesa más que la distancia.
            const straight = Math.abs(ax - x) < w / 2 - 4;
            let s = (straight ? 0 : 60 + Math.abs(x - ax) * 1.5) + Math.abs(y - ay) * 0.6 + cov * 900;
            if (best && s >= best.s) continue;
            if (hitAt(x, y, w, h)) continue;
            const mine = segsOf(x, y, w, h);
            // Una línea horizontal que atraviesa el producto (etiqueta en la otra punta) cuesta según lo que cruza.
            for (const a of mine) if (a[1] === a[3]) s += coverOf(c.view, Math.min(a[0], a[2]), a[1] - 2, Math.max(a[0], a[2]), a[1] + 2) * Math.abs(a[2] - a[0]) * 1.5;
            // Hacia abajo, una línea larga cruza el panel de botones (hacia arriba solo el vidrio): también cuesta.
            if (y > ay) for (const a of mine) if (a[0] === a[2]) s += coverOf(c.view, a[0] - 2, Math.min(a[1], a[3]), a[0] + 2, Math.max(a[1], a[3])) * Math.abs(a[3] - a[1]) * 1.5;
            for (const a of mine) {
              for (const b of placedSegs) s += segHit(a, b) ? 400 : 0;
              for (const r of placedRects) s += segInRect(a, r) ? 400 : 0;
            }
            for (const b of placedSegs) s += segInRect(b, [x - w / 2 - 3, y - h / 2 - 3, x + w / 2 + 3, y + h / 2 + 3]) ? 400 : 0;
            if (!best || s < best.s) best = { x, y, s, w, h };
          }
        }
        return best;
      };
      const key = mkey + '#' + placedRects.length;
      // Fija mientras se lee: con el mismo cuadro y tamaño, la etiqueta se queda donde estaba (se mueve solo con el
      // producto) mientras ese lugar siga libre. Antes se buscaba de nuevo con cada píxel de scroll (el texto que
      // sube cambia lo libre) y las etiquetas saltaban de un lado a otro.
      // Solo en el panel y el display (06): ahí quedan quietas y se apagan con el texto. Las demás vistas, como antes.
      const fixedView = c.view === 'panel' || c.view === 'display';
      const skey = (fixedView ? [f, innerWidth, innerHeight] : [f, rect.w | 0, rect.h | 0, innerWidth, innerHeight]).join('|');
      const still = (b) => b && b.s < 600 && b.y - b.h / 2 >= vy0 - 1 && b.y + b.h / 2 <= vy1 + 1 && b.x - b.w / 2 >= vx0 - 1 && b.x + b.w / 2 <= vx1 + 1
        && !hitAt(b.x, b.y, b.w, b.h)
        && !segsOf(b.x, b.y, b.w, b.h).some((a) => placedSegs.some((s) => segHit(a, s)) || placedRects.some((r) => segInRect(a, r)))
        && !placedSegs.some((s) => segInRect(s, [b.x - b.w / 2 - 3, b.y - b.h / 2 - 3, b.x + b.w / 2 + 3, b.y + b.h / 2 + 3]));
      let best, frozen = false;
      // Ya ubicada en este cuadro: se queda ahí. Si un texto le pasa por encima, se apaga (no se corre).
      // (guardada en proporción del cuadro: si el producto crece cuando el texto se va, la etiqueta lo acompaña)
      if (fixedView && c.sk === skey && c.mbest && c.mbest.s < 600) { best = { ...c.mbest, x: (c.mbest.x * w) / c.mbest.fw, y: (c.mbest.y * h) / c.mbest.fh }; frozen = true; }
      else if (c.sk === skey && still(c.mbest)) best = c.mbest;
      else if (c.mk === key) best = c.mbest;
      else {
        // Tamaños en una línea y en dos renglones: se miden una vez por ancho de pantalla.
        if (c.sizeW !== innerWidth) {
          c.label.style.width = ''; c.label.classList.remove('wrap'); const w1 = c.label.offsetWidth, h1 = c.label.offsetHeight;
          // En dos renglones la caja queda del ancho del renglón más largo (sola no se achica al cortar el texto).
          c.label.style.width = ''; c.label.classList.add('wrap');
          const rg = document.createRange(); rg.selectNodeContents(c.label);
          const cs = getComputedStyle(c.label), tw = Math.max(...[...rg.getClientRects()].map((r) => r.width));
          c.wrapW = Math.ceil(tw + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 2);
          c.label.style.width = c.wrapW + 'px';
          c.sizes = [w1, h1, c.label.offsetWidth, c.label.offsetHeight]; c.sizeW = innerWidth;
        }
        const [w1, h1, w2, h2] = c.sizes;
        const one = find(w1, h1), two = w2 < w1 - 8 ? find(w2, h2) : null;
        best = two && (!one || two.s + 30 < one.s) ? { ...two, wrap: true } : one;
        if (best) { best.fw = w; best.fh = h; }
        c.mk = key; c.mbest = best;
      }
      c.sk = skey;
      c.label.classList.toggle('wrap', !!best?.wrap);
      c.label.style.width = best?.wrap ? c.wrapW + 'px' : '';
      // Si no queda un lugar limpio (sin cruces), mejor no mostrarla.
      if (best && best.s < 600 && frozen && (mul = coveredBy(rect.x + best.x - best.w / 2, rect.y + best.y - best.h / 2, best.w, best.h)) <= 0) hidden = true;
      else if (best && best.s < 600) {
        lx = best.x; ly = best.y; lw = best.w; lh = best.h;
        placedSegs.push(...segsOf(lx, ly, lw, lh));
        placedRects.push([lx - lw / 2, ly - lh / 2, lx + lw / 2, ly + lh / 2]);
      } else hidden = true;
    }
    // 05 en el celular: una vez que el texto le pasó por encima queda apagada (no vuelve a asomar debajo del texto);
    // si se vuelve a subir y el texto queda otra vez abajo de la etiqueta, reaparece.
    if (isMobile() && c.view === 'under' && !hidden) {
      const st = document.querySelector('.step[data-p="4"]')?.firstElementChild?.getBoundingClientRect().top ?? Infinity;
      if (st > rect.y + ly + lh / 2) c.mulMin = 1; else { c.mulMin = Math.min(c.mulMin ?? 1, mul); mul = c.mulMin; if (mul <= 0) hidden = true; }
    }
    if (isMobile() && (c.view === 'panel' || c.view === 'display')) {
      if (duoB < 0 && !goingUp) { c.mulMin = Math.min(c.mulMin ?? 1, hidden ? 0 : mul); mul = c.mulMin; if (mul <= 0) hidden = true; }
      else c.mulMin = hidden ? 0 : mul;
    }
    if (hidden) {
      c.label.style.opacity = 0; c.path.style.opacity = 0; c.dots.forEach((d) => (d.style.opacity = 0));
      continue;
    }
    if (mul < 1) { const om = o * mul; c.label.style.opacity = om; c.path.style.opacity = om; c.dots.forEach((d) => (d.style.opacity = om)); }
    // Lado de la etiqueta respecto de lo que señala (con varias piezas, del centro del grupo): la línea sale de ese borde.
    const leftOfAnchor = lx < pts.reduce((a, q) => a + q[0], 0) / pts.length;
    const gap = 10;
    const ex = leftOfAnchor ? lx + lw / 2 + gap : lx - lw / 2 - gap;
    c.label.style.transform = `translate(${lx - lw / 2}px, ${ly - lh / 2}px)`;
    // Las que siguen tampoco se apoyan sobre esta.
    const L = rect.x + lx - lw / 2, T = rect.y + ly - lh / 2;
    boxes.push({ left: L, right: L + lw, top: T, bottom: T + lh });
    let d = '';
    if (pts.length > 1) {
      // Varias piezas (teclas 1·2·3, cápsulas): las líneas se juntan cerca de las piezas y sale una sola hasta la etiqueta.
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), mx = (x0 + x1) / 2;
      const up = ly < ys.reduce((a, b) => a + b) / ys.length;
      const by = up ? Math.min(...ys) - 22 : Math.max(...ys) + 22;
      // Con la etiqueta justo arriba o abajo del grupo, la línea sale derecho de su borde.
      d = Math.abs(mx - lx) < lw / 2 - 4 ? `M${mx},${ly + (up ? lh / 2 : -lh / 2)} V${by} M${x0},${by} H${x1}` : `M${ex},${ly} H${mx} V${by} M${x0},${by} H${x1}`;
      for (const [x, y] of pts) d += ` M${x},${by} V${y}`;
    } else {
      const [x, y] = pts[0];
      // Etiqueta justo arriba o abajo de lo que señala: la línea sale derecho de su borde.
      if (Math.abs(x - lx) < lw / 2 - 4) d = `M${x},${ly + (y > ly ? lh / 2 : -lh / 2)} V${y}`;
      else d = Math.abs(y - ly) < 2 ? `M${ex},${ly} H${x}` : `M${ex},${ly} H${x} V${y}`;
    }
    c.path.setAttribute('d', d);
    c.dots.forEach((dot, i) => { dot.setAttribute('cx', pts[i][0]); dot.setAttribute('cy', pts[i][1]); });
  }
  if (yieldSt) {
    const s = statusEl.getBoundingClientRect(), m = 6;
    statusEl.classList.toggle('yield', placedRects.some((r) => rect.x + r[0] < s.right + m && rect.x + r[2] > s.left - m && rect.y + r[1] < s.bottom + m && rect.y + r[3] > s.top - m));
  } else statusEl.classList.remove('yield');
}

// Táctil: lo que está transparente se saca del todo, así no ocupa capas ni se recalcula mientras gira el producto.
const showIf = (el, on) => { const v = on ? '' : 'hidden'; if (el.style.visibility !== v) el.style.visibility = v; };
function hideCallouts() {
  for (const c of callouts) { const on = +c.label.style.opacity > 0; for (const el of [c.label, c.path, ...c.dots]) showIf(el, on); }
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
  // Arranca apagado: cuando el producto ya está en pantalla, un momento después se prende solo (animación de encendido).
  if (!booted && bootAt && performance.now() >= bootAt && vis > 0.4 && stageVisible) {
    booted = true;
    disp.classList.remove('off');
    if (lastP < WAKE_P) park(); else act('power', true);
  }
  if (!booted && bootAt) dirty = true;
  if (!playing) return;
  // En standby el clip corre hasta que el logo queda quieto y ahí se frena.
  const held = parked && action.currentTime >= HOLD;
  if (held && !action.paused) action.pause();
  if (parked && !held) dirty = true;
  // El encendido automático que quedó a medias (se bajó rápido y el display ya no se ve) se da por terminado: si no,
  // seguía al llegar a 06 y borraba lo que se había elegido, y mientras tanto la rueda no volvía a I.
  if (playing === 'power' && quietClip && !parked && vis <= 0) return stopClip();
  const want = vis > 0 && stageVisible;
  if (want && action.paused && !action.ended && !held) action.play().catch(() => {});
  if (!want && !action.paused) action.pause();
}
mountDisplay(disp);
const BOOT_MS = 1000; // cuánto espera, con el producto ya dibujado, para prenderse
let booted = false, bootAt = 0;
// Standby arriba de todo: el encendido se frena con el logo (clips/power.mp4: negro hasta 1,5 s, el logo sube y queda
// quieto a los 2 s). Al bajar del inicio termina de prenderse; al volver arriba de todo el logo vuelve a subir.
const HOLD = 2.2, PARK_FROM = 1.1, PARK_P = 0.06, WAKE_P = 0.15;
let parked = false;
function park() {
  if (parked || (playing && playing !== 'power')) return;
  parked = true;
  if (playing !== 'power') {
    act('power', true);
    parked = true;
    action.addEventListener('loadedmetadata', () => { if (parked) action.currentTime = PARK_FROM; }, { once: true });
  } else if (action.currentTime > HOLD) action.currentTime = PARK_FROM;
  setStatus('STANDBY');
  dirty = true;
}
function wake() {
  if (!parked) return;
  parked = false;
  if (playing !== 'power') return;
  // Lo que queda del clip es el logo quieto: se salta a su último segundo y medio y se prende la interfaz.
  const end = (action.duration || 6.6) - 1.5;
  if (action.currentTime < end) action.currentTime = Math.max(HOLD, end);
  action.play().catch(() => {});
  dirty = true;
}
disp.classList.add('off');

// ---------- Teclas: cambian el display y lo dejan así; arriba se lee qué pasa ----------
// Los videos quedan para lo que es animación: encender, dispensar (la vaca) y la cápsula vacía.
const GELS = ['BLUE', 'ORANGE', 'PINK'];
const HUE = ['184deg', '0deg', '-57deg']; // las gotas del video son naranjas: se tiñen con el color del gel elegido
const ready = () => `READY · GEL ${ui.gel} · ${ui.manual ? 'MANUAL DOSE' : 'DOSE ' + doseName()}`;
const CLIPS = {
  // El video completo de la interfaz (0:56), con sus tiempos medidos cuadro a cuadro. Tiene una sola tanda de gotas
  // (se sacaron de 13,3 s a 23,8 s del original de 1:06, igual que en el clip de push).
  full: [[0, 'POWER ON'], [2.4, 'HELLO.'], [7.7, 'READY · GEL 2 · DOSE MEDIUM'], [9.7, 'PUSH'], [10.3, 'DISPENSING · GEL 2 · MEDIUM DOSE'], [13.5, 'DONE. MOO!'],
    [16, 'READY · GEL 2 · DOSE MEDIUM'], [20.2, 'DOSE → SHORT'], [25.1, 'DOSE → MEDIUM'], [28, 'DOSE → FULL'], [31.3, 'MODE → MANUAL DOSE'],
    [36.1, 'GEL 1 · BLUE'], [38.9, 'GEL 3 · PINK'], [44.1, 'GEL 1 · BLUE'], [53.3, 'GEL 1 · EMPTY']],
  power: [[0, 'POWER ON'], [2.4, 'HELLO.']],
  push: [[0, 'PUSH'], [0.6, 'DISPENSING'], [3.7, 'DONE. MOO!']], // una sola tanda de gotas
  empty: [[0, 'GEL 1 · LOW'], [2.2, 'GEL 1 · EMPTY'], [11, 'TURN THE WHEEL · SWAP THE CAPSULE']],
};
let via = 'push'; // push o sensor: se dispensa apretando PUSH o pasando la mano por debajo
const cueText = (t) => (playing !== 'push' ? t : t === 'PUSH' && via === 'sensor' ? 'HAND DETECTED' : t === 'DISPENSING' ? `DISPENSING · GEL ${ui.gel} · ${ui.manual ? 'MANUAL' : doseName() + ' DOSE'}` : t);
const setStatus = (t) => { statusEl.querySelector('b').textContent = t; };
// Cada marca del clip suena una sola vez: se lleva la cuenta por número de marca, no por el texto
// (antes, tocar una tecla mientras dispensaba cambiaba el texto y el sonido se repetía encima).
let cueI = -1, fresh = false, quietClip = false;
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
  $$('[data-eject]').forEach((b) => b.setAttribute('aria-pressed', !!wq));
  if (wheel !== ui.gel && !wq) turnWheel(ui.gel); // la rueda sigue al gel elegido
  const fullBtn = $('.play[data-act="full"] span');
  if (fullBtn) fullBtn.textContent = playing === 'full' ? 'stop the demo' : 'play the full demo';
  if (knob) knob.style.setProperty('--a', `${-135 + 270 * ui.dose}deg`);
  renderUI();
  dirty = true; // las lucecitas del panel siguen al gel elegido
}
// Dónde se eligió el gel: al alejarse de ahí, todo vuelve al gel 1, que es como están renderizados los cuadros
// (rueda en I y lucecita 1), así al volver la animación no salta.
let selAt = null;
function selectGel(n) {
  ui.gel = n;
  selAt = lastP;
  sounds.gel(n);
  flash(ui.level[n - 1] ? `GEL ${n} · ${GELS[n - 1]}` : `GEL ${n} · EMPTY · SWAP THE CAPSULE`);
  sync();
}
function toggleMode() {
  ui.manual = !ui.manual;
  sounds.key();
  flash(ui.manual ? 'MODE → MANUAL · PRESS PUSH' : `MODE → AUTO · HAND SENSOR · ${doseName()}`);
  sync();
}
// La perilla: girarla para los costados mueve la dosis; un toque salta al paso siguiente.
const STEPS = [0.12, 0.45, 1];
function setDose(v, jump = false) {
  const before = Math.round(ui.dose * 10);
  ui.dose = Math.round(clamp(v, 0.05, 1) * 100) / 100;
  if (jump) sounds.dose();
  else if (Math.round(ui.dose * 10) !== before) sounds.detent();
  ui.manual = false;
  flash(`DOSE → ${doseName()}`);
  sync();
}
function stepDose(dir) {
  if (dir) return setDose(Math.round(ui.dose * 10) / 10 + dir * 0.1);
  const next = STEPS.find((s) => s > ui.dose + 0.01) ?? STEPS[0];
  setDose(next, true);
}
function push(from = 'push') {
  if (playing === 'push') return;
  // En modo manual el sensor no dispensa: ve la mano y pide apretar PUSH.
  if (from === 'sensor' && ui.manual) { sounds.key(); flash('HAND DETECTED · MANUAL MODE · PRESS PUSH'); return; }
  via = from;
  const n = ui.gel;
  if (!ui.level[n - 1]) {
    sounds.empty();
    flash(`GEL ${n} · EMPTY · SWAP THE CAPSULE`);
    // Cápsula nueva al rato, para que se pueda seguir probando.
    setTimeout(() => { ui.level[n - 1] = 10; sounds.wheel(); flash(`NEW CAPSULE · GEL ${n} FULL`); sync(); }, 1900);
    return;
  }
  disp.style.setProperty('--hue', HUE[n - 1]);
  act('push');
}
function control(name, arg) {
  pressKey(name, arg);
  if (!booted) { booted = true; disp.classList.remove('off'); }
  if (name === 'gel') selectGel(arg);
  else if (name === 'mode') toggleMode();
  else if (name === 'dose') stepDose(arg);
  else if (name === 'push' || name === 'sensor') push(name);
  else act(name);
}
function act(name, quiet) {
  if (name === 'full' && playing === 'full') return stopClip();
  parked = false;
  playing = name;
  quietClip = !!quiet; // el encendido automático (al entrar y al scrollear) no suena: no se entendía de dónde venía
  fresh = true; // hasta que cargue el clip nuevo, el tiempo del video es el del anterior
  action.src = (name === 'full' ? '/assets/video/interface-full.mp4' : `/assets/video/clips/${name}.mp4`) + qv();
  action.play().catch(() => {});
  if (name !== 'push') disp.style.setProperty('--hue', '0deg');
  disp.classList.add('acting');
  disp.classList.toggle('full', name !== 'push'); // encender, vaciar y el video completo ocupan todo el display
  stage.classList.add('live');
  clearTimeout(flash.t);
  cueI = 0;
  const t = cueText(CLIPS[name][0][1]);
  setStatus(t);
  if (!quietClip) cueSound(t);
  sync();
  dirty = true;
}
// En la demo completa el producto acompaña al video: la perilla gira, se prende la lucecita del gel
// y cada tecla que se aprieta en el video se marca un momento sobre el producto.
const DOSES = { SHORT: 0.15, MEDIUM: 0.45, FULL: 0.9 };
function hit(action, arg) {
  const h = hotspots.find((x) => x.action === action && (arg == null || x.arg === arg));
  if (!h) return;
  pressKey(action, arg);
  h.until = performance.now() + 650;
  h.b.classList.remove('hit');
  void h.b.offsetWidth; // vuelve a arrancar la animación
  h.b.classList.add('hit');
  clearTimeout(h.hitT);
  h.hitT = setTimeout(() => h.b.classList.remove('hit'), 650);
  dirty = true;
}
function demoCue(t) {
  let m;
  if (t.startsWith('READY')) Object.assign(ui, { gel: +t.match(/GEL (\d)/)[1], dose: DOSES.MEDIUM, manual: false });
  else if (t === 'PUSH') hit('push');
  else if ((m = t.match(/^DOSE → (\w+)/))) { ui.dose = DOSES[m[1]]; hit('dose'); }
  else if (t.startsWith('MODE')) { ui.manual = true; hit('mode'); }
  else if ((m = t.match(/^GEL (\d) · (BLUE|ORANGE|PINK)/))) { ui.gel = +m[1]; selAt = lastP; hit('gel', ui.gel); }
  else if (t.endsWith('EMPTY')) ui.level[0] = 0;
  sync();
}
function stopClip() {
  action.pause();
  playing = null;
  disp.classList.remove('acting', 'full');
  setStatus(ready());
  stage.classList.remove('live');
  sync();
}
action.addEventListener('loadeddata', () => { fresh = false; });
action.addEventListener('timeupdate', () => {
  if (!playing || fresh || parked) return;
  const cues = CLIPS[playing];
  let i = -1;
  cues.forEach(([t], k) => { if (action.currentTime >= t) i = k; });
  if (i > cueI) {
    cueI = i;
    const t = cueText(cues[i][1]);
    setStatus(t);
    if (!quietClip) cueSound(t);
    if (playing === 'full') demoCue(t);
  }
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
  else if (was === 'power' || was === 'full') Object.assign(ui, { gel: 1, dose: 0.45, manual: false, level: [6, 9, 8] });
  sync();
  setTimeout(() => { if (!playing) { setStatus(ready()); stage.classList.remove('live'); dirty = true; } }, 1400);
});
$$('[data-act]').forEach((b) => b.addEventListener('click', () => control(b.dataset.act)));
$$('[data-gel]').forEach((b) => b.addEventListener('click', () => { if (!wq) control('gel', +b.dataset.gel); }));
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
  // Durante la demo completa las marcas quedan quietas, como siempre: la que se aprieta en el video se tiñe un momento
  // y la tecla del render baja y sube.
  // Las teclas se tocan solo desde arriba (display): ahí se ven derechas y las marcas calzan con cada tecla.
  // En el panel (en perspectiva) solo quedan las lucecitas del gel elegido.
  const o = clamp(1 - Math.abs(p - pOf('display')) * 5);
  ledO = Math.max(clamp(1 - Math.abs(p - pOf('panel')) * 5), clamp(1 - Math.abs(p - pOf('display')) * 5));
  // El aro de la perilla sigue el tamaño de la perilla en el cuadro (se mide con la distancia entre teclas).
  const off = LITE && o === 0 && !hotspots.some((h) => h.until > performance.now());
  const k1 = anchorAt('key1', f), k2 = anchorAt('key2', f);
  const sp = Math.hypot(k1[0] - k2[0], k1[1] - k2[1]);
  // Medido en la foto de arriba (ajuste de círculo sobre el moleteado): la perilla, el círculo chico dentro del dial,
  // mide 0,6 de la distancia entre teclas y su centro queda 0,066 de esa distancia más abajo que el ancla.
  if (!off) knob.style.setProperty('--r', clamp(sp * 0.6 + 10, 18, 150).toFixed(1) + 'px'); // un poco más grande que la perilla: no la tapa
  for (const h of hotspots) {
    if (LITE) showIf(h.b, !off);
    if (off) { h.b.style.opacity = 0; h.b.tabIndex = -1; h.b.style.pointerEvents = 'none'; continue; }
    const [x, y0] = anchorAt(h.anchor, f);
    const y = h.action === 'dose' ? y0 + sp * 0.066 : y0;
    if (h.action !== 'dose') {
      // Del tamaño de la tecla (vista de arriba: ancho 0.65 y alto 0.55 de la distancia entre teclas; MODE es más baja).
      const kw = Math.max(28, sp * 0.65), kh = Math.max(20, sp * (h.action === 'mode' ? 0.27 : 0.55));
      Object.assign(h.b.style, { width: kw + 'px', height: kh + 'px', left: -kw / 2 + 'px', top: -kh / 2 + 'px', borderRadius: '4px' });
    }
    h.b.style.transform = `translate(${x}px, ${y}px)`;
    // En la demo completa la tecla que aprieta el video se ve un momento.
    h.b.style.opacity = Math.max(o, h.until > performance.now() ? ledO : 0);
    h.b.tabIndex = o > 0.5 ? 0 : -1;
    h.b.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
  }
  ctrl = o;
  statusEl.style.opacity = Math.max(o, playing ? clamp(1 - Math.abs(p - pOf('display')) * 1.2) : 0, wq ? clamp(1 - Math.abs(p - pOf(wq.view)) * 5) : 0);
  if (LITE) showIf(statusEl, +statusEl.style.opacity > 0);
}
let ctrl = 0, ledO = 0; // qué tanto se ven las teclas (display) y las lucecitas (panel y display)
// Lucecitas sobre 1·2·3: la del gel elegido se prende en naranja tenue, solo en la parte de los controles
// (panel y display). Su tamaño sigue la distancia entre teclas en el cuadro.
const leds = [1, 2, 3].map(() => {
  const i = document.createElement('i');
  i.className = 'gled';
  $('.box .hots').appendChild(i);
  return i;
});
// La lucecita va dibujada en una imagen chica (mismo degradado que .gled); el de CSS trababa la primera vez que aparecía.
{
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = 120;
  const gr = x.createRadialGradient(60, 60, 0, 60, 60, 60 * Math.SQRT2);
  for (const [at, col] of [[0, '#ffb27a'], [0.09, '#ffb27a'], [0.17, 'rgba(244,104,40,.9)'], [0.32, 'rgba(236,91,37,.32)'], [0.52, 'rgba(236,91,37,.08)'], [0.7, 'rgba(236,91,37,0)']]) gr.addColorStop(at, col);
  x.fillStyle = gr;
  x.fillRect(0, 0, 120, 120);
  for (const el of leds) el.style.background = `url(${c.toDataURL()}) center / 100% 100%`;
}
function placeLeds(f) {
  const a = anchorAt('key1', f), b = anchorAt('key2', f);
  const s = Math.hypot(a[0] - b[0], a[1] - b[1]) / 60;
  leds.forEach((el, i) => {
    const [x, y] = anchorAt('gled' + (i + 1), f);
    el.style.transform = `translate(${x}px, ${y}px) scale(${s.toFixed(3)})`;
    el.style.opacity = ui.gel === i + 1 ? Math.min(ledO, D.vis[f]) : 0;
  });
}
// ---------- Cápsulas: la rueda del costado y la cápsula que sale ----------
// Rueda de expulsión con I, II y III. Elegir un gel gira la rueda hasta ese número (select); "eject" la aprieta
// (press) y, visto desde atrás (03), sube esa cápsula y la vuelve a bajar después de un rato (swap).
// Cuadros de KeyShot (assets/frames/eject): <vista>-c<n>-NN.webp. Cada c<n> arranca en I y gira hasta n
// (10 cuadros por cuarto de vuelta, con aceleración: c3-10 es justo II; se pasan a ~30 por segundo, como un video),
// sigue con 4 de apretado y, atrás, 11 de la cápsula.
// En reposo en II o III hay foto 4K propia (still/<vista>-w<n>.webp).
const ROMAN = ['I', 'II', 'III'];
const KNOB_STEP = 10, KNOB_PUSH = 4, CAP_N = 11;
const EJ_VIEWS = ['side', 'back'];
const seqN = (view, n) => KNOB_STEP * (n - 1) + KNOB_PUSH + (view === 'back' ? CAP_N : 0);
const GEL_NAMES = ['FRESH', 'CITRUS', 'ROSE'];
// Cuadros de a..b de la secuencia c<n>; el 0 es la rueda en I (el cuadro del recorrido).
const run = (n, a, b) => { const out = []; for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) out.push(i ? [n, i] : null); return out; };
const S = KNOB_STEP;
const REST = [null, null, [2, S], [3, 2 * S]];
const TURNS = { '1-2': run(2, 1, S), '1-3': run(3, 1, 2 * S), '2-3': run(3, S + 1, 2 * S), '2-1': run(2, S - 1, 0), '3-1': run(3, 2 * S - 1, 0), '3-2': run(3, 2 * S - 1, S) };
const T_TURN = 34, T_PUSH = 45, T_OUT = 520, T_HOLD = 2400, T_IN = 560;
const ejImgs = {};
// Táctil: los cuadros de la rueda se abren solo para la animación que se va a ver, y se sueltan después.
const ejBlobs = {}, ejOpening = new Set();
let ejWant = new Set();
const ejKey = (view, ref) => `${view}-${ref[0]}-${ref[1]}`;
function openEject(key) {
  if (!ejWant.has(key) || ejImgs[key] || ejOpening.has(key) || !ejBlobs[key]) return;
  ejOpening.add(key);
  decodeFrame(ejBlobs[key]).then((b) => {
    ejOpening.delete(key);
    if (!ejWant.has(key)) { b.close?.(); return; }
    ejImgs[key] = b;
    dirty = true;
  }, () => ejOpening.delete(key));
}
function needEject(keys) {
  ejWant = new Set(keys);
  for (const [k, im] of Object.entries(ejImgs)) if (!ejWant.has(k)) { im.close?.(); delete ejImgs[k]; }
  for (const k of ejWant) openEject(k);
}
let lastWh = null; // lo último que se dibujó de la rueda: se sostiene si el cuadro que sigue todavía no se abrió
let wheel = ui.gel; // número en el que quedó la rueda
let wq = null;      // animación en curso: { view, list: [{ ref, ms, fx }], i, t, end }
let wRef = null;    // cuadro que se ve ahora durante la animación
function loadEject(view) {
  loadEject.done = loadEject.done || {};
  if (loadEject.done[view]) return;
  loadEject.done[view] = true;
  const w = width === 2048 ? 1920 : width >= 1600 ? 1600 : 960; // 1920: el render original de la rueda, sin achicar
  if (LITE) { // solo se bajan; se abren al usar la rueda (needEject)
    const keys = [];
    for (let n = 1; n <= 3; n++) for (let i = 1; i <= seqN(view, n); i++) keys.push([n, i]);
    const next = async () => {
      while (keys.length) {
        const [n, i] = keys.shift(), key = `${view}-${n}-${i}`;
        try { const r = await fetch(`/assets/frames/eject/${w}/${view}-c${n}-${String(i).padStart(2, '0')}.webp${qv()}`); if (r.ok) { ejBlobs[key] = await r.blob(); openEject(key); } } catch (e) { /* sin red */ }
      }
    };
    urgent++;
    Promise.all([0, 1, 2, 3].map(next)).then(() => urgent--);
    return;
  }
  for (let n = 1; n <= 3; n++) for (let i = 1; i <= seqN(view, n); i++) {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => { ejImgs[`${view}-${n}-${i}`] = im; dirty = true; };
    im.src = `/assets/frames/eject/${w}/${view}-c${n}-${String(i).padStart(2, '0')}.webp${qv()}`;
  }
}
const ejView = () => EJ_VIEWS.reduce((a, b) => (Math.abs(lastP - pOf(b)) < Math.abs(lastP - pOf(a)) ? b : a));
function playWheel(view, list, end) {
  if (LITE) needEject([...list.map((l) => l.ref), REST[wheel]].filter(Boolean).map((r) => ejKey(view, r)));
  wq = { view, list, i: 0, t: performance.now(), end };
  wRef = list[0].ref;
  list[0].fx?.();
  stage.classList.add('live');
  dirty = true;
  sync();
}
function tickWheel(now) {
  while (wq && now - wq.t >= wq.list[wq.i].ms) {
    // Táctil: si el cuadro que sigue no está abierto, lo espera (hasta 1,5 s) en vez de saltearlo.
    const nx = LITE && wq.list[wq.i + 1]?.ref;
    if (nx && !ejImgs[ejKey(wq.view, nx)]) {
      wq.wait = wq.wait || now;
      if (now - wq.wait < 1500) { wq.t = now - wq.list[wq.i].ms; return; }
    } else wq.wait = 0;
    wq.t += wq.list[wq.i].ms;
    wq.i++;
    if (wq.i >= wq.list.length) { const end = wq.end; wq = null; wRef = null; end?.(); sync(); return; }
    wRef = wq.list[wq.i].ref;
    wq.list[wq.i].fx?.();
  }
}
// Select: la rueda va hasta el gel elegido. Si no se está mirando la rueda, cambia sin animación.
function turnWheel(n) {
  const from = wheel;
  wheel = n;
  const view = ejView();
  if (Math.abs(lastP - pOf(view)) > 0.08) return;
  loadEject(view);
  // El clic de la rueda suena al llegar a cada número (cada S cuadros), no en cada cuadro.
  const list = TURNS[`${from}-${n}`].map((ref) => ({ ref, ms: T_TURN, fx: (ref ? ref[1] % S === 0 : true) ? () => sounds.detent() : null }));
  list[0].fx = () => { sounds.detent(); setStatus(`SELECT ${ROMAN[n - 1]} · GEL ${n} · ${GEL_NAMES[n - 1]}`); };
  playWheel(view, list, () => flash(`CAPSULE ${ROMAN[n - 1]} SELECTED · GEL ${n} · ${GEL_NAMES[n - 1]}`));
}
// Press + swap: se aprieta la rueda; desde atrás sube la cápsula, espera y vuelve a bajar.
function eject() {
  if (wq) return;
  const view = ejView(), n = wheel, nt = KNOB_STEP * (n - 1), cap = view === 'back';
  const name = `GEL ${n} · ${GEL_NAMES[n - 1]}`;
  loadEject(view);
  const list = [];
  for (let j = 1; j <= KNOB_PUSH; j++) list.push({ ref: [n, nt + j], ms: T_PUSH, fx: j === 1 ? () => { setStatus(`PRESS ${ROMAN[n - 1]} · ${name}`); sounds.key(); } : null });
  const np = nt + KNOB_PUSH; // la rueda hundida
  if (cap) {
    for (let j = 1; j <= CAP_N; j++) list.push({ ref: [n, np + j], ms: T_OUT / CAP_N, fx: j === 1 ? () => { setStatus(`CAPSULE ${ROMAN[n - 1]} OUT · ${name}`); sounds.eject(); } : null });
    list[list.length - 1].ms = T_HOLD;
    for (let j = CAP_N - 1; j >= 0; j--) list.push({ ref: [n, np + j], ms: T_IN / CAP_N, fx: j === CAP_N - 1 ? () => sounds.slide() : j === 0 ? () => sounds.seat() : null });
  } else {
    list[list.length - 1].ms = 900;
    list[list.length - 1].fx = () => setStatus(`CAPSULE ${ROMAN[n - 1]} OUT · ${name}`);
  }
  for (let j = KNOB_PUSH - 1; j >= 1; j--) list.push({ ref: [n, nt + j], ms: T_PUSH });
  list.push({ ref: REST[n], ms: 1 });
  playWheel(view, list, () => {
    if (cap) { ui.level[n - 1] = 10; flash(`NEW CAPSULE · ${name} · FULL`); }
    else flash(`${name} READY TO SWAP · SEE IT FROM THE BACK`);
  });
}
// Qué se dibuja en el plano de la rueda o de las cápsulas: la animación, o la rueda quieta en su número.
function wheelImage(f) {
  for (const v of EJ_VIEWS) {
    if (f !== KEYF[pOf(v)]) continue;
    const busy = wq && wq.view === v;
    const ref = busy ? wRef : REST[wheel];
    if (!ref) return null;
    if (!busy && wantsStill()) {
      const name = `${v}-w${wheel}`;
      loadStill(name);
      if (stills[name]) return { im: stills[name], hd: true };
    }
    const im = ejImgs[`${v}-${ref[0]}-${ref[1]}`];
    if (!im && LITE && lastWh?.im.width) return lastWh;
    return im ? { im, hd: false } : null;
  }
  return null;
}
$$('[data-eject]').forEach((b) => b.addEventListener('click', eject));

sync();

// ---------- Teclas y perilla sobre la foto de arriba ----------
// Teclas: pedazos de un render 4K de la misma cámara (assets/frames/press, tools/frames.mjs --press) con cada tecla
// hundida; al tocar, la tecla baja y vuelve. Perilla: solo la pieza que sobresale (tapa blanca y moleteado) gira
// sobre la foto 4K hasta la dosis nueva; el aro y la barra de la base quedan quietos. La foto es la dosis media.
const KNOB = { x: 0.41948, y: 0.65591, r: 0.0172 }; // centro y radio de la perilla en la foto (fracciones del ancho)
const PRESS_MS = [60, 120, 140]; // bajar, quedarse abajo, volver
const pressAt = {};
const pressImgs = {};
const KEY_OF = { gel: (n) => 'key-' + n, mode: () => 'mode', push: () => 'push' };
let knobShown = null, knobT = 0;
function pressKey(action, arg) {
  const k = KEY_OF[action]?.(arg);
  if (!k) return;
  pressAt[k] = performance.now();
  dirty = true;
}
function loadPress() {
  if (loadPress.done || !D.press) return;
  loadPress.done = true;
  for (const file of Object.keys(D.press.rects)) {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => { pressImgs[file] = im; dirty = true; };
    im.src = `/assets/frames/press/${file}.webp${qv()}`;
  }
}
function drawPress(pw, ph, still) {
  const R = D.press?.rects;
  if (!R) return;
  loadPress();
  const now = performance.now();
  const put = (file, r, a) => {
    const im = pressImgs[file];
    if (!im || !r || a <= 0) return;
    // Imagen y lugar tienen que ser de la misma versión: si la proporción no coincide (frames.json viejo con
    // recortes nuevos, por ejemplo durante una publicación) no se dibuja, en vez de verse una tecla estirada.
    const ar = (r[2] * pw) / (r[3] * ph), ai = im.width / im.height;
    if (Math.abs(ar / ai - 1) > 0.06) return;
    g.globalAlpha = Math.min(1, a);
    g.drawImage(im, r[0] * pw, r[1] * ph, r[2] * pw, r[3] * ph);
    g.globalAlpha = 1;
  };
  const [d, h, u] = PRESS_MS;
  for (const [k, t0] of Object.entries(pressAt)) {
    const t = now - t0;
    if (t > d + h + u) { delete pressAt[k]; dirty = true; continue; }
    put(k, R[k], t < d ? t / d : t < d + h ? 1 : 1 - (t - d - h) / u);
    dirty = true;
  }
  // La perilla sigue a la dosis: gira rápido y frena al llegar.
  const goal = 270 * (ui.dose - 0.45);
  const dt = Math.min(64, now - (knobT || now));
  knobT = now;
  if (knobShown === null) knobShown = goal;
  const diff = goal - knobShown;
  if (Math.abs(diff) > 0.2) {
    knobShown += Math.sign(diff) * Math.min(Math.abs(diff), Math.max(Math.abs(diff) * dt / 90, dt * 0.08));
    dirty = true;
  } else knobShown = goal;
  if (Math.abs(knobShown) < 0.05) return;
  const cx = KNOB.x * pw, cy = KNOB.y * ph;
  g.save();
  g.beginPath();
  g.arc(cx, cy, KNOB.r * pw, 0, Math.PI * 2);
  g.clip();
  g.translate(cx, cy);
  g.rotate((knobShown * Math.PI) / 180);
  g.drawImage(still, -cx, -cy, pw, ph);
  g.restore();
}

// ---------- Easter egg: la llave de encendido de atrás (03) ----------
// Sobre la foto 4K de rear, la llave se puede tocar (la marca aparece recién al pasar el mouse). Al tocar se desliza a
// apagado o de vuelta a prendido: cuadros de KeyShot recortados (assets/frames/power, tools/frames.mjs --power).
// Al irse de la vista vuelve a prendido.
const PWR_MS = 240;
const pwr = { on: true, shown: 0, from: 0, t: 0, imgs: {} }; // shown: 0 prendido … 1 apagado
const powerBtn = document.createElement('button');
powerBtn.type = 'button';
powerBtn.className = 'hot power';
powerBtn.setAttribute('aria-label', 'Power switch: slide it off and on');
powerBtn.addEventListener('click', () => {
  pwr.on = !pwr.on;
  pwr.from = pwr.shown;
  pwr.t = performance.now();
  sounds.detent(); // solo el clic del switch: es visual, no prende ni apaga el producto ni el display
  dirty = true;
});
$('.box .hots').appendChild(powerBtn);
function loadPower() {
  if (loadPower.done || !D.power) return;
  loadPower.done = true;
  for (let i = 1; i <= D.power.n; i++) {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => { pwr.imgs[i] = im; dirty = true; };
    im.src = `/assets/frames/power/power-${String(i).padStart(2, '0')}.webp${qv()}`;
  }
}
function placePower(p) {
  const P = D.power;
  const o = P && stills.rear ? clamp(1 - Math.abs(p - pOf('rear')) * 10) : 0;
  if (o < 0.5 && !pwr.on) { pwr.on = true; pwr.shown = 0; }
  powerBtn.style.opacity = o;
  powerBtn.tabIndex = o > 0.5 ? 0 : -1;
  powerBtn.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
  if (!P) return;
  if (o > 0) loadPower();
  const [x, y, w, h] = P.rect;
  const bw = Math.max(32, w * rect.w), bh = Math.max(28, h * rect.h);
  Object.assign(powerBtn.style, { width: bw + 'px', height: bh + 'px', left: -bw / 2 + 'px', top: -bh / 2 + 'px', transform: `translate(${(x + w / 2) * rect.w}px, ${(y + h / 2) * rect.h}px)` });
}
function drawPower(pw, ph) {
  const P = D.power;
  if (!P) return;
  const goal = pwr.on ? 0 : 1;
  if (pwr.shown !== goal) {
    const t = clamp((performance.now() - pwr.t) / PWR_MS);
    pwr.shown = lerp(pwr.from, goal, ease(t));
    if (t >= 1) pwr.shown = goal;
    dirty = true;
  }
  const i = Math.round(pwr.shown * P.n);
  const im = pwr.imgs[i];
  if (!i || !im) return;
  const [x, y, w, h] = P.rect;
  g.drawImage(im, x * pw, y * ph, w * pw, h * ph);
}

// ---------- Dibujo ----------
let drawnIm = null, scrollAt = 0; // imagen que quedó en el canvas y momento del último scroll
function draw(f, p) {
  const sf = STILL_F.reduce((a, b) => (Math.abs(b - f) < Math.abs(a - f) ? b : a));
  if (wantsStill() && Math.abs(sf - f) < FPT * 0.6) loadStill(STILL_AT[sf]);
  const wh = wheelImage(f);
  lastWh = wh;
  const still = wh ? (wh.hd ? wh.im : null) : f === sf ? stills[STILL_AT[sf]] : null;
  const dpr = Math.min(devicePixelRatio, still && !LITE ? 3 : 2, (still && !LITE ? 2880 : 2600) / rect.w);
  let pw = Math.round(rect.w * dpr), ph = Math.round(rect.h * dpr);
  if (canvas.width !== pw || canvas.height !== ph) {
    // Táctil: mientras se mueve no se cambia el tamaño del canvas (rehacerlo en cada cuadro traba); se ajusta al frenar.
    const k = canvas.width / pw;
    if (LITE && k > 0.7 && k < 1.45 && (!settled || performance.now() - scrollAt < 180)) { pw = canvas.width; ph = canvas.height; dirty = true; }
    else { canvas.width = pw; canvas.height = ph; drawnIm = null; }
  }
  // Quieto un momento fuera de una parada: el cuadro en 2560.
  if (!wh && !still && wantsHD()) {
    if (settled && hd.f !== f && hd.want !== f) { if (!hd.t) hd.t = performance.now() + 160; if (performance.now() >= hd.t) loadHD(f); else dirty = true; }
    if (!settled) hd.t = 0;
  }
  // La primera vez solo el cuadro justo: uno vecino aparecería encima de la foto de espera (otro ángulo superpuesto).
  const first = !stage.classList.contains('drawn');
  const nf = wh || still || (hd.f === f && hd.im) ? f : first ? (bmps.has(f) ? f : -1) : nearestF(f);
  const im = wh ? wh.im : still || (hd.f === f && hd.im) || (nf >= 0 ? bmps.get(nf) : null);
  if (!im) { if (first) dirty = true; return; }
  drawnF = nf;
  if (nf !== f) dirty = true; // sigue pidiendo cuadros hasta dibujar el justo
  // Táctil: con el producto quieto no se vuelve a dibujar lo mismo (salvo el display y la llave, que tienen partes que se mueven).
  if (LITE && im === drawnIm && !(im === still && (STILL_AT[sf] === 'display' || STILL_AT[sf] === 'rear'))) return;
  drawnIm = im;
  g.imageSmoothingQuality = 'high';
  g.clearRect(0, 0, pw, ph);
  // Un solo cuadro por vez, nítido: hay tantos cuadros (FPT) que el giro se ve continuo sin fundir dos imágenes.
  g.drawImage(im, 0, 0, pw, ph);
  // Foto en alta calidad (parada, rueda quieta o cuadro de 2560) en una pantalla de densidad común: enfoque suave.
  box.classList.toggle('crisp', !LITE && pw / rect.w < 1.6 && (im === still || (wh && wh.hd) || (hd.f === f && im === hd.im)));
  if (still && im === still && STILL_AT[sf] === 'display') drawPress(pw, ph, still);
  if (still && im === still && STILL_AT[sf] === 'rear') drawPower(pw, ph);
  if (!bootAt) bootAt = performance.now() + BOOT_MS;
  // Si no es el cuadro de la foto de espera (la página abrió más abajo), cambio seco, sin fundido entre los dos.
  if (first && f !== 0) stage.classList.add('snap');
  stage.classList.add('drawn');
}

// El recorrido sigue al scroll con una inercia corta: en el celular el scroll llega a saltos y así el giro queda continuo.
let shownP = null, lastT = 0, settled = false;
let ret = null; // vuelta de la rueda a I al salir de su vista: { p, until }
// De 03 (atrás) a 04 (abajo) no hay cambio de perspectiva: una franja del color del fondo (.cut) sube con el scroll
// y tapa el producto; cuando su mitad pasa la mitad de la pantalla (está tapando todo) el producto ya está en la vista
// de abajo, y la franja se va dejándolo ver. Los cuadros del medio no se usan ni se bajan.
const CUT = pOf('rear');
const cutEl = $('.tour .cut');
const inCut = (f) => f > KEYF[CUT] && f < KEYF[CUT + 1];
// Mientras la franja está en pantalla, cada vista se ve solo de su lado: atrás arriba de la franja y la vista de
// abajo debajo de ella. Así las tiras que quedan descubiertas no cambian de golpe.
// La franja es fina: funciona como cortina. Del otro lado de la franja, una segunda capa (.box2) muestra la otra
// vista quieta (su foto 4K o su cuadro), así arriba se ve atrás y abajo la vista de abajo, sin saltos.
const box2 = $('.box2'), canvas2 = $('.box2 canvas'), g2 = canvas2?.getContext('2d');
const cutIm = {};
function cutImage(f) {
  const name = STILL_AT[f];
  if (wantsStill()) { loadStill(name); if (stills[name]) return stills[name]; }
  if (bmps.has(f)) return bmps.get(f);
  if (cutIm[f] === undefined && blobs[f]) {
    cutIm[f] = null;
    decodeFrame(blobs[f]).then((b) => { cutIm[f] = b; dirty = true; }, () => { delete cutIm[f]; });
  }
  return cutIm[f] || null;
}
function clipCut(p) {
  let clip = '', show = false;
  if (cutEl && p > CUT && p < CUT + 1) {
    const r = cutEl.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) {
      const top = lastP <= CUT; // la capa principal muestra atrás (arriba de la franja)
      clip = top ? `inset(0 0 ${Math.max(0, rect.y + rect.h - r.top)}px 0)` : `inset(${Math.max(0, r.bottom - rect.y)}px 0 0 0)`;
      const o = top ? CUT + 1 : CUT, f = KEYF[o], im = box2 && cutImage(f);
      if (im) {
        const b = boxAt(o);
        box2.style.width = b.w + 'px';
        box2.style.height = b.h + 'px';
        box2.style.transform = `translate(${b.x}px, ${b.y}px)`;
        box2.style.setProperty('--fade', b.fade.toFixed(3));
        box2.style.setProperty('--fade-t', b.fadeT.toFixed(3));
        box2.style.clipPath = top ? `inset(${Math.max(0, r.bottom - b.y)}px 0 0 0)` : `inset(0 0 ${Math.max(0, b.y + b.h - r.top)}px 0)`;
        const dpr = Math.min(devicePixelRatio, 2, 2880 / b.w), pw = Math.round(b.w * dpr), ph = Math.round(b.h * dpr);
        if (canvas2.width !== pw || canvas2.height !== ph || canvas2.dataset.f !== String(f) || canvas2.im !== im) {
          canvas2.width = pw; canvas2.height = ph; canvas2.dataset.f = f; canvas2.im = im;
          g2.imageSmoothingQuality = 'high';
          g2.drawImage(im, 0, 0, pw, ph);
        }
        show = true;
      } else dirty = true;
    }
  }
  if (box.style.clipPath !== clip) box.style.clipPath = clip;
  if (box2) box2.hidden = !show;
}
function cutAt(p) {
  if (p <= CUT || p >= CUT + 1 || !cutEl) return { p };
  const r = cutEl.getBoundingClientRect();
  return { p: r.top + r.height / 2 < innerHeight / 2 ? CUT + 1 : CUT };
}
// Botones del texto: activos solo donde lo que hacen se ve en el render. La rueda y las cápsulas tienen su animación
// solo en el cuadro exacto de su vista (side, back); teclas y display se ven del panel a la vista de arriba; la demo
// completa, en el display desde arriba. Fuera de ahí quedan grises y no se pueden apretar (al volver se encienden).
const decks = [
  { el: $('.step[data-p="1"] .deck'), on: (p, f) => f === KEYF[pOf('side')] },
  { el: $('.step[data-p="2"] .deck'), on: (p, f) => f === KEYF[pOf('back')] },
  { el: $('.duo .deck'), on: (p) => p >= pOf('panel') - 0.04 && p <= pOf('display') + 0.04 },
  { el: $('#action .play')?.parentElement, on: (p) => Math.abs(p - pOf('display')) <= 0.12 },
].filter((d) => d.el).map((d) => ({ ...d, btns: $$('button', d.el), state: null }));
const DEFAULT_UI = () => ({ gel: 1, dose: 0.45, manual: false, level: [6, 9, 8] });
const atDefault = () => { const d = DEFAULT_UI(); return ui.gel === d.gel && ui.dose === d.dose && ui.manual === d.manual && ui.level.every((v, i) => v === d.level[i]); };
// Vuelta animada a como viene (al salir de 06): la perilla gira a la dosis media, se aprieta la tecla 1 y MODE vuelve a
// auto, una cosa atrás de la otra y rápido. Devuelve cuánto dura (sin contar el giro de la perilla, que se espera aparte).
const RESET_GAP = 130;
function resetCtrl() {
  const d = DEFAULT_UI(), steps = [];
  if (ui.dose !== d.dose) steps.push(() => { ui.dose = d.dose; sounds.detent(); });
  if (ui.gel !== d.gel) steps.push(() => { pressKey('gel', d.gel); ui.gel = d.gel; selAt = null; sounds.gel(d.gel); });
  if (ui.manual) steps.push(() => { pressKey('mode'); ui.manual = false; sounds.key(); });
  steps.push(() => { ui.level = [...d.level]; flash(ready()); });
  steps.forEach((fn, i) => setTimeout(() => { fn(); sync(); }, i * RESET_GAP));
  return (steps.length - 1) * RESET_GAP + PRESS_MS.reduce((a, b) => a + b);
}
// 06: marca si las flechas señalan las teclas (a) o los indicadores del display (b).
const parts = $$('.duo-body .parts [data-part]');
function syncDecks(p, f) {
  const part = p < (pOf('panel') + pOf('display')) / 2 ? 'panel' : 'display';
  for (const s of parts) s.classList.toggle('on', s.dataset.part === part);
  for (const d of decks) {
    // Mientras corre la demo completa su botón sigue activo (sirve para frenarla).
    const on = d.on(p, f) || (playing === 'full' && d.btns.some((b) => b.dataset.act === 'full'));
    if (on === d.state) continue;
    d.state = on;
    d.el.classList.toggle('off', !on);
    for (const b of d.btns) b.disabled = !on;
  }
}
function update() {
  const target = progress();
  const now = performance.now(), dt = Math.min(64, now - (lastT || now));
  lastT = now;
  if (shownP === null || Math.abs(target - shownP) > 1.5) shownP = target;
  else shownP += (target - shownP) * (1 - Math.exp(-dt / 85));
  if (Math.abs(target - shownP) < 0.001) shownP = target;
  else dirty = true;
  settled = shownP === target;
  const cut = cutAt(shownP);
  let p = cut.p;
  // Se aleja de la vista v (acercándose todavía no: tocar algo mientras el producto se acomoda no lo devuelve).
  const leaving = (v) => Math.abs(p - pOf(v)) > Math.abs(lastP - pOf(v));
  // Al dejar la vista de la rueda (costado o atrás) con algo distinto de como viene: el producto se queda en esa
  // vista, termina lo que estaba pasando (giro, cápsula), la rueda vuelve a I a la vista y recién ahí sigue el recorrido.
  // (El encendido cortado a la mitad, por bajar rápido desde la portada, no cuenta: ahí el display no se ve.)
  if (!ret && (!playing || playing === 'power') && (wq || wheel !== 1)) {
    const v = EJ_VIEWS.find((v) => Math.round(frameOf(lastP)) === KEYF[pOf(v)]);
    if (v && leaving(v)) ret = { p: pOf(v), until: 0 };
  }
  // Lo mismo en 06 al salir de la zona de las teclas (arriba del panel o abajo del display, no entre los dos): el producto
  // se queda, se ve volver todo a como viene (tecla 1, MODE a auto, la perilla a la dosis media) y recién ahí sigue.
  if (!ret && !playing && !wq && !atDefault()) {
    const v = Math.round(frameOf(lastP)) === KEYF[pOf('panel')] ? 'panel' : Math.round(frameOf(lastP)) === KEYF[pOf('display')] ? 'display' : null;
    if (v && leaving(v) && (v === 'panel' ? p < pOf(v) : p > pOf(v))) ret = { p: pOf(v), until: 0, ctrl: now + resetCtrl() };
  }
  if (ret?.ctrl) {
    p = ret.p;
    shownP = ret.p;
    dirty = true;
    const knobHome = knobShown === null || Math.abs(knobShown - 270 * (ui.dose - 0.45)) < 0.5;
    if (now >= ret.ctrl && knobHome && !ret.until) ret.until = now + 220; // un momento quieto antes de seguir
    else if (ret.until && now >= ret.until) ret = null;
  } else if (ret) {
    p = ret.p;
    shownP = ret.p;
    dirty = true;
    if (!wq && wheel !== 1) { lastP = p; Object.assign(ui, { gel: 1 }); selAt = null; sync(); }
    else if (!wq && !ret.until) ret.until = now + 250; // un momento quieta en I antes de seguir
    else if (!wq && now >= ret.until) ret = null;
  }
  lastP = p;
  const f = clamp(Math.round(frameOf(p)), 0, D.frames - 1);
  keepDecoded(f);
  placeBox(p);
  clipCut(shownP);
  draw(f, p);
  const df = drawnF; // lo de encima del render sigue al cuadro dibujado, no al que corresponde al scroll
  drawCallouts(p, df);
  if (LITE) hideCallouts();
  placeDisplay(df);
  placeHotspots(p, df);
  placePower(p);
  placeLeds(df);
  syncDecks(p, f);
  // Fuera de toda zona con botones activos, el producto vuelve a como viene (gel 1, dosis media, auto, cápsulas
  // llenas): en esos cuadros el render lo muestra así, y los botones quedan marcados igual. No recuerda lo elegido.
  if (!decks.some((d) => d.state) && !playing && !wq && !atDefault()) {
    Object.assign(ui, DEFAULT_UI(), { level: [...DEFAULT_UI().level] });
    selAt = null;
    wheel = ui.gel; // la rueda vuelve a I sin animación (no se ve: el producto ya está en otra vista)
    if (!stage.classList.contains('live')) setStatus(ready());
    sync();
  }
  for (const v of EJ_VIEWS) if (Math.abs(p - pOf(v)) < 0.6) loadEject(v);
  if (LITE) {
    dropStills(p);
    if (ejWant.size && !wq && EJ_VIEWS.every((v) => Math.abs(p - pOf(v)) > 0.3)) needEject([]);
  }
  stage.dataset.view = ORDER[Math.round(p)];
  if (booted) { if (shownP < PARK_P) park(); else if (shownP > WAKE_P) wake(); }
}
function frame() {
  requestAnimationFrame(frame);
  if (wq) { tickWheel(performance.now()); dirty = true; } // la rueda y la cápsula se mueven solas
  if (!D || !dirty) return;
  dirty = false;
  update();
}

new IntersectionObserver(([e]) => { stageVisible = e.isIntersecting; dirty = true; }).observe($('.tour'));
addEventListener('scroll', () => { dirty = true; scrollAt = performance.now(); }, { passive: true });
addEventListener('resize', () => (dirty = true));

(async () => {
  try {
    await document.fonts.load('300 40px "Inter Tight"').catch(() => {});
    D = await (await fetch('/assets/frames/frames.json', { cache: 'no-cache' })).json();
    lastP = progress();
    placeBox(lastP);
    // La foto de espera es el primer cuadro: si la página abre más abajo (recargar a mitad del recorrido) no se muestra.
    if (lastP > 0.02) stage.classList.add('snap');
    loadFrames();
    setStatus(ready());
    stage.classList.add('ready');
    if (location.search.includes('debug')) window.__cu = { musicAt, update, progress, D, bmps, blobs, stills, LITE, ejImgs, wheelImage, act, control, ui, level, sounds, hd, dbg: () => ({ settled, shownP, lastP, rectW: rect.w, mobile: isMobile(), hdOK: wantsHD(), ret, wheel, playing, wq: !!wq }), goto: (i) => steps[i].scrollIntoView({ block: "center" }), coverOf, callouts };
    requestAnimationFrame(frame);
  } catch (err) {
    console.error(err);
    stage.classList.add('fallback');
  }
})();

// Las secciones aparecen suave al entrar (bloques quietos, como en TE).
const reveal = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
$$('.reveal').forEach((el) => reveal.observe(el));

// Música de fondo: se genera en el navegador; el botón la prende y la apaga.
const musicBtn = $('.music');
// Volumen: una línea naranja al lado del botón de música (arrastrar o flechas del teclado).
const volEl = $('.vol');
if (volEl) {
  const show = () => { volEl.value = Math.round(volume() * 100); volEl.style.setProperty('--v', volEl.value + '%'); };
  show();
  volEl.addEventListener('input', () => { setVolume(volEl.value / 100); show(); });
}
musicBtn.addEventListener('click', () => {
  if (musicOn()) stopMusic(); else startMusic();
  musicBtn.setAttribute('aria-pressed', musicOn());
  musicBtn.setAttribute('aria-label', musicOn() ? 'Stop background music' : 'Play background music');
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

// Galería y colores: tocar una foto la abre a pantalla completa (versión grande, se baja recién ahí).
// Flechas, Esc, deslizar en el celular o tocar el fondo para cerrar. Cada grupo pasa solo entre sus fotos.
const lb = $('.lightbox');
const groups = [
  { items: $$('.macros figure[data-full]'), label: (el) => $('.label', el).textContent, text: (el) => $('figcaption span', el).textContent },
  // Colores: sobre fondo claro, como en su sección (el negro no se pierde).
  { items: $$('.lineup li[data-full]'), light: true, label: () => 'color', text: (el) => $('.name', el).textContent },
];
let group = groups[0], shown = 0;
function showPhoto(i) {
  const figs = group.items;
  shown = (i + figs.length) % figs.length;
  const fig = figs[shown], img = $('img', lb), cap = $('.cap', lb);
  img.src = fig.dataset.full;
  img.alt = $('img', fig).alt;
  const b = document.createElement('b');
  b.textContent = group.label(fig);
  cap.replaceChildren(b, group.text(fig));
  lb.classList.toggle('light', !!group.light);
  // La siguiente queda pedida para que el paso sea inmediato.
  new Image().src = figs[(shown + 1) % figs.length].dataset.full;
}
for (const gr of groups) gr.items.forEach((fig, i) => {
  fig.tabIndex = 0;
  fig.setAttribute('role', 'button');
  fig.setAttribute('aria-label', 'See full size: ' + $('img', fig).alt);
  const open = () => { group = gr; showPhoto(i); lb.showModal(); document.documentElement.style.overflow = 'hidden'; sounds.tick(); };
  fig.addEventListener('click', open);
  fig.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
});
lb.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
$('.lb-close', lb).addEventListener('click', () => lb.close());
$('.lb-prev', lb).addEventListener('click', () => showPhoto(shown - 1));
$('.lb-next', lb).addEventListener('click', () => showPhoto(shown + 1));
// Cierra al tocar fuera de la foto: el fondo, o fuera de la ventana de colores (su borde no cierra).
lb.addEventListener('click', (e) => {
  if (e.target !== lb) return;
  const r = lb.getBoundingClientRect();
  const out = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  if (!group.light || out) lb.close();
});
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

// ---------- Pestaña vieja: al volver a ella, si hay una versión nueva publicada, se recarga ----------
// Safari guarda la página en memoria y al volver a la pestaña no la pide de nuevo: se seguía viendo la anterior.
const myVersion = document.querySelector('script[src*="/js/app.js"]')?.src.split('v=')[1];
let versionAt = 0;
async function checkVersion() {
  if (!myVersion || location.search.includes('debug') || performance.now() - versionAt < 20000) return;
  versionAt = performance.now();
  try {
    const html = await (await fetch(location.pathname, { cache: 'no-store' })).text();
    const v = html.match(/\/js\/app\.js\?v=([a-z0-9]+)/)?.[1];
    if (v && v !== myVersion) location.reload();
  } catch { /* sin conexión: queda como está */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkVersion(); });
addEventListener('pageshow', (e) => { if (e.persisted) checkVersion(); });
