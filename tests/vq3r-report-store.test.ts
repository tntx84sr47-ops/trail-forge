// LIVEOPS VQ3 report transport — the bounded report inbox (server/reports/report-store.ts).
import { describe, expect, it } from 'vitest';
import {
  DEVICE_BURST,
  GLOBAL_DAY,
  MAX_REPORTS,
  MAX_SHOT,
  MAX_TOTAL_BYTES,
  RETENTION_DAYS,
  formatReportId,
  handleReport,
  isReportPath,
  parseReportId,
  safeEqual,
  scrub,
  sweep,
  type ReportEnv,
  type ReportKV,
} from '../server/reports/report-store.ts';

function memKV(): ReportKV & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
function seeded(seed = 7): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
const DEV = 'a1b2c3d4e5f6a7b8c9d0';
const DAY = 86_400_000;

function setup(token?: string) {
  let t = Date.UTC(2026, 11, 7, 12);
  const kv = memKV();
  const env: ReportEnv = { now: () => t, rand: seeded(), ...(token ? { token } : {}) };
  const call = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    handleReport({ method, path, headers, ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}) }, kv, env);
  const post = (over: Record<string, unknown> = {}) => call('POST', '/report', { consent: true, device: DEV, text: 'TF QA REPORT test', note: 'tree floats', cats: ['gfx'], sha: 'abc1234', ver: '1.4.0', lang: 'ru', screen: '956x440@3', ...over });
  return { kv, env, call, post, tick: (ms: number) => (t += ms), now: () => t };
}

describe('VQ3 report store: consent and validation', () => {
  it('stores nothing without an explicit consent: true', async () => {
    const s = setup();
    for (const consent of [undefined, false, 'true', 1]) {
      const r = await s.post({ consent });
      expect(r.status).toBe(400);
      expect(JSON.parse(r.body).error).toBe('no_consent');
    }
    expect(s.kv.m.size).toBe(0);
  });

  it('refuses a bad device key, bad JSON, an empty report and a fake screenshot', async () => {
    const s = setup();
    expect((await s.post({ device: 'short' })).status).toBe(400);
    expect((await s.call('POST', '/report', '{not json')).status).toBe(400);
    expect(JSON.parse((await s.post({ text: '  ', note: '' })).body).error).toBe('empty');
    expect(JSON.parse((await s.post({ shot: 'javascript:alert(1)' })).body).error).toBe('bad_shot');
    expect((await s.post({ shot: 'data:image/jpeg;base64,' + 'A'.repeat(MAX_SHOT) })).status).toBe(413);
    expect((await s.call('POST', '/report', 'x'.repeat(400_000))).status).toBe(413);
  });

  it('a stored report is read back by its code, without the device key; text form for agents', async () => {
    const s = setup();
    const r = await s.post({ shot: 'data:image/jpeg;base64,/9j/AAAA' });
    expect(r.status).toBe(201);
    const { id, code } = JSON.parse(r.body);
    expect(code).toBe(formatReportId(id));
    expect(code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    const got = JSON.parse((await s.call('GET', `/report/${code.toLowerCase()}`)).body);
    expect(got.report.note).toBe('tree floats');
    expect(got.report.cats).toEqual(['gfx']);
    expect(got.report.shot).toBe(true);
    expect(JSON.stringify(got)).not.toContain(DEV);
    expect(got.report.shotDataUrl).toBeUndefined();
    const shot = JSON.parse((await s.call('GET', `/report/${id}/shot`)).body);
    expect(shot.shot).toBe('data:image/jpeg;base64,/9j/AAAA');
    const txt = await s.call('GET', `/report/${code}?format=text`);
    expect(txt.type).toContain('text/plain');
    expect(txt.body).toContain(`TF REPORT ${code}`);
    expect(txt.body).toContain('TF QA REPORT test');
    expect((await s.call('GET', '/report/ZZZZZZZZZZZZ')).status).toBe(404);
    expect((await s.call('GET', '/report/../reports')).status).toBe(403); // normalised to the listing, which is protected
  });

  it('masks e-mails everywhere and phone numbers in the typed note; keeps dates and positions in the report text', async () => {
    expect(scrub('call me +7 (912) 345-67-89 or dad@example.com')).toBe('call me [number] or [email]');
    const s = setup();
    const { id } = JSON.parse((await s.post({ note: 'my mail is x.y@mail.ru tel 89123456789', text: 'TF QA REPORT 2026-12-07T15:00:00.000Z pos=1234.5,2.0,-56.7 from a@b.co' })).body);
    const got = JSON.parse((await s.call('GET', `/report/${id}`)).body).report;
    expect(got.note).toBe('my mail is [email] tel [number]');
    expect(got.text).toContain('2026-12-07T15:00:00.000Z pos=1234.5,2.0,-56.7');
    expect(got.text).toContain('[email]');
  });

  it('codes: 60 random bits, tolerant parsing (case, dashes, O→0, I/L→1)', () => {
    expect(parseReportId('abcd-efgh-jkmn')).toBe('ABCDEFGHJKMN');
    expect(parseReportId('O0IL-0000-0000')).toBe('0011' + '00000000');
    expect(parseReportId('ABCD-EFGH-JKM')).toBeNull();
    expect(parseReportId('ABCD-EFGH-JKMU')).toBeNull(); // U is not Crockford
    expect(isReportPath('/report')).toBe(true);
    expect(isReportPath('/reports/health')).toBe(true);
    expect(isReportPath('/reporting')).toBe(false);
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
});

describe('VQ3 report store: auth', () => {
  it('listing is off without a server token, and needs the exact owner token when set', async () => {
    const off = setup();
    await off.post();
    expect((await off.call('GET', '/reports')).status).toBe(403);
    const s = setup('owner-secret-123');
    await s.post();
    s.tick(1000);
    await s.post({ note: 'second' });
    expect((await s.call('GET', '/reports')).status).toBe(401);
    expect((await s.call('GET', '/reports', undefined, { authorization: 'Bearer wrong' })).status).toBe(401);
    const ok = JSON.parse((await s.call('GET', '/reports', undefined, { authorization: 'Bearer owner-secret-123' })).body);
    expect(ok.list).toHaveLength(2);
    expect(ok.list[0].t).toBeGreaterThan(ok.list[1].t); // newest first
    expect(JSON.stringify(ok)).not.toContain(DEV);
    const since = JSON.parse((await s.call('GET', `/reports?since=${ok.list[1].t}`, undefined, { authorization: 'Bearer owner-secret-123' })).body);
    expect(since.list).toHaveLength(1);
    const h = JSON.parse((await s.call('GET', '/reports/health')).body);
    expect(h).toMatchObject({ ok: true, count: 2, listing: true });
  });

  it('delete: the sender with its device key, or the owner; nobody else', async () => {
    const s = setup('tok-abcdef');
    const { id } = JSON.parse((await s.post()).body);
    expect((await s.call('DELETE', `/report/${id}`)).status).toBe(401);
    expect((await s.call('DELETE', `/report/${id}`, undefined, { 'x-tf-device': 'ffffffffffffffffffff' })).status).toBe(401);
    expect((await s.call('DELETE', `/report/${id}`, undefined, { 'x-tf-device': DEV })).status).toBe(200);
    expect((await s.call('GET', `/report/${id}`)).status).toBe(404);
    const b = JSON.parse((await s.post()).body);
    expect((await s.call('DELETE', `/report/${b.id}`, undefined, { authorization: 'Bearer tok-abcdef' })).status).toBe(200);
    expect(JSON.parse((await s.call('GET', '/reports/health')).body).count).toBe(0);
  });
});

describe('VQ3 report store: bounded storage and rate limits', () => {
  it(`a device may send ${DEVICE_BURST} in 10 minutes, then waits`, async () => {
    const s = setup();
    for (let i = 0; i < DEVICE_BURST; i++) expect((await s.post()).status).toBe(201);
    const r = await s.post();
    expect(r.status).toBe(429);
    expect(JSON.parse(r.body).error).toBe('slow_down');
    expect((await s.post({ device: 'b'.repeat(20) })).status).toBe(201); // another phone is not blocked
    s.tick(11 * 60_000);
    expect((await s.post()).status).toBe(201);
  });

  it(`the whole server takes at most ${GLOBAL_DAY} a day`, async () => {
    const s = setup();
    let ok = 0;
    for (let i = 0; i < GLOBAL_DAY + 5; i++) {
      const dev = `d${String(i).padStart(19, '0')}`;
      if ((await s.post({ device: dev })).status === 201) ok++;
    }
    expect(ok).toBe(GLOBAL_DAY);
    s.tick(DAY + 1);
    expect((await s.post({ device: 'e'.repeat(20) })).status).toBe(201);
  });

  it(`keeps at most ${MAX_REPORTS} reports, the oldest go first, and no orphan keys stay behind`, async () => {
    const s = setup();
    const ids: string[] = [];
    for (let i = 0; i < MAX_REPORTS + 15; i++) {
      s.tick(5 * 60_000);
      const r = await s.post({ device: `p${String(i).padStart(19, '0')}` });
      expect(r.status).toBe(201);
      ids.push(JSON.parse(r.body).id);
      if (i % 300 === 299) s.tick(DAY); // stay under the daily cap
    }
    const h = JSON.parse((await s.call('GET', '/reports/health')).body);
    expect(h.count).toBe(MAX_REPORTS);
    expect((await s.call('GET', `/report/${ids[0]}`)).status).toBe(404);
    expect((await s.call('GET', `/report/${ids.at(-1)}`)).status).toBe(200);
    expect(s.kv.m.size).toBe(MAX_REPORTS + 1); // reports + the index
  });

  it('keeps the total size under the byte cap with screenshots', async () => {
    const s = setup();
    const shot = 'data:image/jpeg;base64,' + 'A'.repeat(MAX_SHOT - 40);
    for (let i = 0; i < 120; i++) {
      s.tick(10 * 60_000);
      expect((await s.post({ device: `s${String(i).padStart(19, '0')}`, shot })).status).toBe(201);
    }
    const h = JSON.parse((await s.call('GET', '/reports/health')).body);
    expect(h.bytes).toBeLessThanOrEqual(MAX_TOTAL_BYTES);
    expect(h.count).toBeLessThan(120);
    let stored = 0;
    for (const v of s.kv.m.values()) stored += v.length;
    expect(stored).toBeLessThanOrEqual(MAX_TOTAL_BYTES + 64_000); // + the index
  });

  it(`reports older than ${RETENTION_DAYS} days are gone (read and sweep)`, async () => {
    const s = setup();
    const { id } = JSON.parse((await s.post()).body);
    s.tick(RETENTION_DAYS * DAY + 1);
    expect((await s.call('GET', `/report/${id}`)).status).toBe(404);
    const gone = await sweep(s.kv, s.now());
    expect(gone).toEqual([id]);
    expect([...s.kv.m.keys()]).toEqual(['rep:idx']);
  });

  it('a broken index starts over instead of failing every send', async () => {
    const s = setup();
    s.kv.m.set('rep:idx', '{oops');
    expect((await s.post()).status).toBe(201);
  });
});
