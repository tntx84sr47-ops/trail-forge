/* QA-INBOX-1 (LIVEOPS): the QA inbox — validation, codes, bounds, rate limits, delete by the sender, HTTP routes, Node server. */
import { describe, expect, it } from 'vitest';
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { QA_LIMITS, QaInbox, checkQaSubmit, decodeTfReport, jpegBytes, newQaCode, normalizeQaCode, qaHash, type QaStore } from '../shared/qa-inbox.ts';
import { handleQa, type QaReq } from '../server/world/qa-http.ts';
import { nodeQaInbox } from '../server/world/qa-inbox-node.ts';

const mem = (): QaStore & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
};
const seeded = (seed = 7) => {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
};
// A minimal real JPEG header (FF D8 FF E0 …) padded: enough for the magic check.
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0]), Buffer.alloc(1000, 7), Buffer.from([0xff, 0xd9])]).toString('base64');
const TF = 'TFREPORT1.' + Buffer.from(JSON.stringify({ v: 1, sha: 'abc1234', state: { player: { x: 12.5, z: -3 } } })).toString('base64');
const body = (over: Record<string, unknown> = {}) => ({
  v: 1, device: 'dev_aaaaaaaaaaaaaaaa', sha: 'abc1234', ver: '1.4.0', lang: 'ru', cats: ['npc-tp', 'sound', 'bogus'], note: 'Марта прыгает',
  text: 'TF QA REPORT\nplayer: pos=1,2,3', tf: TF, screen: '956x440@3.0', pos: { x: 1.234, y: 2, z: -3 }, world: { v: 2, mode: 'family', room: 'ABCDEF' }, ...over,
});

describe('QA-INBOX-1 codes and validation', () => {
  it('codes are QA-XXXX-XXXX from the no-look-alike alphabet and normalise from sloppy typing', () => {
    const r = seeded(1);
    for (let i = 0; i < 200; i++) expect(newQaCode(r)).toMatch(/^QA-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(normalizeQaCode('qa abcd efgh')).toBe('QA-ABCD-EFGH');
    expect(normalizeQaCode('ABCDEFGH')).toBe('QA-ABCD-EFGH');
    expect(normalizeQaCode('QA-ABCD-EFG0')).toBeNull(); // 0 is not in the alphabet: rejected, not guessed
    expect(normalizeQaCode('QA-ABC')).toBeNull();
    expect(normalizeQaCode(42)).toBeNull();
  });

  it('keeps known categories, maps them to lanes, cleans text and stores only a hash of the device key', () => {
    const c = checkQaSubmit(body({ note: 'a\u0007b‮c', text: 'x'.repeat(QA_LIMITS.textMax + 50) }));
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    expect(c.rec.cats).toEqual(['npc-tp', 'sound']);
    expect(c.rec.lanes).toEqual(['WORLD', 'GROK']);
    expect(c.rec.note).toBe('abc');
    expect(c.rec.text.length).toBe(QA_LIMITS.textMax);
    expect(c.rec.dev).toBe(qaHash('dev_aaaaaaaaaaaaaaaa'));
    expect(JSON.stringify(c.rec)).not.toContain('dev_aaaa');
    expect(c.rec.pos).toEqual({ x: 1.23, y: 2, z: -3 });
    expect(c.rec.world).toEqual({ v: 2, mode: 'family', room: 'ABCDEF' });
  });

  it('refuses junk: no device, wrong version, empty, a non-JPEG shot, a shot over the limit, a bad TFREPORT is dropped', () => {
    expect(checkQaSubmit(null)).toEqual({ ok: false, err: 'bad_json' });
    expect(checkQaSubmit(body({ v: 2 }))).toEqual({ ok: false, err: 'bad_version' });
    expect(checkQaSubmit(body({ device: 'x' }))).toEqual({ ok: false, err: 'bad_device' });
    expect(checkQaSubmit(body({ cats: [], note: ' ', text: '' }))).toEqual({ ok: false, err: 'empty' });
    expect(checkQaSubmit(body({ shot: Buffer.from('PNG....').toString('base64') }))).toEqual({ ok: false, err: 'bad_shot' });
    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(QA_LIMITS.shotMax + 10)]).toString('base64');
    expect(checkQaSubmit(body({ shot: big }))).toEqual({ ok: false, err: 'too_big' });
    const c = checkQaSubmit(body({ tf: 'TFREPORT1.<script>' }));
    expect(c.ok && c.rec.tf).toBe('');
    expect(jpegBytes(JPEG)).toBe(Buffer.from(JPEG, 'base64').length);
  });

  it('decodes the TFREPORT pack of client/src/bug-report.ts', () => {
    expect(decodeTfReport(TF)).toEqual({ v: 1, sha: 'abc1234', state: { player: { x: 12.5, z: -3 } } });
    expect(decodeTfReport('TFREPORT1.%%%')).toBeNull();
    expect(decodeTfReport('nope')).toBeNull();
  });
});

describe('QA-INBOX-1 inbox', () => {
  it('submit → get / shot by code; delete only by the sending device', async () => {
    const st = mem();
    const box = new QaInbox(st, () => 1_000_000, seeded(3));
    const r = await box.submit(body({ shot: JPEG }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const rec = await box.get(r.code.toLowerCase().replace(/-/g, ' '));
    expect(rec?.id).toBe(r.code);
    expect(rec?.shot).toBe(Buffer.from(JPEG, 'base64').length);
    expect(await box.shot(r.code)).toBe(JPEG);
    expect(await box.get('QA-AAAA-AAAA')).toBeNull();
    expect(await box.remove(r.code, 'dev_bbbbbbbbbbbbbbbb')).toBe(false);
    expect(await box.remove(r.code, 'dev_aaaaaaaaaaaaaaaa')).toBe(true);
    expect(await box.get(r.code)).toBeNull();
    expect([...st.m.keys()].filter((k) => k !== 'qa:index')).toEqual([]);
  });

  it('rate limits: per device per hour, and per day for the whole inbox', async () => {
    let t = 0;
    const box = new QaInbox(mem(), () => t, seeded(4));
    for (let i = 0; i < QA_LIMITS.perDeviceHour; i++) expect((await box.submit(body())).ok).toBe(true);
    expect(await box.submit(body())).toEqual({ ok: false, err: 'rate_device' });
    expect((await box.submit(body({ device: 'dev_cccccccccccccccc' }))).ok).toBe(true); // another phone is fine
    t += 3600_001;
    expect((await box.submit(body())).ok).toBe(true); // an hour later the first phone may send again
    const day = new QaInbox(mem(), () => t, seeded(5));
    for (let i = 0; i < QA_LIMITS.perDay; i++) expect((await day.submit(body({ device: `dev_${String(i).padStart(14, '0')}` }))).ok).toBe(true);
    expect(await day.submit(body({ device: 'dev_zzzzzzzzzzzzzzzz' }))).toEqual({ ok: false, err: 'rate_day' });
  });

  it('bounded: the oldest go first by count, by bytes and by age; the store holds nothing stale', async () => {
    let t = 0;
    const st = mem();
    const box = new QaInbox(st, () => t, seeded(6));
    const codes: string[] = [];
    for (let i = 0; i < QA_LIMITS.keep + 5; i++) {
      t += 10 * 60_000; // 10 min apart: never hits the hourly device limit (6 per hour < 12)
      const r = await box.submit(body());
      if (r.ok) codes.push(r.code);
    }
    expect(codes.length).toBe(QA_LIMITS.keep + 5);
    expect((await box.stats()).count).toBe(QA_LIMITS.keep);
    expect(await box.get(codes[0])).toBeNull();
    expect(await box.get(codes.at(-1))).not.toBeNull();
    expect([...st.m.keys()].filter((k) => k.startsWith('qa:r:')).length).toBe(QA_LIMITS.keep);
    t += QA_LIMITS.keepDays * 24 * 3600_000 + 1;
    expect(await box.gc()).toBe(QA_LIMITS.keep);
    expect((await box.stats()).count).toBe(0);
    expect([...st.m.keys()]).toEqual(['qa:index']);
  });

  it('bytes cap: big screenshots push old reports out before the inbox passes totalBytes', async () => {
    let t = 0;
    const box = new QaInbox(mem(), () => t, seeded(8));
    const shot = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(QA_LIMITS.shotMax - 10, 1)]).toString('base64');
    for (let i = 0; i < 80; i++) {
      t += 10 * 60_000;
      expect((await box.submit(body({ shot }))).ok).toBe(true);
    }
    const s = await box.stats();
    expect(s.bytes).toBeLessThanOrEqual(QA_LIMITS.totalBytes);
    expect(s.count).toBeLessThan(80);
  });

  it('a torn index never blocks new reports', async () => {
    const st = mem();
    st.m.set('qa:index', '{not json');
    const box = new QaInbox(st, () => 5, seeded(9));
    expect((await box.submit(body())).ok).toBe(true);
    expect((await box.stats()).count).toBe(1);
  });
});

const req = (method: string, p: string, b = '', headers: Record<string, string> = {}): QaReq => {
  const u = new URL(p, 'http://x');
  return { method, path: u.pathname, query: u.searchParams, header: (h) => headers[h.toLowerCase()] ?? null, body: async () => b };
};

describe('QA-INBOX-1 HTTP routes', () => {
  it('submit 201 → report → shot bytes; list needs the token; CORS allows POST from the Pages origin', async () => {
    const box = new QaInbox(mem(), () => 1, seeded(10));
    const pre = await handleQa(box, req('OPTIONS', '/qa/submit'));
    expect(pre.status).toBe(204);
    expect(pre.headers['access-control-allow-methods']).toContain('POST');
    const sub = await handleQa(box, req('POST', '/qa/submit', JSON.stringify(body({ shot: JPEG }))));
    expect(sub.status).toBe(201);
    const { code } = JSON.parse(sub.body as string) as { code: string };
    const got = await handleQa(box, req('GET', `/qa/r/${code}`));
    expect(JSON.parse(got.body as string).note).toBe('Марта прыгает');
    const img = await handleQa(box, req('GET', `/qa/r/${code}/shot.jpg`));
    expect(img.headers['content-type']).toBe('image/jpeg');
    expect(Buffer.from(img.body as Uint8Array).equals(Buffer.from(JPEG, 'base64'))).toBe(true);
    expect((await handleQa(box, req('GET', '/qa/list'))).status).toBe(403);
    expect((await handleQa(box, req('GET', '/qa/list'), { readToken: 'secret' })).status).toBe(403);
    const ok = await handleQa(box, req('GET', '/qa/list', '', { authorization: 'Bearer secret' }), { readToken: 'secret' });
    expect(JSON.parse(ok.body as string).list[0].id).toBe(code);
    expect((await handleQa(box, req('POST', '/qa/submit', '{bad'))).status).toBe(400);
    expect((await handleQa(box, req('POST', '/qa/submit', 'x'.repeat(QA_LIMITS.bodyMax + 1)))).status).toBe(413);
    expect((await handleQa(box, req('DELETE', `/qa/r/${code}`, '', { 'x-qa-device': 'dev_aaaaaaaaaaaaaaaa' }))).status).toBe(200);
    expect((await handleQa(box, req('GET', `/qa/r/${code}`))).status).toBe(404);
    const h = JSON.parse((await handleQa(box, req('GET', '/qa/health'))).body as string);
    expect(h).toMatchObject({ ok: true, count: 0, list: false });
  });

  it('the Node server answers /qa/* over real HTTP and keeps reports on disk across a restart', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-qa-'));
    const start = async () => {
      const qa = nodeQaInbox(dir, '');
      const srv = http.createServer((rq, rs) => {
        if (qa.route(rq, rs)) return;
        rs.end('game');
      });
      await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
      return { srv, base: `http://127.0.0.1:${(srv.address() as { port: number }).port}` };
    };
    const a = await start();
    const res = await fetch(`${a.base}/qa/submit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body({ shot: JPEG })) });
    expect(res.status).toBe(201);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    const { code } = (await res.json()) as { code: string };
    a.srv.close();
    const b = await start();
    const rec = (await (await fetch(`${b.base}/qa/r/${code}`)).json()) as { cats: string[] };
    expect(rec.cats).toEqual(['npc-tp', 'sound']);
    const img = await fetch(`${b.base}/qa/r/${code}/shot.jpg`);
    expect(Buffer.from(await img.arrayBuffer()).equals(Buffer.from(JPEG, 'base64'))).toBe(true);
    expect(await (await fetch(`${b.base}/other`)).text()).toBe('game');
    b.srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
