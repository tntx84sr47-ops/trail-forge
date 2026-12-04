/**
 * ITEMS E09: village workers on production sites. The crew is the village's volunteering adults (sawmill: lumberjack,
 * builder, porter), never a child or an elder, never someone a player hired, knocked out or hostile; one person at one
 * site (no double shift); a lumberjack saws ×1.25; wages are tallied per worker (coins go to the village treasury);
 * with nobody to work the job waits (idle) and nothing is lost; an offline owner's job keeps going and is claimed later;
 * a long gap is caught up at most MAX_CATCHUP per tick.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants } from '../shared/invariants.ts';
import { canWork, crews, ensureProd, jobView, MAX_CATCHUP, SITE_KINDS, tickJobs } from '../shared/production.ts';
import type { GameState, NpcState } from '../shared/types.ts';

function room(): RoomSim {
  const r = new RoomSim({ seed: 4 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 1000;
  addItem(s.inventory, 'wood' as never, 1000);
  return r;
}
const site = (s: GameState) => `sawmill:${s.villages[0]!.id}`;
const vnpcs = (s: GameState) => s.npcs.filter((n) => n.villageId === s.villages[0]!.id);
let n = 0;
const start = (r: RoomSim, units: number) => r.command('dad', { type: 'jobStart', site: site(r.game.state), units, txId: `e9${n++}` } as never);
const work = (s: GameState, sec: number, step = 10) => {
  for (let t = 0; t < sec; t += step) {
    s.simTime += Math.min(step, sec - t);
    tickJobs(s, { events: [] });
  }
};
const done = (s: GameState) => ensureProd(s).jobs[0]?.done;

describe('E09 village workers', () => {
  it('never a child or an elder, by role or profession; never a hired, knocked-out or hostile person', () => {
    const r = room();
    const s = r.game.state;
    const base = vnpcs(s).find((x) => x.profession === 'builder')!;
    const mk = (patch: Partial<NpcState>) => ({ ...base, ...patch }) as NpcState;
    expect(canWork(base)).toBe(true);
    expect(canWork(mk({ role: 'child' }))).toBe(false);
    expect(canWork(mk({ profession: 'child' as never }))).toBe(false);
    expect(canWork(mk({ role: 'elder' }))).toBe(false);
    expect(canWork(mk({ hiredT: 100 }))).toBe(false);
    expect(canWork(mk({ knockedOutT: 5 }))).toBe(false);
    expect(canWork(mk({ hostile: true }))).toBe(false);
    // a village whose sawmill hands are all children: the crew stays empty, the job waits, nothing is lost
    for (const x of vnpcs(s)) if (SITE_KINDS.sawmill!.crew.includes(x.profession)) x.role = 'child';
    expect(crews(s, [site(s)]).get(site(s))).toEqual([]);
    start(r, 10);
    work(s, 100);
    expect(ensureProd(s).jobs[0]!.state).toBe('idle');
    expect(done(s)).toBe(0);
    expect(ensureProd(s).jobs[0]!.res.wood).toBe(10);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('a lumberjack saws ×1.25; the crew is stable (by id) and at most `slots` people', () => {
    const r = room();
    const s = r.game.state;
    const crew = crews(s, [site(s)]).get(site(s))!;
    expect(crew.length).toBe(SITE_KINDS.sawmill!.slots);
    expect(crew.map((c) => c.id)).toEqual([...crew.map((c) => c.id)].sort());
    const lj = crew.find((c) => c.profession === 'lumberjack');
    expect(lj?.speed).toBe(1.25);
    start(r, 100); // first job → first crew member (sorted): the lumberjack n0
    work(s, 80);
    expect(done(s)).toBe(Math.floor((80 * 1.25) / 2)); // 50 units in 80 s instead of 40
  });

  it('a hired or knocked-out worker leaves the crew; the next volunteer steps in; with nobody the job waits', () => {
    const r = room();
    const s = r.game.state;
    const hands = vnpcs(s).filter((x) => SITE_KINDS.sawmill!.crew.includes(x.profession));
    start(r, 50);
    hands[0]!.hiredT = 1000; // a player hired the lumberjack
    const c1 = crews(s, [site(s)]).get(site(s))!.map((c) => c.id);
    expect(c1).not.toContain(hands[0]!.id);
    expect(c1.length).toBe(Math.min(2, hands.length - 1));
    for (const h of hands) h.knockedOutT = 30;
    work(s, 20);
    expect(ensureProd(s).jobs[0]!.state).toBe('idle');
    expect(done(s)).toBe(0);
    for (const h of hands) h.knockedOutT = 0;
    work(s, 20);
    expect(done(s)).toBe(10);
  });

  it('no double shift: one person is in at most one site crew', () => {
    SITE_KINDS.testmill = { ...SITE_KINDS.sawmill!, crew: ['lumberjack', 'builder', 'porter', 'mason'] };
    try {
      const r = room();
      const s = r.game.state;
      const v = s.villages[0]!.id;
      const all = crews(s, [`sawmill:${v}`, `testmill:${v}`]);
      const ids = [...all.values()].flat().map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(all.get(`sawmill:${v}`)!.length + all.get(`testmill:${v}`)!.length).toBeGreaterThan(2);
    } finally {
      delete SITE_KINDS.testmill;
    }
  });

  it('wages: tallied per worker, equal to what the village treasury received', () => {
    const r = room();
    const s = r.game.state;
    const v = s.villages[0]!;
    const t0 = v.stock.coins;
    start(r, 30);
    start(r, 30);
    work(s, 100);
    expect(ensureProd(s).jobs.length).toBe(0);
    const earn = ensureProd(s).earn ?? {};
    const sum = Object.values(earn).reduce((a, x) => a + x, 0);
    expect(sum).toBe(v.stock.coins - t0);
    expect(sum).toBe(2 * Math.ceil(30 * SITE_KINDS.sawmill!.wage));
    expect(Object.keys(earn).length).toBe(2);
    expect(jobView(s, 'dad', site(s)).crew.length).toBe(2);
  });

  it('an offline owner is not punished: the job runs on, the box waits, claim after coming back', async () => {
    const r = room();
    const s = r.game.state;
    r.join('mom', { profile: 'adult', char: 'hero' }); // somebody stays: an empty room is paused
    start(r, 20);
    r.leave('dad');
    for (let i = 0; i < 60 * 20; i++) {
      r.advance(0.05);
      if (i % 300 === 0) await new Promise((ok) => setTimeout(ok, 0));
    }
    expect(ensureProd(s).jobs.length).toBe(0);
    expect(ensureProd(s).box.dad?.[site(s)]).toEqual({ plank: 40 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    const v = s.villages[0]!;
    r.place('dad', v.center.x, v.center.z);
    const me = () => (s.activeId === 'dad' ? s : (s.slices.dad as unknown as GameState));
    const before = itemQty(me().inventory, 'plank' as never);
    r.command('dad', { type: 'jobClaim', site: site(s), txId: 'back' } as never);
    expect(itemQty(me().inventory, 'plank' as never)).toBe(before + 40);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('a long gap is caught up at most MAX_CATCHUP per tick (paused or restarted world)', () => {
    const spec = SITE_KINDS.sawmill!;
    const skill = spec.skill;
    spec.skill = { lumberjack: 0.1, builder: 0.1, porter: 0.1 }; // slow hands so one hour cannot finish the job
    try {
      const r = room();
      const s = r.game.state;
      start(r, 500);
      work(s, 1); // first tick sets the clock
      const d0 = done(s)!;
      s.simTime += 5 * MAX_CATCHUP;
      tickJobs(s, { events: [] });
      expect(done(s)! - d0).toBe(Math.floor((MAX_CATCHUP * 0.1 + 0.1) / 2));
      tickJobs(s, { events: [] }); // the clock was moved: nothing more without new time
      expect(done(s)! - d0).toBe(Math.floor((MAX_CATCHUP * 0.1 + 0.1) / 2));
    } finally {
      spec.skill = skill;
    }
  });
});
