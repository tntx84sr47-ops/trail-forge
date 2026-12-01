/* Run only the multiplayer server: node server/tf/standalone.mjs  (PORT, TF_DATA env) */
import http from 'node:http';
import { attachTF } from './server.mjs';
const port = +process.env.PORT || 3860;
const s = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('Trail Frontier server ok\n'); });
attachTF(s);
s.listen(port, '0.0.0.0', () => console.log(`[tf] multiplayer on :${port} /tf-ws`));
