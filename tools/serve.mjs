import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', woff2: 'font/woff2', png: 'image/png', webmanifest: 'application/json' };
export const serve = (dist, port) => http.createServer((q, r) => {
  let f = path.join(dist, decodeURIComponent(new URL(q.url, 'http://localhost').pathname));
  if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] ?? 'text/plain' });
  r.end(fs.readFileSync(f));
}).listen(port, '127.0.0.1');
