// Display en vivo: el mismo dibujo que la animación de la interfaz (830×300), pero armado en SVG para que
// las teclas cambien el estado y lo dejen así: gel elegido, dosis, modo automático o manual y nivel de cada cápsula.
// La animación de dispensar (la vaca y las gotas) sigue siendo el video; este dibujo va a los costados.

const NS = 'http://www.w3.org/2000/svg';
const C = { power: '#ef8a2c', dose: '#8fd3e6', manual: '#e2301f', line: '#ececea', gel: ['#7da7d6', '#f0922b', '#d8357f'] };
const LINES = 10; // rayas de nivel por cápsula

export const state = { gel: 1, dose: 0.45, manual: false, level: [6, 9, 8] };
export const doseName = (v = state.dose) => (v < 0.3 ? 'SHORT' : v < 0.8 ? 'MEDIUM' : 'FULL');

const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};
// Sector de anillo, en grados medidos desde arriba y en el sentido del reloj.
function sector(cx, cy, r0, r1, a0, a1) {
  const p = (r, a) => { const t = ((a - 90) * Math.PI) / 180; return `${(cx + r * Math.cos(t)).toFixed(2)},${(cy + r * Math.sin(t)).toFixed(2)}`; };
  const big = a1 - a0 > 180 ? 1 : 0;
  return `M${p(r1, a0)} A${r1},${r1} 0 ${big} 1 ${p(r1, a1)} L${p(r0, a1)} A${r0},${r0} 0 ${big} 0 ${p(r0, a0)} Z`;
}

let parts = null;
export function mountDisplay(host) {
  const svg = el('svg', { viewBox: '0 0 830 300', class: 'ui', 'aria-hidden': 'true' });
  host.appendChild(svg);

  // Led de encendido.
  const pw = el('g', { fill: 'none', stroke: C.power, 'stroke-width': 2.6, 'stroke-linecap': 'round' }, svg);
  el('path', { d: 'M85.2,49.6 A8.2,8.2 0 1 0 96.8,49.6' }, pw);
  el('path', { d: 'M91,44.5 V54.5' }, pw);

  // Dosis: ícono, barra y nombre. En manual cambia a rojo y dice MANUAL.
  const dose = el('g', {}, svg);
  const auto = el('g', { fill: C.dose }, dose);
  el('circle', { cx: 86, cy: 206.5, r: 3.6 }, auto);
  el('path', { d: 'M84.2,212 h3.6 l-0.7,10 h-2.2 Z' }, auto);
  el('path', { d: 'M86,225.4 c1.6,2 2.6,3.4 2.6,4.6 a2.6,2.6 0 0 1 -5.2,0 c0,-1.2 1,-2.6 2.6,-4.6 Z' }, auto);
  const hand = el('g', { fill: 'none', stroke: C.manual, 'stroke-width': 2.4, 'stroke-linecap': 'round' }, dose);
  el('circle', { cx: 87, cy: 205.5, r: 3.4, fill: C.manual, stroke: 'none' }, hand);
  el('path', { d: 'M87,209.5 L92.5,218.5 M76.5,207 L97.5,219.5 M87.5,214 L84,221' }, hand);
  el('circle', { cx: 86, cy: 229.5, r: 2.4, fill: C.manual, stroke: 'none' }, hand);
  el('path', { d: 'M96,231 H180', stroke: C.line, 'stroke-width': 1.4 }, dose);
  const fill = el('path', { d: 'M96,231 H130', stroke: C.dose, 'stroke-width': 3.4, 'stroke-linecap': 'round' }, dose);
  const label = el('text', { x: 82, y: 258, class: 'ui-t' }, dose);

  // Gel elegido: anillo de tres partes (1 arriba a la izquierda, 2 abajo, 3 arriba a la derecha).
  const ring = el('g', { 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, svg);
  const segs = [[248, 352], [128, 232], [8, 112]].map(([a0, a1], i) =>
    el('path', { d: sector(699, 88, 15, 37, a0, a1), stroke: C.gel[i], class: 'seg' }, ring));

  // Nivel de cada cápsula: rayas blancas lo que ya se usó, de color lo que queda. Ø cuando está vacía.
  const bars = C.gel.map((col, i) => {
    const g = el('g', {}, svg);
    const x = 650 + i * 42;
    const lines = [...Array(LINES)].map((_, k) => el('rect', { x, y: 197 + k * 6.2, width: 18, height: 3.1 }, g));
    const zero = el('text', { x: x + 9, y: 189, class: 'ui-t ui-zero', 'text-anchor': 'middle' }, g);
    zero.textContent = 'Ø';
    if (i === 0) zero.classList.add('hint'); // el Ø del gel 1 se muestra de muestra cuando la flecha EMPTY GEL está a la vista
    return { lines, zero, col };
  });

  parts = { auto, hand, fill, label, segs, bars };
  render();
  return svg;
}

export function render() {
  if (!parts) return;
  const { auto, hand, fill, label, segs, bars } = parts;
  const m = state.manual;
  auto.style.display = m ? 'none' : '';
  hand.style.display = m ? '' : 'none';
  const w = m ? 84 : Math.max(3, 84 * state.dose);
  fill.setAttribute('d', `M96,231 H${96 + w}`);
  fill.setAttribute('stroke', m ? C.manual : C.dose);
  fill.setAttribute('stroke-width', m ? 2.2 : 3.4);
  label.textContent = m ? 'MANUAL' : doseName();
  label.setAttribute('fill', m ? C.manual : C.dose);
  segs.forEach((s, i) => s.setAttribute('fill', state.gel === i + 1 ? C.gel[i] : '#000'));
  bars.forEach((b, i) => {
    const left = state.level[i];
    b.lines.forEach((r, k) => {
      r.setAttribute('fill', k >= LINES - left ? b.col : C.line);
      r.style.opacity = left === 0 && k < LINES - 3 ? 0 : 1;
    });
    b.zero.setAttribute('fill', b.col);
    b.zero.style.opacity = left === 0 ? 1 : 0;
  });
}

// Cuánto gasta cada dispensada: más dosis, más rayas.
export const cost = () => (state.manual ? 1 : state.dose >= 0.8 ? 2 : 1);
