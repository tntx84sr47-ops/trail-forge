// LIVEOPS VQ3 report transport — the client side (client/src/net/report-send.ts) against the real report store.
import { beforeEach, describe, expect, it } from 'vitest';
import { flushOutbox, outbox, reportBase, scrubNote, sendReport, sentReports, withdrawReport, OUTBOX_MAX, type ReportPayload } from '../client/src/net/report-send.ts';
import { handleReport, type ReportKV } from '../server/reports/report-store.ts';

const ls = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => ls.get(k) ?? null,
  setItem: (k: string, v: string) => void ls.set(k, v),
  removeItem: (k: string) => void ls.delete(k),
} as Storage;

function server() {
  const m = new Map<string, string>();
  const kv: ReportKV = { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
  let n = 1;
  const state = { down: false, calls: 0 };
  const f = async (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => {
    state.calls++;
    if (state.down) throw new TypeError('Failed to fetch');
    const u = new URL(url);
    const out = await handleReport({ method: init.method, path: u.pathname + u.search, headers: init.headers, ...(init.body ? { body: init.body } : {}) }, kv, { now: () => Date.UTC(2026, 11, 7) + n++ * 1000, rand: Math.random });
    return { status: out.status, json: async () => JSON.parse(out.body) };
  };
  return { f, state, m };
}
const P = (over: Partial<ReportPayload> = {}): ReportPayload => ({ text: 'TF QA REPORT', note: 'tree floats', cats: ['gfx'], sha: 'abc', ver: '1.4.0', lang: 'en', screen: '956x440@3.0', src: 'qa', ...over });

beforeEach(() => ls.clear());

describe('VQ3 client: report transport', () => {
  it('the inbox lives on the game server: ?server= override, the built-in server, else this host', () => {
    expect(reportBase({ protocol: 'https:', host: 'x.github.io', search: '' }, 'https://tf.example.workers.dev')).toBe('https://tf.example.workers.dev');
    expect(reportBase({ protocol: 'https:', host: 'x.github.io', search: '?server=ws://127.0.0.1:3875/tf-ws' }, 'https://a.dev')).toBe('http://127.0.0.1:3875');
    expect(reportBase({ protocol: 'https:', host: 'game.example', search: '' }, '')).toBe('https://game.example');
  });

  it('sends with consent and a stable per-install device key; remembers the code', async () => {
    const s = server();
    const r = await sendReport('http://srv', P(), s.f);
    expect(r.ok).toBe(true);
    expect(r.code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    const dev = ls.get('tf.report.device');
    expect(dev).toMatch(/^[0-9a-f]{20}$/);
    await sendReport('http://srv', P(), s.f);
    expect(ls.get('tf.report.device')).toBe(dev);
    expect(sentReports().map((x) => x.code)).toContain(r.code);
  });

  it(`offline: kept in a bounded outbox (≤ ${OUTBOX_MAX}, never a screenshot), sent later by flushOutbox`, async () => {
    const s = server();
    s.state.down = true;
    for (let i = 0; i < OUTBOX_MAX + 2; i++) {
      const r = await sendReport('http://srv', P({ note: `n${i}`, shot: 'data:image/jpeg;base64,AAAA' }), s.f);
      expect(r).toMatchObject({ ok: false, reason: 'offline', queued: true });
    }
    expect(outbox()).toHaveLength(OUTBOX_MAX);
    expect(outbox().map((p) => p.note)).toEqual(['n2', 'n3', 'n4']); // the newest stay
    expect(outbox().every((p) => p.shot === undefined)).toBe(true);
    s.state.down = false;
    const codes = await flushOutbox('http://srv', s.f);
    expect(codes).toHaveLength(OUTBOX_MAX);
    expect(outbox()).toHaveLength(0);
  });

  it('a refused report is not queued; rate limit is reported as slow_down', async () => {
    const s = server();
    const bad = await sendReport('http://srv', P({ text: '', note: '' }), s.f);
    expect(bad).toMatchObject({ ok: false, reason: 'refused' });
    expect(outbox()).toHaveLength(0);
    for (let i = 0; i < 5; i++) expect((await sendReport('http://srv', P(), s.f)).ok).toBe(true);
    expect(await sendReport('http://srv', P(), s.f)).toMatchObject({ ok: false, reason: 'slow_down' });
    expect(outbox()).toHaveLength(0);
  });

  it('this phone can take its report back; the server forgets it', async () => {
    const s = server();
    const { code } = await sendReport('http://srv', P(), s.f);
    expect(await withdrawReport('http://srv', code!, s.f)).toBe(true);
    expect(sentReports()).toHaveLength(0);
    expect(s.m.size).toBe(1); // only the index is left
  });

  it('the note loses e-mails and phone numbers before it is built into the report', () => {
    expect(scrubNote('папа: dad@mail.ru, 8 912 345 67 89, дерево висит в воздухе у 12.5')).toBe('папа: [email], [number], дерево висит в воздухе у 12.5');
  });
});
