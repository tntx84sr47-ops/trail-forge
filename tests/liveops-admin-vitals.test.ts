/* ==== LIVEOPS ==== S-0d4f95d: GET /admin/vitals (owner token) names the slow rooms and each physics room's step; /health stays numbers-only. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { HubVitals, physRoomsList, BUSY_WINDOW_MIN, PHYS_SLOW_STEP_US } from '../server/world/hub-vitals.ts';
import { vitalsRoute, VITALS_ROUTE } from '../server/world/room-invariants.ts';
import { SLOW_ROOM_MS } from '../server/world/hub-vitals.ts';

const rig = () => {
  let t = 0;
  let wall = 1_000 * 60_000;
  const v = new HubVitals(() => t, () => {}, () => wall);
  const step = (code: string, ms: number) => { v.begin(); t += ms; v.room(code); v.end(); t += 50; };
  return { v, step, tick: (ms: number) => (wall += ms) };
};

describe('S-0d4f95d: slow rooms list', () => {
  it('only rooms whose step reached SLOW_ROOM_MS, newest first, latest ms; warm-up steps do not count', () => {
    const { v, step, tick } = rig();
    for (let i = 0; i < 10; i++) step('CALM', 2);
    for (let i = 0; i < 6; i++) step('AAAA', SLOW_ROOM_MS + 5); // 5 warm-up steps, then slow
    tick(60_000);
    for (let i = 0; i < 6; i++) step('BBBB', SLOW_ROOM_MS + 20);
    const list = v.slowRoomsList();
    expect(list.map((r) => r.code)).toEqual(['BBBB', 'AAAA']);
    expect(list[0]!.ms).toBeGreaterThanOrEqual(SLOW_ROOM_MS);
    expect(list[0]!.at).toMatch(/^\d{4}-\d\d-\d\dT/);
    tick(60_000);
    step('AAAA', SLOW_ROOM_MS + 40); // AAAA slow again → newest
    expect(v.slowRoomsList()[0]!.code).toBe('AAAA');
    tick((BUSY_WINDOW_MIN + 5) * 60_000);
    expect(v.slowRoomsList()).toEqual([]); // older than 24 h
  });
  it('/health never carries room codes', () => {
    const { v, step } = rig();
    for (let i = 0; i < 6; i++) step('SECRETCD', SLOW_ROOM_MS + 5);
    expect(JSON.stringify(v.stats())).not.toContain('SECRETCD');
  });
});

describe('S-0d4f95d: physics rooms list', () => {
  it('errors first, then slowest; rooms without physics left out', () => {
    const sims: [string, { physWorlds: number; phys: { stats: { error: string | null; stepUs?: number } } | null }][] = [
      ['P1', { physWorlds: 1, phys: { stats: { error: null, stepUs: 120 } } }],
      ['P2', { physWorlds: 1, phys: { stats: { error: null, stepUs: PHYS_SLOW_STEP_US + 1 } } }],
      ['NOPH', { physWorlds: 0, phys: null }],
      ['P3', { physWorlds: 1, phys: { stats: { error: 'jolt init', stepUs: 0 } } }],
    ];
    expect(physRoomsList(sims)).toEqual([
      { code: 'P3', stepUs: 0, slow: false, error: 'jolt init' },
      { code: 'P2', stepUs: PHYS_SLOW_STEP_US + 1, slow: true, error: null },
      { code: 'P1', stepUs: 120, slow: false, error: null },
    ]);
  });
});

describe('S-0d4f95d: the route is behind the owner token', () => {
  const rep = () => ({ slowRooms: [{ code: 'AAAA' }] });
  it('other paths → null; no token configured / wrong / missing → 403; POST → 405; right token → 200 with the report', () => {
    expect(vitalsRoute('/health', 'GET', 'Bearer t', 't', rep)).toBeNull();
    expect(vitalsRoute(VITALS_ROUTE, 'GET', 'Bearer t', undefined, rep)!.status).toBe(403);
    expect(vitalsRoute(VITALS_ROUTE, 'GET', 'Bearer x', 't', rep)!.status).toBe(403);
    expect(vitalsRoute(VITALS_ROUTE, 'GET', undefined, 't', rep)!.status).toBe(403);
    expect(vitalsRoute(VITALS_ROUTE, 'POST', 'Bearer t', 't', rep)!.status).toBe(405);
    const ok = vitalsRoute(VITALS_ROUTE + '?x=1', 'GET', 'Bearer t', 't', rep)!;
    expect(ok.status).toBe(200);
    expect(JSON.parse(ok.body)).toEqual({ ok: true, slowRooms: [{ code: 'AAAA' }] });
  });
  it('wired on Node and in the Cloudflare object (the worker checks the token before it forwards /admin/*)', () => {
    expect(readFileSync('server/world/node-server.ts', 'utf8')).toContain('vitalsRoute(');
    const w = readFileSync('server/cf/worker.ts', 'utf8');
    expect(w).toContain("ap.pathname === '/admin/vitals'");
    expect(w).toContain("url.pathname.startsWith('/admin/')");
  });
});
