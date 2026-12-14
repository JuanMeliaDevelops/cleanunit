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
fs.writeFileSync(html, s);
console.log('index.html: style.css y app.js con versión');
