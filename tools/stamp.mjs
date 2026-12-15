// Pone ?v=<huella> a style.css y app.js en index.html (corre después de npm run build).
// El servidor los guarda 7 días en el navegador: con la huella, cada versión nueva se baja sí o sí.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const hash = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 8);
const html = path.join(ROOT, 'index.html');
let s = fs.readFileSync(html, 'utf8');
for (const f of ['css/style.css', 'js/app.js']) {
  s = s.replace(new RegExp(`/${f.replace('.', '\\.')}(\\?v=[0-9a-f]+)?"`), `/${f}?v=${hash(f)}"`);
}
// La foto de espera del inicio (primer cuadro) también: sin huella, el teléfono mostraba una vieja (otro encuadre)
// que se fundía con el render nuevo y se veían dos productos superpuestos.
for (const f of ['assets/frames/960/f000.webp', 'assets/frames/1600/f000.webp']) {
  s = s.replace(new RegExp(`/${f.replace(/[./]/g, (m) => '\\' + m)}(\\?v=[0-9a-f]+)?(?=[" ])`, 'g'), `/${f}?v=${hash(f)}`);
}
fs.writeFileSync(html, s);
console.log('index.html: style.css y app.js con versión');
