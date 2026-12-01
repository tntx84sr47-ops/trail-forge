/* Host the built game (dist/) together with the shared Frontier world: `npm run build && npm run host` */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { attachCoop } from './coop.js';
import { attachTF } from './tf/server.mjs';

const root = path.resolve(process.cwd(), 'dist');
const port = +process.env.PORT || 3847;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end('not found'); } res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
});
attachCoop(server);
attachTF(server);
server.listen(port, '0.0.0.0', () => console.log(`Wild Trail on http://0.0.0.0:${port}  (open it from phones via your computer's IP)`));
