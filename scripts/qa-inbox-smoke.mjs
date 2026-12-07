/* QA-INBOX-1: end-to-end check of a running QA inbox (Node server, `wrangler dev`, or the live Worker).
   node scripts/qa-inbox-smoke.mjs http://127.0.0.1:8799     (posts one test report with a fake JPEG, reads it back, deletes it) */
const base = (process.argv[2] || 'http://127.0.0.1:3861').replace(/\/+$/, '');
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20_000, 3)]).toString('base64');
const device = 'dev_smoke_' + Math.random().toString(36).slice(2, 12);
const fail = (m) => { console.error('FAIL', m); process.exit(1); };
const pre = await fetch(base + '/qa/submit', { method: 'OPTIONS', headers: { origin: 'https://example.github.io', 'access-control-request-method': 'POST' } });
if (pre.status !== 204 || !/POST/.test(pre.headers.get('access-control-allow-methods') ?? '')) fail('preflight ' + pre.status);
const r = await fetch(base + '/qa/submit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ v: 1, device, sha: 'smoke', ver: '0', lang: 'en', cats: ['other'], note: 'smoke test, deleted at once', text: 'smoke', tf: '', screen: '1x1', shot: jpeg }) });
const j = await r.json();
if (r.status !== 201 || !j.code) fail('submit ' + r.status + ' ' + JSON.stringify(j));
const g = await fetch(`${base}/qa/r/${j.code}`);
if (g.status !== 200 || (await g.json()).note !== 'smoke test, deleted at once') fail('get ' + g.status);
const s = Buffer.from(await (await fetch(`${base}/qa/r/${j.code}/shot.jpg`)).arrayBuffer());
if (!s.equals(Buffer.from(jpeg, 'base64'))) fail('shot bytes differ');
const d = await fetch(`${base}/qa/r/${j.code}`, { method: 'DELETE', headers: { 'x-qa-device': device } });
if (d.status !== 200) fail('delete ' + d.status);
console.log(`OK ${base}: preflight, submit ${j.code}, read, shot ${s.length} B, delete`);
