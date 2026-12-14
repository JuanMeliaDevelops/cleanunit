// Sonidos de las teclas y música de fondo, sintetizados en el momento (Web Audio): no se baja ningún archivo.
// El audio arranca recién con el primer toque del usuario, como piden los navegadores.
let ctx = null, out = null, sfx = null, verb = null, master = null;
// Volumen general (música y sonidos), de 0 a 1; queda guardado para la próxima visita. La ganancia es v² (se oye parejo).
let vol = 0.75;
try { const v = parseFloat(localStorage.getItem('cu-vol')); if (v >= 0 && v <= 1) vol = v; } catch (e) { /* sin localStorage */ }
export const volume = () => vol;
export const musicAt = () => (music && music.src ? music.from + Math.max(0, ctx.currentTime - music.at) : resumeAt); // pruebas
export function setVolume(v) {
  vol = Math.min(1, Math.max(0, v));
  try { localStorage.setItem('cu-vol', String(vol)); } catch (e) { /* sin localStorage */ }
  if (master) master.gain.setTargetAtTime(vol * vol, ctx.currentTime, 0.03);
}

// iPhone sin audioSession (iOS viejo): un <audio> mudo en loop pasa la página a modo "reproducción",
// y con eso el Web Audio suena aunque la llave de silencio esté puesta.
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let unlocked = false;
function unlockIOS() {
  if (unlocked || !isIOS || navigator.audioSession) return;
  unlocked = true;
  const n = 4000, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const s = (o, t) => [...t].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVE'); s(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  s(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  const el = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
  el.loop = true; el.setAttribute('playsinline', '');
  el.play().catch(() => {});
}

function audio() {
  unlockIOS();
  // "suspended" o "interrupted" (iPhone, después de una llamada o al volver a la pestaña): se reanuda con el toque.
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  // En el iPhone, Web Audio se calla con la llave de silencio; "playback" le pide a Safari que suene igual (como un video).
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* navegadores sin audioSession */ }
  ctx = new AC();
  out = ctx.createDynamicsCompressor();
  out.threshold.value = -14; out.ratio.value = 3;
  master = ctx.createGain();
  master.gain.value = vol * vol;
  out.connect(master).connect(ctx.destination);
  sfx = gain(0.5, out);
  // Sala chica: ruido que se apaga, como respuesta al impulso.
  verb = ctx.createConvolver();
  const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  verb.buffer = ir;
  verb.connect(gain(0.32, out));
  return ctx;
}
const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
const env = (g, t, a, peak, d, end = 0.0001) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(end, t + a + d);
};
function tone({ f = 440, f2, type = 'sine', t = 0, a = 0.004, d = 0.12, v = 0.3, to = sfx, wet = 0 }) {
  const c = audio(); if (!c) return;
  const at = c.currentTime + t;
  const o = c.createOscillator(), g = gain(0, to);
  o.type = type; o.frequency.setValueAtTime(f, at);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + a + d);
  o.connect(g); env(g, at, a, v, d);
  if (wet) { const w = gain(wet, verb); g.connect(w); }
  o.start(at); o.stop(at + a + d + 0.05);
}
let noiseBuf = null;
function noise({ t = 0, a = 0.004, d = 0.08, v = 0.2, type = 'bandpass', f = 2000, f2, q = 1, to = sfx, wet = 0 }) {
  const c = audio(); if (!c) return;
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d0 = noiseBuf.getChannelData(0); for (let i = 0; i < d0.length; i++) d0[i] = Math.random() * 2 - 1; }
  const at = c.currentTime + t;
  const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = gain(0, to);
  s.buffer = noiseBuf; s.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, at); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, at + a + d);
  s.connect(fl).connect(g); env(g, at, a, v, d);
  if (wet) g.connect(gain(wet, verb));
  s.start(at, Math.random() * 0.5); s.stop(at + a + d + 0.05);
}

// ---------- Efectos ----------
// Carácter de sintetizador de bolsillo (la idea de teenage engineering): bips digitales cortos y nítidos,
// ondas cuadradas y triangulares con una caída rápida de tono, clics secos y casi nada de eco.
// Bip: nota corta con un "pluck" de tono (arranca un poco más aguda y cae a la nota).
const blip = (f, t = 0, d = 0.07, v = 0.1, type = 'square', wet = 0.08) => tone({ f: f * 1.06, f2: f, t, a: 0.002, d, v, type, wet });
const N = { c5: 523.25, d5: 587.33, e5: 659.25, g5: 783.99, a5: 880, c6: 1046.5, e6: 1318.5, g6: 1568, c7: 2093 };
export const sounds = {
  // Tecla: clic seco de plástico duro + un bip cuadrado muy corto, como las teclas de un sintetizador chico.
  key() { noise({ f: 4200, q: 3, d: 0.018, v: 0.4 }); blip(N.c6, 0.004, 0.035, 0.07); },
  // Clic de selección (colores, fotos): más chico y más agudo.
  tick() { noise({ f: 6000, q: 4, d: 0.012, v: 0.35 }); blip(N.g6, 0, 0.025, 0.045, 'triangle'); },
  // Perilla: tres trabas y un bip de confirmación.
  dose() { for (let i = 0; i < 3; i++) noise({ t: i * 0.045, f: 3000 + i * 500, q: 5, d: 0.014, v: 0.42 }); blip(N.a5, 0.15, 0.06, 0.06, 'triangle'); },
  // Gel 1·2·3: dos bips cuadrados que suben, más agudos según el número.
  gel(n = 2) { const b = [N.c5, N.e5, N.g5][n - 1] || N.e5; blip(b, 0, 0.05, 0.08); blip(b * 2, 0.06, 0.08, 0.07); },
  // PUSH: la tecla y después la bomba que dispensa (aire + gota).
  push() { this.key(); },
  // Dispensador de gel: el clic de la válvula, la bombita que empuja, el gel espeso que sale y la gota que cae.
  dispense() {
    const c = audio(); if (!c) return;
    const at = c.currentTime;
    blip(N.e6, 0, 0.04, 0.05, 'triangle');                                                          // bip de arranque
    noise({ f: 3200, q: 3, d: 0.02, v: 0.3 });                                                      // válvula
    // Bomba: un zumbido grave que sube un poco mientras empuja.
    const o = c.createOscillator(), lp = c.createBiquadFilter(), g = gain(0, sfx);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(82, at + 0.03); o.frequency.linearRampToValueAtTime(104, at + 0.5);
    lp.type = 'lowpass'; lp.frequency.value = 340; lp.Q.value = 2;
    o.connect(lp).connect(g);
    g.gain.setValueAtTime(0.0001, at + 0.03); g.gain.exponentialRampToValueAtTime(0.2, at + 0.08); g.gain.setValueAtTime(0.2, at + 0.42); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.6);
    o.start(at + 0.03); o.stop(at + 0.65);
    // El gel: ruido con un filtro cerrado que baja (el chorro espeso) y tres burbujitas.
    noise({ t: 0.36, type: 'bandpass', f: 1100, f2: 260, q: 7, a: 0.02, d: 0.34, v: 0.42 });
    noise({ t: 0.4, type: 'lowpass', f: 700, f2: 200, q: 1, a: 0.02, d: 0.25, v: 0.18 });
    [0.42, 0.53, 0.6].forEach((t, i) => tone({ t, f: 260 - i * 30, f2: 95, a: 0.004, d: 0.07, v: 0.22, wet: 0.15 }));
    tone({ t: 0.92, f: 620, f2: 160, a: 0.003, d: 0.1, v: 0.2, wet: 0.4 });                         // la gota cae en la mano
  },
  // Moo: dos notas de sintetizador que bajan, con un poco de vibrato.
  moo() {
    const c = audio(); if (!c) return;
    const at = c.currentTime;
    const o = c.createOscillator(), lp = c.createBiquadFilter(), g = gain(0, sfx), lfo = c.createOscillator(), lg = gain(5);
    o.type = 'sawtooth'; lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, at); lp.frequency.linearRampToValueAtTime(1300, at + 0.25); lp.frequency.linearRampToValueAtTime(450, at + 0.9);
    o.frequency.setValueAtTime(196, at); o.frequency.linearRampToValueAtTime(220, at + 0.18); o.frequency.exponentialRampToValueAtTime(130, at + 0.95);
    lfo.frequency.value = 6; lfo.connect(lg).connect(o.frequency);
    o.connect(lp).connect(g); g.connect(gain(0.35, verb));
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.16, at + 0.08); g.gain.setValueAtTime(0.16, at + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.05);
    o.start(at); lfo.start(at); o.stop(at + 1.1); lfo.stop(at + 1.1);
  },
  // Aviso de cápsula baja o vacía: bips cuadrados graves, como un error de máquina.
  low() { blip(330, 0, 0.08, 0.09); },
  empty() { blip(392, 0, 0.07, 0.09); blip(262, 0.11, 0.07, 0.09); blip(196, 0.22, 0.16, 0.09); },
  // Rueda de expulsión: trabas mecánicas que se aceleran.
  wheel() { [0, 0.09, 0.16, 0.22, 0.27, 0.31].forEach((t) => noise({ t, f: 2000, q: 6, d: 0.014, v: 0.42 })); blip(N.c6, 0.38, 0.05, 0.06, 'triangle'); },
  // Encendido: un barrido que sube (la pantalla despierta) y un arpegio rápido de bips cuadrados, de arranque de máquina.
  power() {
    tone({ f: 120, f2: 1800, type: 'triangle', a: 0.01, d: 0.32, v: 0.07 });
    noise({ type: 'highpass', f: 2500, f2: 8000, q: 0.7, a: 0.01, d: 0.3, v: 0.05 });
    [N.c5, N.g5, N.c6, N.e6, N.g6].forEach((f, i) => blip(f, 0.34 + i * 0.055, 0.06, 0.075));
    blip(N.c7, 0.34 + 5 * 0.055, 0.22, 0.05, 'triangle', 0.25);
  },
  // HELLO.: saludo de dos notas, alegre.
  hello() { blip(N.e6, 0, 0.06, 0.07); blip(N.g6, 0.08, 0.06, 0.07); blip(N.c7, 0.16, 0.16, 0.06, 'triangle', 0.25); },
  // Sensor de mano: dos bips suaves (detectó la mano).
  sensor() { blip(N.g6, 0, 0.04, 0.06, 'sine', 0.15); blip(N.c7, 0.06, 0.07, 0.05, 'sine', 0.15); },
  // Cápsula: el botón de expulsión (traba que suelta), un resorte que la empuja y el plástico que roza al subir.
  eject() {
    this.key();
    noise({ t: 0.03, f: 1800, q: 4, d: 0.02, v: 0.45 });
    tone({ t: 0.05, f: 180, f2: 420, type: 'triangle', a: 0.005, d: 0.16, v: 0.12 });
    noise({ t: 0.06, type: 'bandpass', f: 900, f2: 2600, q: 2, a: 0.03, d: 0.4, v: 0.16 });
  },
  // La cápsula nueva bajando: roce que baja de tono.
  slide() { noise({ type: 'bandpass', f: 2400, f2: 800, q: 2, a: 0.04, d: 0.42, v: 0.16 }); },
  // Y traba en su lugar: clic doble y un bip de listo.
  seat() { noise({ f: 2600, q: 5, d: 0.014, v: 0.5 }); noise({ t: 0.05, f: 3600, q: 6, d: 0.01, v: 0.4 }); blip(N.g6, 0.14, 0.05, 0.06, 'triangle'); },
  // Perilla: una traba digital.
  detent() { noise({ f: 3400, q: 6, d: 0.01, v: 0.4 }); blip(N.c7, 0, 0.012, 0.025, 'square', 0); },
};

// Qué suena con cada texto de estado de las animaciones (src/main.js → CLIPS).
export function cueSound(text) {
  if (text === 'POWER ON') sounds.power();
  else if (text === 'HELLO.') sounds.hello();
  else if (text.startsWith('DOSE')) sounds.dose();
  else if (text.startsWith('MODE')) sounds.key();
  else if (/^GEL \d · (ORANGE|BLUE|PINK)/.test(text)) sounds.gel(+text[4]);
  else if (text === 'PUSH') sounds.push();
  else if (text === 'HAND DETECTED') sounds.sensor();
  else if (text.startsWith('DISPENSING')) sounds.dispense();
  // Al terminar de dispensar no suena nada: el ruido es solo el del gel saliendo.
  else if (text.endsWith('LOW')) sounds.low();
  else if (text.endsWith('EMPTY')) sounds.empty();
  else if (text.startsWith('TURN THE WHEEL')) sounds.wheel();
}

// ---------- Música ----------
// Si está assets/audio/music.m4a, suena esa canción en loop: 40 compases (74 BPM, unos 2:10) con un filtro suave
// (menos agudos, más baja) y un cruce corto en el corte, más 1 s repetido del principio al final, así la canción
// da vueltas sin pausa mientras la página esté abierta. Si no está, suena el lofi sintetizado de abajo.
const MUSIC_URL = '/assets/audio/music.m4a';
const LOOP_S = (40 * 4 * 60) / 74;
const MUSIC_VOL = 0.3;
let track = null; // null = sin cargar, false = no hay archivo
async function loadTrack(c) {
  if (track) return track;
  const r = await fetch(MUSIC_URL);
  if (!r.ok) throw new Error('sin música');
  const data = await r.arrayBuffer();
  const buf = await new Promise((ok, no) => c.decodeAudioData(data, ok, no));
  // El final repite el primer segundo: de 0,5 s a 0,5 s + LOOP_S el audio da la vuelta exacto, aunque el
  // decodificador sume unos milisegundos de silencio al principio (todo queda corrido igual).
  track = { buf, start: 0.5, end: 0.5 + LOOP_S };
  return track;
}

// Lofi tranquilo, generado nota por nota (respaldo).
// Acordes de a dos compases (re mayor con séptimas), bajo, arpegio con eco, bombo y platillo suaves y crujido de vinilo.
const BPM = 78, BEAT = 60 / BPM, STEP = BEAT / 2;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const CHORDS = [
  { root: 50, notes: [62, 66, 69, 73] }, // Dmaj7
  { root: 47, notes: [62, 66, 69, 71] }, // Bm7(add9)
  { root: 43, notes: [59, 62, 66, 69] }, // Gmaj7
  { root: 45, notes: [61, 64, 67, 69] }, // A6
];
let music = null;
let resumeAt = null; // segundo de la canción donde se pausó: al volver a apretar sigue desde ahí

export function musicOn() { return !!music; }
export function startMusic() {
  const c = audio(); if (!c || music) return;
  if (track === false) { startSynth(); return; }
  const bus = gain(0.0001, out);
  const m = (music = { bus, src: null, timer: 0 });
  loadTrack(c).then((t) => {
    if (music !== m) return;
    const s = c.createBufferSource();
    s.buffer = t.buf; s.loop = true; s.loopStart = t.start; s.loopEnd = t.end;
    s.connect(bus);
    const from = resumeAt ?? 0;
    s.start(c.currentTime + 0.05, from);
    m.from = from; m.at = c.currentTime + 0.05;
    bus.gain.setValueAtTime(0.0001, c.currentTime);
    bus.gain.exponentialRampToValueAtTime(MUSIC_VOL, c.currentTime + (resumeAt == null ? 3 : 0.8)); // entra de a poco
    m.src = s;
  }).catch(() => {
    track = false;
    if (music !== m) return;
    bus.disconnect(); music = null;
    startSynth();
  });
}
function startSynth() {
  const c = audio(); if (!c || music) return;
  const bus = gain(0.0001, out);
  bus.gain.setValueAtTime(0.0001, c.currentTime); // Safari necesita el punto de partida para la rampa
  bus.gain.exponentialRampToValueAtTime(0.45, c.currentTime + 2.5);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.connect(bus);
  const echo = c.createDelay(); echo.delayTime.value = STEP * 3;
  const fb = gain(0.32); echo.connect(fb).connect(echo);
  echo.connect(gain(0.5, lp));
  const space = gain(0.5, verb); lp.connect(space);
  music = { bus, lp, echo, step: 0, next: c.currentTime + 0.1, timer: 0 };
  const play = (fn) => fn(music.next);
  const voice = (at, { f, type = 'triangle', a = 0.01, d = 0.4, v = 0.1, to = lp, f2 }) => {
    const o = c.createOscillator(), g = gain(0, to);
    o.type = type; o.frequency.setValueAtTime(f, at); if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + d);
    o.connect(g); env(g, at, a, v, d); o.start(at); o.stop(at + a + d + 0.05);
    return g;
  };
  const tick = () => {
    while (music && music.next < c.currentTime + 0.25) {
      const s = music.step, at = music.next;
      const bar = Math.floor(s / 8), ch = CHORDS[Math.floor(bar / 2) % CHORDS.length], inBar = s % 8;
      // Pad: al empezar cada acorde, cuatro notas largas y abiertas.
      if (s % 16 === 0) ch.notes.forEach((m, i) => { const g = voice(at, { f: hz(m) * (1 + (i - 1.5) * 0.002), type: 'sine', a: 1.2, d: STEP * 16 - 0.6, v: 0.045 }); });
      // Bajo.
      if (inBar === 0 || inBar === 5) voice(at, { f: hz(ch.root - 12 + (inBar === 5 ? 7 : 0)), type: 'sine', a: 0.02, d: STEP * 2.4, v: 0.2 });
      // Arpegio con eco, salteando algunas notas para que respire.
      if (Math.random() < (inBar % 2 ? 0.45 : 0.8)) {
        const m = ch.notes[(s * 3 + bar) % 4] + (Math.random() < 0.2 ? 12 : 0);
        const g = voice(at, { f: hz(m), type: 'triangle', a: 0.005, d: 0.5, v: 0.055 });
        g.connect(music.echo);
      }
      // Batería suave: bombo en 1 y el "y" del 3, aro en 2 y 4, platillo en los contratiempos.
      if (inBar === 0 || inBar === 5) voice(at, { f: 110, f2: 42, type: 'sine', a: 0.003, d: 0.28, v: 0.32, to: bus });
      if (inBar === 2 || inBar === 6) noise({ t: at - c.currentTime, f: 1600, q: 0.8, d: 0.09, v: 0.07, to: bus, wet: 0.2 });
      if (inBar % 2 === 1) noise({ t: at - c.currentTime + (Math.random() * 0.012), type: 'highpass', f: 7000, d: 0.035, v: 0.035, to: bus });
      // Crujido de vinilo.
      if (Math.random() < 0.3) noise({ t: at - c.currentTime + Math.random() * STEP, type: 'highpass', f: 3000, d: 0.006, v: 0.03 + Math.random() * 0.04, to: bus });
      music.step++;
      music.next += STEP * (inBar % 2 ? 0.94 : 1.06); // un poco de swing
    }
  };
  tick();
  music.timer = setInterval(tick, 60);
}
export function stopMusic() {
  if (!music || !ctx) return;
  const m = music; music = null;
  clearInterval(m.timer);
  // Dónde quedó la canción (dentro de la vuelta del loop), para seguir desde ahí.
  if (m.src && track) {
    let pos = m.from + Math.max(0, ctx.currentTime - m.at);
    if (pos > track.end) pos = track.start + ((pos - track.start) % (track.end - track.start));
    resumeAt = pos;
  }
  if (m.src) m.src.stop(ctx.currentTime + 1.4);
  m.bus.gain.cancelScheduledValues(ctx.currentTime);
  m.bus.gain.setValueAtTime(m.bus.gain.value, ctx.currentTime);
  m.bus.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
  setTimeout(() => m.bus.disconnect(), 1500);
}

// Solo para pruebas (?debug): nivel de salida, para confirmar que suena algo.
export function level() {
  if (!ctx) return 0;
  if (!out._an) { out._an = ctx.createAnalyser(); master.connect(out._an); } // después del volumen
  const d = new Float32Array(2048);
  out._an.getFloatTimeDomainData(d);
  return Math.sqrt(d.reduce((t, v) => t + v * v, 0) / d.length);
}
