// Servidor local para probar el sitio: node tools/serve.mjs [puerto]
// Sirve /ruta como /ruta.html y soporta Range (videos).
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +process.argv[2] || 5190;
const TYPES = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.mjs':'text/javascript', '.json':'application/json', '.glb':'model/gltf-binary', '.mp4':'video/mp4', '.webp':'image/webp', '.avif':'image/avif', '.jpg':'image/jpeg', '.png':'image/png', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.ico':'image/x-icon', '.txt':'text/plain', '.xml':'application/xml', '.pdf':'application/pdf' };
http.createServer((req, res) => {
  // Solo desarrollo: guarda capturas del canvas en tools/dev/shots (POST /__shot?name=x).
  if (req.method === 'POST' && req.url.startsWith('/__shot')) {
    const q = new URL(req.url, 'http://x').searchParams;
    const name = (q.get('name') || 'shot').replace(/[^\w/-]/g, '').replace(/\.\./g, ''), ext = q.get('ext') === 'json' ? '.json' : '.png';
    const chunks = []; req.on('data', (c) => chunks.push(c));
    req.on('end', () => { const out = path.join(ROOT, 'tools/dev/shots', name + ext); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.concat(chunks)); res.end('ok'); });
    return;
  }
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(ROOT, p);
  if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f = f + '.html';
  if (!fs.existsSync(f)) { f = path.join(ROOT, '404.html'); if (!fs.existsSync(f)) { res.writeHead(404).end('404'); return; } res.statusCode = 404; }
  const size = fs.statSync(f).size, type = TYPES[path.extname(f)] || 'application/octet-stream';
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range) {
    const start = range[1] ? +range[1] : 0, end = range[2] ? +range[2] : size - 1;
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
    fs.createReadStream(f, { start, end }).pipe(res);
  } else {
    if (res.statusCode !== 404) res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });
    else res.setHeader('Content-Type', type);
    fs.createReadStream(f).pipe(res);
  }
}).listen(PORT, () => console.log('http://localhost:' + PORT));
