import { describe, it, expect } from 'vitest';
import http from 'node:http';
// @ts-expect-error plain .mjs helpers
import { benchUrl, planRuns, evaluate, attribute, pointsOf } from '../scripts/perf/lib.mjs';
// @ts-expect-error plain .mjs helpers
import { runOne, subst } from '../scripts/perf/run.mjs';

const pt = (name: string, meanMs: number, o: Record<string, unknown> = {}) => ({ name, frames: 1000, calls: 100, triangles: 1e5, geometries: 1, textures: 1, programs: 1, meanMs, p95Ms: meanMs, low1Fps: 1000 / (meanMs * 1.2), slow33: 0, fpsFirst: 1000 / meanMs, fpsLast: 1000 / meanMs, ...o });
const rep = (...points: unknown[]) => ({ done: true, tiers: [{ tier: 'high', points }] });

describe('WD-7 perf automation (pure parts)', () => {
  it('plans: baseline is the 3 scenes with dyn, ablation is plain + one run per switch', () => {
    const base = 'https://x.test/game/';
    expect(planRuns('baseline', base).map((r: { id: string }) => r.id)).toEqual(['baseline']);
    const u = new URL(planRuns('baseline', base)[0].url);
    expect(u.searchParams.get('spots')).toBe('camp,village,forest');
    expect(u.searchParams.get('dyn')).toBe('1');
    const ids = planRuns('full', base).map((r: { id: string }) => r.id);
    expect(ids[0]).toBe('baseline');
    expect(ids).toContain('plain-forest');
    expect(ids).toContain('abl-shadows');
    expect(new URL(benchUrl(base, { abl: 'grass' })).searchParams.get('abl')).toBe('grass');
    expect(() => planRuns('nope', base)).toThrow();
  });
  it('budgets: pass at 60 FPS, fail on low FPS, bad 1% low, hitches and thermal fall', () => {
    const b = { meanFps: 55, low1Fps: 40, slow33Share: 0.01, thermalKeep: 0.9 };
    expect(evaluate(rep(pt('camp', 1000 / 60)), b).ok).toBe(true);
    expect(evaluate(rep(pt('camp', 1000 / 45)), b).fails[0]).toMatch(/mean 45/);
    expect(evaluate(rep(pt('camp', 1000 / 60, { low1Fps: 30 })), b).ok).toBe(false);
    expect(evaluate(rep(pt('camp', 1000 / 60, { slow33: 50 })), b).ok).toBe(false);
    expect(evaluate(rep(pt('camp', 1000 / 60, { fpsFirst: 60, fpsLast: 40 })), b).fails[0]).toMatch(/fell to 67/);
    expect(evaluate({ done: true, tiers: [] }, b).ok).toBe(false);
  });
  it('attribution ranks the feature whose removal gains the most FPS', () => {
    const runs = [
      { id: 'plain-forest', report: rep(pt('forest', 1000 / 45)) },
      { id: 'abl-grass', report: rep(pt('forest', 1000 / 47)) },
      { id: 'abl-shadows', report: rep(pt('forest', 1000 / 58)) },
      { id: 'abl-water', report: rep(pt('forest', 1000 / 45)) },
    ];
    const a = attribute(runs);
    expect(a.map((x: { feature: string }) => x.feature)).toEqual(['shadows', 'grass', 'water']);
    expect(a[0].gainFps).toBeCloseTo(13, 0);
    expect(pointsOf(runs[0].report)[0].fps).toBeCloseTo(45, 5);
  });
  it('secrets come from the environment, never from the file', () => {
    process.env.PERF_TEST_KEY = 'k';
    expect(subst({ h: 'Basic ${PERF_TEST_KEY}' }).h).toBe('Basic k');
    delete process.env.PERF_TEST_KEY;
    expect(() => subst({ h: '${PERF_TEST_KEY}' })).toThrow(/PERF_TEST_KEY/);
  });
});

describe('WD-7 WebDriver round trip against a mock hub', () => {
  it('starts a session, opens the bench link, polls until the report is done, closes the session', async () => {
    const seen: string[] = [];
    let polls = 0;
    const srv = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        seen.push(`${req.method} ${req.url}`);
        const send = (v: unknown) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ value: v })); };
        if (req.method === 'POST' && req.url === '/session') return send({ sessionId: 's1' });
        if (req.url?.endsWith('/url')) { expect(JSON.parse(body).url).toContain('bench=1'); return send(null); }
        if (req.url?.endsWith('/execute/sync')) return send(++polls < 3 ? null : JSON.stringify(rep(pt('camp', 16))));
        return send(null);
      });
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const port = (srv.address() as { port: number }).port;
    const r = await runOne({ hub: `http://127.0.0.1:${port}`, caps: { browserName: 'safari' } }, { id: 'baseline', url: 'https://x.test/?bench=1' }, { timeoutMs: 5000, pollMs: 10 });
    srv.close();
    expect(r.done).toBe(true);
    expect(polls).toBe(3);
    expect(seen[0]).toBe('POST /session');
    expect(seen.at(-1)).toBe('DELETE /session/s1');
  });
  it('a hub error becomes a clear failure and the session is still closed', async () => {
    const srv = http.createServer((_q, res) => { res.statusCode = 500; res.end(JSON.stringify({ value: { error: 'session not created', message: 'no device' } })); });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const port = (srv.address() as { port: number }).port;
    await expect(runOne({ hub: `http://127.0.0.1:${port}`, caps: {} }, { id: 'x', url: 'https://x.test/' }, { timeoutMs: 1000, pollMs: 10 })).rejects.toThrow(/no device/);
    srv.close();
  });
});
