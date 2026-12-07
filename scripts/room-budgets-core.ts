/**
 * LIVEOPS VQ3 (COMBAT, server part) — room-server performance and size measurements, shared by
 * tests/vq3-room-budgets.test.ts (fails on a regression past server/world/room-budgets.json) and
 * scripts/room-budgets.mts (prints the table: `npx vite-node scripts/room-budgets.mts`).
 *
 * Time is reported twice: raw ms, and as a ratio to a fixed CPU calibration loop measured in the same process
 * (`calibrate()`), so a slower CI machine does not read as a regression. Bytes and save sizes are deterministic.
 * No client code, no `three`.
 */
import { RoomSim } from '../server/world/room-sim.ts';
import { Hub, type Store } from '../server/world/hub.ts';
import { ensureCombat, spawnMob } from '../shared/combat/mobs.ts';
import { spawnBoss } from '../shared/combat/bosses.ts';
import type { GameEvent } from '../shared/index.ts';

export interface RoomMeasure {
  name: string;
  members: number;
  /** Simulated seconds measured. */
  seconds: number;
  /** Mean / 95th percentile ms of one 0.25 s advance (5 steps + events), all members online. */
  advMs: number;
  advP95: number;
  /** advMs / calibration ms (machine-independent-ish). */
  advRatio: number;
  /** Frames + events, bytes per second per member at 4 Hz. */
  bytesPerSec: number;
  /** One autosave (`save()`), bytes and ms. */
  saveBytes: number;
  saveMs: number;
  /** Creatures alive at the end (proves the fight was on). */
  mobs: number;
}
export interface HubMeasure {
  name: string;
  rooms: number;
  conns: number;
  /** Mean / p95 ms of one 50 ms hub pump (all rooms, frames, poses; autosave pumps excluded). */
  pumpMs: number;
  pumpP95: number;
  pumpRatio: number;
  /** Mean ms of an autosave pump (every room dirty). */
  autosaveMs: number;
  /** Bytes sent to each socket per second (mean). */
  bytesPerSec: number;
}

/** A fixed CPU workload (JSON + Math), ms; the median of 5 runs. */
export function calibrate(): number {
  const runs: number[] = [];
  const obj = { a: Array.from({ length: 400 }, (_, i) => ({ i, x: Math.sin(i), s: `n${i}` })) };
  for (let r = 0; r < 5; r++) {
    const t0 = performance.now();
    let acc = 0;
    for (let k = 0; k < 60; k++) {
      const s = JSON.stringify(obj);
      acc += (JSON.parse(s) as { a: unknown[] }).a.length;
      for (let i = 0; i < 2000; i++) acc += Math.sqrt(i * k + 1);
    }
    runs.push(performance.now() - t0 + acc * 0);
  }
  return runs.sort((a, b) => a - b)[2]!;
}

const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))]!;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const env = { events: [] as GameEvent[], heightAt: () => 0 };
const CREW = [
  { id: 'dad', profile: 'adult', char: 'hero' },
  { id: 'mom', profile: 'adult', char: 'hero' },
  { id: 'kid', profile: 'child', char: 'jacqueline' },
  { id: 'gran', profile: 'adult', char: 'hero' },
] as const;

export interface RoomScenario {
  name: string;
  worldV?: 1 | 2;
  hardcore?: boolean;
  members: number;
  fight?: boolean;
  seconds?: number;
}
export const ROOM_SCENARIOS: RoomScenario[] = [
  { name: 'family4', members: 4 },
  { name: 'hardcore-fight', hardcore: true, members: 3, fight: true },
  { name: 'family-v2', worldV: 2, members: 3 },
];

export function measureRoom(sc: RoomScenario, cal = calibrate()): RoomMeasure {
  const seconds = sc.seconds ?? 60;
  const r = new RoomSim({ seed: 11, worldV: sc.worldV ?? 1, hardcore: !!sc.hardcore });
  const crew = CREW.filter((c) => !(sc.hardcore && c.profile === 'child')).slice(0, sc.members);
  for (const c of crew) r.join(c.id, { profile: c.profile, char: c.char });
  const st = r.game.state;
  st.timeOfDay = 0.5;
  if (sc.fight) {
    const p = r.game.playerView(crew[0]!.id)!.player.position;
    ensureCombat(st);
    const kinds = ['touched_wolf', 'touched_boar', 'mist_wisp', 'artel_thug'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      spawnMob(st, kinds[i % 4]!, p.x + Math.sin(a) * (10 + (i % 3) * 4), p.z + Math.cos(a) * (10 + (i % 3) * 4), env);
    }
    spawnBoss(st, 'boss_breakwood', p.x + 14, p.z + 6, env);
  }
  for (const c of crew) r.addViewer(c.id);
  // warm-up (JIT, first frames), not measured
  for (let k = 0; k < 8; k++) {
    r.advance(0.25);
    r.takeEvents();
    for (const c of crew) r.frame(c.id);
  }
  const adv: number[] = [];
  let bytes = 0;
  for (let k = 0; k < seconds * 4; k++) {
    crew.forEach((c, i) => {
      const a = k * 0.4 + i * 2;
      r.command(c.id, { type: 'move', x: Math.sin(a), z: Math.cos(a), sprint: i === 0 && k % 20 < 5 });
      if (sc.fight && k % 3 === i) r.command(c.id, { type: 'strike' });
    });
    const t0 = performance.now();
    r.advance(0.25);
    adv.push(performance.now() - t0);
    const out = r.takeEvents();
    const ev = JSON.stringify(out.world).length;
    for (const c of crew) {
      const w = r.frame(c.id);
      if (w) bytes += JSON.stringify(w).length;
      bytes += ev + JSON.stringify(out.byPlayer[c.id] ?? []).length;
    }
  }
  const t1 = performance.now();
  const save = r.save();
  const saveMs = performance.now() - t1;
  const res: RoomMeasure = {
    name: sc.name,
    members: crew.length,
    seconds,
    advMs: mean(adv),
    advP95: pct(adv, 0.95),
    advRatio: mean(adv) / cal,
    bytesPerSec: Math.round(bytes / seconds / crew.length),
    saveBytes: save.length,
    saveMs,
    mobs: st.combat?.mobs.length ?? 0,
  };
  r.dispose();
  return res;
}

/** The hub with `rooms` Family rooms of 2 sockets each, driven like node-server (pump every 50 ms). */
export async function measureHub(rooms = 4, seconds = 30, cal = calibrate()): Promise<HubMeasure> {
  const m = new Map<string, string>();
  const store: Store = { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v) };
  const clock = { t: 9_000_000 };
  let rs = 1;
  const random = (n: number) => Uint8Array.from({ length: n }, () => ((rs = (rs * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
  const hub = new Hub(store, { now: () => clock.t, random });
  await hub.init();
  let sent = 0;
  const socks: { h: ReturnType<Hub['accept']> }[] = [];
  for (let i = 0; i < rooms; i++) {
    const msgs: { t: string; [k: string]: unknown }[] = [];
    const host = hub.accept({ send: (d) => (sent += d.length, void msgs.push(JSON.parse(d))), close: () => {} });
    await host.message(JSON.stringify({ t: 'hello', v: 2, name: `Host${i}`, profile: 'adult', char: 'hero' }));
    clock.t += 2000;
    await host.message(JSON.stringify({ t: 'createRoom', name: `Room${i}`, mode: 'family' }));
    const code = (msgs.find((x) => x.t === 'room') as unknown as { room: { code: string } }).room.code;
    const guest = hub.accept({ send: (d) => void (sent += d.length), close: () => {} });
    await guest.message(JSON.stringify({ t: 'hello', v: 2, name: `Guest${i}`, profile: 'adult', char: 'hero' }));
    clock.t += 2000;
    await guest.message(JSON.stringify({ t: 'joinRoom', code }));
    socks.push({ h: host }, { h: guest });
  }
  const pump: number[] = [];
  const auto: number[] = [];
  // warm-up
  for (let k = 0; k < 20; k++) {
    clock.t += 50;
    await hub.pump();
  }
  sent = 0;
  for (let k = 0; k < seconds * 20; k++) {
    if (k % 5 === 0) socks.forEach((s, i) => void s.h.message(JSON.stringify({ t: 'cmd', seq: k, c: { type: 'move', x: Math.sin(k * 0.05 + i), z: Math.cos(k * 0.05 + i) } })));
    clock.t += 50;
    const saving = k > 0 && k % 200 === 0; // SAVE_EVERY_MS 10 s at 50 ms pumps
    const t0 = performance.now();
    await hub.pump();
    (saving ? auto : pump).push(performance.now() - t0);
  }
  const res: HubMeasure = {
    name: `hub-${rooms}x2`,
    rooms,
    conns: socks.length,
    pumpMs: mean(pump),
    pumpP95: pct(pump, 0.95),
    pumpRatio: mean(pump) / cal,
    autosaveMs: mean(auto),
    bytesPerSec: Math.round(sent / seconds / socks.length),
  };
  for (const s of socks) s.h.close();
  return res;
}
