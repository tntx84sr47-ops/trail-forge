/* ==== LIVEOPS ==== S-06d3063 + S-d5d2fa3 + S-d9e4140 + S-893717a: hub vitals in /health. */
import { describe, it, expect } from 'vitest';
import { Hub, PROTOCOL, type Store } from '../server/world/hub.ts';
import { HubVitals, SLOW_ROOM_MS, SLOW_LOG_EVERY_MS, MAX_WINDOW_MS, WARMUP_STEPS, COPIES_PER_ROOM, SNAP_WARN_BYTES } from '../server/world/hub-vitals.ts';
import { META_KEY, META_BAK } from '../server/world/room-backup.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}

describe('HubVitals (pure)', () => {
  it('measures pump time, gap, the slowest room, and logs a slow room once per 10 min — without its code in the stats', () => {
    let t = 0;
    let wall = 1_000_000;
    const logs: string[] = [];
    const v = new HubVitals(() => t, (m) => logs.push(m), () => wall);
    expect(v.stats().pumpClock).toBe('idle');
    const warm = (code: string) => { for (let i = 0; i < WARMUP_STEPS; i++) { v.begin(); t += 200; v.room(code); v.end(); } }; // a room's world is built: not "slow"
    const pump = (rooms: Array<[string, number]>) => {
      v.begin();
      for (const [code, ms] of rooms) {
        t += ms;
        v.room(code);
      }
      t += 1;
      v.end();
      t += 50; // the timer
      wall += 50;
    };
    warm('AAAAAA');
    warm('BBBBBB');
    expect(logs).toHaveLength(0);
    expect(v.stats().slowRoomMs).toBe(0);
    pump([['AAAAAA', 4], ['BBBBBB', 2]]);
    pump([['AAAAAA', 4], ['BBBBBB', SLOW_ROOM_MS + 5]]);
    const s = v.stats();
    expect(s.pumps).toBe(2 + 2 * WARMUP_STEPS);
    expect(s.pumpMs).toBe(4 + SLOW_ROOM_MS + 5 + 1);
    expect(s.pumpMaxMs).toBe(200); // the warm-up pumps still count for the hub (it was busy), only not as a slow ROOM
    expect(s.slowRoomMs).toBe(SLOW_ROOM_MS + 5);
    expect(s.slowPumps).toBe(1 + 2 * WARMUP_STEPS);
    expect(s.pumpClock).toBe('ok');
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain('BBBBBB');
    expect(JSON.stringify(s)).not.toMatch(/AAAAAA|BBBBBB/); // /health is public: numbers only
    for (let i = 0; i < 20; i++) pump([['BBBBBB', SLOW_ROOM_MS + 1]]);
    expect(logs).toHaveLength(1); // bounded
    wall += SLOW_LOG_EVERY_MS;
    pump([['BBBBBB', SLOW_ROOM_MS + 1]]);
    expect(logs).toHaveLength(2);
    expect(v.stats().slowRooms).toBe(1);
  });

  it('the max forgets an old spike after the window; a Workers-style frozen clock says frozen, not 0 ms', () => {
    let t = 0;
    let wall = 0;
    const v = new HubVitals(() => t, () => {}, () => wall);
    v.begin(); t += 80; v.room('X'); v.end();
    expect(v.stats().pumpMaxMs).toBe(80);
    expect(v.stats().slowRoomMs).toBe(0); // first step of X: warm-up
    wall += MAX_WINDOW_MS + 1;
    v.begin(); t += 3; v.room('X'); v.end();
    expect(v.stats().pumpMaxMs).toBe(3);
    const g = new HubVitals(() => t, () => {}, () => wall);
    for (let i = 0; i < 3; i++) { g.begin(); t += 2; g.end(); t += 118; } // a 50 ms timer that only fires every 120 ms
    expect(g.stats().pumpGapMs).toBe(120);
    const frozen = new HubVitals(() => 42, () => {}, () => 0);
    for (let i = 0; i < 60; i++) { frozen.begin(); frozen.room('X'); frozen.end(); }
    expect(frozen.stats().pumpClock).toBe('frozen');
    const empty = new HubVitals(() => 42, () => {}, () => 0);
    for (let i = 0; i < 60; i++) { empty.begin(); empty.end(); }
    expect(empty.stats().pumpClock).toBe('idle'); // no live room: nothing to say about the clock
  });
});

describe('hub vitals on a real Hub', () => {
  it('/health stats carry the pump numbers after a live room runs, and no room code', async () => {
    let clock = 1_000_000;
    const hub = new Hub(memStore(), { now: () => clock });
    await hub.init();
    const msgs: Record<string, unknown>[] = [];
    const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
    await h.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Dad', profile: 'adult', char: 'hero' }));
    await h.message(JSON.stringify({ t: 'createRoom', mode: 'family', name: 'F' }));
    const code = (msgs.find((m) => m.t === 'room') as { room: { code: string } }).room.code;
    for (let i = 0; i < 10; i++) {
      clock += 50;
      await hub.pump();
    }
    const s = hub.stats() as Record<string, unknown>;
    expect(s.pumps).toBe(10);
    expect(s.pumpClock).toBe('ok');
    expect(typeof s.pumpAvgMs).toBe('number');
    expect(s.pumpMaxMs as number).toBeGreaterThanOrEqual(s.pumpAvgMs as number);
    expect(s.pumpMaxMs as number).toBeLessThan(5_000);
    expect(s.rosterRestored).toBe(false);
    expect(s.busyMin24h).toBe(0); // S-2e1101b: a healthy hub
    expect(JSON.stringify(s)).not.toContain(code);
  });

  it('rosterRestored is true when the roster was damaged and opened from its copy (and false on a clean start)', async () => {
    const store = memStore();
    const a = new Hub(store, { now: () => 5_000 });
    await a.init();
    const h = a.accept({ send: () => {}, close: () => {} });
    await h.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Dad', profile: 'adult', char: 'hero' }));
    await h.message(JSON.stringify({ t: 'createRoom', mode: 'family', name: 'F' }));
    await a.save();
    expect(store.m.get(META_BAK)).toBeTruthy();
    const clean = new Hub(store, { now: () => 6_000 });
    await clean.init();
    expect((clean.stats() as { rosterRestored: boolean }).rosterRestored).toBe(false);
    store.m.set(META_KEY, '{"players": {"cut short'); // a write cut short
    const b = new Hub(store, { now: () => 7_000 });
    await b.init();
    expect((b.stats() as { rosterRestored: boolean; rooms: number }).rosterRestored).toBe(true);
    expect((b.stats() as { rooms: number }).rooms).toBe(1); // the copy opened, the world is there
  });

  it('S-159782a: /health shows snapshot sizes and the estimated store size; a deleted world stops counting', async () => {
    let clock = 2_000_000;
    const store = memStore();
    const hub = new Hub(store, { now: () => clock });
    await hub.init();
    const msgs: Record<string, unknown>[] = [];
    const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
    await h.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Dad', profile: 'adult', char: 'hero' }));
    await h.message(JSON.stringify({ t: 'createRoom', mode: 'family', name: 'F' }));
    const code = (msgs.find((m) => m.t === 'room') as { room: { code: string } }).room.code;
    clock += 50;
    await hub.pump();
    await hub.save();
    const s = hub.stats() as unknown as Record<string, number>;
    const stored = store.m.get('sim:' + code)!;
    expect(s.snapRooms).toBe(1);
    expect(s.snapMaxBytes).toBe(stored.length); // the value written is the snapshot itself, unchanged
    expect(s.snapTotalBytes).toBe(stored.length);
    expect(s.estStoreBytes).toBe(stored.length * COPIES_PER_ROOM);
    await h.message(JSON.stringify({ t: 'deleteRoom', code, confirm: code }));
    expect((hub.stats() as unknown as Record<string, number>).snapRooms).toBe(0);
  });
});

describe('HubVitals snapshot sizes (pure)', () => {
  it('logs a big world once, and returns the snapshot untouched', () => {
    const logs: string[] = [];
    const v = new HubVitals(() => 0, (m) => logs.push(m), () => 0);
    const small = '{"a":1}';
    expect(v.snap('AAAAAA', small)).toBe(small);
    const big = 'x'.repeat(SNAP_WARN_BYTES + 1);
    expect(v.snap('BBBBBB', big)).toBe(big);
    v.snap('BBBBBB', big);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain('BBBBBB');
    const s = v.stats();
    expect(s.snapMaxBytes).toBe(big.length);
    expect(s.snapTotalBytes).toBe(big.length + small.length);
    expect(JSON.stringify(s)).not.toMatch(/AAAAAA|BBBBBB/);
  });
});

describe('S-9d2a22f + S-a7e5db5 + S-4b24883 + S-94906cd: physics, versions and engines in /health', () => {
  it('hubShape counts Jolt worlds vs the cap and rooms with a physics error, and lists tiers / world versions', async () => {
    const { hubShape, engineOf } = await import('../server/world/hub-vitals.ts');
    const { MAX_PHYS_WORLDS } = await import('../server/world/phys-cap.ts');
    const sh = hubShape(
      [{ physWorlds: 1, phys: { stats: { error: null } } }, { physWorlds: 1, phys: { stats: { error: 'Aborted(OOM)' } } }, { physWorlds: 0, phys: null }],
      { A: { worldV: 2 }, B: {}, C: { worldV: 2 } },
    );
    expect(sh).toMatchObject({ physWorlds: 2, physCap: MAX_PHYS_WORLDS, physErrorRooms: 1, tiers: ['full', 'lite'], worldVs: [1, 2], roomsV2: 2 });
    expect(engineOf(undefined)).toBe('web');
    expect(engineOf('godot')).toBe('godot');
    expect(engineOf('<script>')).toBe('other'); // never echoes what a client sent
  });

  it('S-5a9dd2c: hubShape counts rooms whose Jolt step is slow and reports the slowest step', async () => {
    const { hubShape, PHYS_SLOW_STEP_US } = await import('../server/world/hub-vitals.ts');
    const sh = hubShape(
      [
        { physWorlds: 1, phys: { stats: { error: null, stepUs: 120 } } },
        { physWorlds: 1, phys: { stats: { error: null, stepUs: PHYS_SLOW_STEP_US + 1 } } },
        { physWorlds: 1, phys: { stats: { error: null, stepUs: PHYS_SLOW_STEP_US } } }, // exactly at the line is not slow
        { physWorlds: 0, phys: null },
      ],
      {},
    );
    expect(sh.physSlowSteps).toBe(1);
    expect(sh.physStepUsMax).toBe(PHYS_SLOW_STEP_US + 1);
    expect(hubShape([], {})).toMatchObject({ physSlowSteps: 0, physStepUsMax: 0 });
  });

  it('a real hub counts connected clients per engine and forgets them on close', async () => {
    const hub = new Hub(memStore(), { now: () => 3_000_000 });
    await hub.init();
    const conns = [undefined, 'godot', 'godot'].map((client) => {
      const h = hub.accept({ send: () => {}, close: () => {} });
      return { h, client };
    });
    for (const [i, { h, client }] of conns.entries()) await h.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'P' + i, profile: 'adult', char: 'hero', ...(client ? { client } : {}) }));
    const st = () => hub.stats() as unknown as { clients: Record<string, number>; physCap: number; worldVDefault: number };
    expect(st().clients).toEqual({ web: 1, godot: 2, other: 0 });
    conns[1]!.h.close();
    expect(st().clients).toEqual({ web: 1, godot: 1, other: 0 });
    expect(st().physCap).toBeGreaterThan(0);
    expect([1, 2]).toContain(st().worldVDefault);
  });
});

import { BUSY_GAP_MS, BUSY_WINDOW_MIN } from '../server/world/hub-vitals.ts';
import { BUSY_GAP_MS as PHONE_BUSY_GAP_MS } from '../client/src/net/server-busy.ts';
describe('S-2e1101b: /health counts busy minutes of the last 24 h', () => {
  const rig = () => {
    let t = 0;
    let wall = 1_000 * 60_000; // a whole minute
    const v = new HubVitals(() => t, () => {}, () => wall);
    const pump = (gapMs: number, live = true) => { v.begin(); t += 1; if (live) v.room('X'); v.end(); t += gapMs - 1; };
    return { v, pump, tick: (ms: number) => (wall += ms) };
  };
  it('the same threshold as the phones', () => expect(BUSY_GAP_MS).toBe(PHONE_BUSY_GAP_MS));
  it('a minute counts once however many slow pumps it had; a fast hub counts nothing', () => {
    const { v, pump, tick } = rig();
    for (let i = 0; i < 40; i++) pump(50);
    expect(v.stats().busyMin24h).toBe(0);
    for (let i = 0; i < 40; i++) pump(400); // the smoothed gap climbs over 150 within a few pumps
    expect(v.stats().busyMin24h).toBe(1);
    tick(60_000);
    for (let i = 0; i < 5; i++) pump(400);
    expect(v.stats().busyMin24h).toBe(2);
    tick(60_000);
    for (let i = 0; i < 60; i++) pump(50); // recovered: this minute is not busy (the gap smooths back down)
    const before = v.stats().busyMin24h;
    tick(60_000);
    for (let i = 0; i < 20; i++) pump(50);
    expect(v.stats().busyMin24h).toBe(before);
  });
  it('no live room → not counted (nobody felt it); minutes older than 24 h drop out', () => {
    const { v, pump, tick } = rig();
    for (let i = 0; i < 40; i++) pump(400, false);
    expect(v.stats().busyMin24h).toBe(0);
    for (let i = 0; i < 40; i++) pump(400);
    expect(v.stats().busyMin24h).toBe(1);
    tick((BUSY_WINDOW_MIN + 1) * 60_000);
    expect(v.stats().busyMin24h).toBe(0);
    expect(JSON.stringify(v.stats())).toContain('"busyMin24h":0');
  });
});

import { longestRun } from '../server/world/hub-vitals.ts';
describe('S-e974f0b: /health busyMax24h — the longest run of busy minutes', () => {
  it('longestRun: consecutive minute numbers', () => {
    expect(longestRun([])).toBe(0);
    expect(longestRun([7])).toBe(1);
    expect(longestRun([1, 3, 5, 7])).toBe(1); // many short blips
    expect(longestRun([1, 2, 3, 4, 9, 10])).toBe(4); // one long stall
    expect(longestRun([1, 2, 5, 6, 7, 20])).toBe(3);
  });
  it('one long stall vs the same number of blips, through the hub', () => {
    const mk = () => {
      let t = 0;
      let wall = 1_000 * 60_000;
      const v = new HubVitals(() => t, () => {}, () => wall);
      const pump = (gapMs: number) => { v.begin(); t += 1; v.room('X'); v.end(); t += gapMs - 1; };
      return { v, pump, tick: (ms: number) => (wall += ms) };
    };
    const a = mk(); // 3 busy minutes back to back
    for (let m = 0; m < 3; m++) { for (let i = 0; i < 40; i++) a.pump(400); a.tick(60_000); }
    expect(a.v.stats().busyMin24h).toBe(3);
    expect(a.v.stats().busyMax24h).toBe(3);
    const b = mk(); // 3 busy minutes with calm minutes between
    for (let m = 0; m < 3; m++) {
      for (let i = 0; i < 40; i++) b.pump(400);
      for (let i = 0; i < 80; i++) b.pump(50); // recovers within the same minute (the gap is smoothed)
      b.tick(60_000);
      for (let i = 0; i < 40; i++) b.pump(50); // a calm minute
      b.tick(60_000);
    }
    expect(b.v.stats().busyMin24h).toBe(3);
    expect(b.v.stats().busyMax24h).toBe(1);
    expect(JSON.stringify(b.v.stats())).toContain('"busyMax24h":1');
    b.tick((BUSY_WINDOW_MIN + 10) * 60_000); // a day later: nothing left
    expect(b.v.stats().busyMax24h).toBe(0);
  });
});
