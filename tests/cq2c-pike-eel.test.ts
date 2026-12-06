// CQ2-c: the pike and the eel no longer play the same (docs/combat/CQ2B-GROUNDED.md §4). Real game, 20 Hz.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import type { GameEvent } from '../shared/types.ts';
import { ensureCombat, spawnMob, MOB_DEFS, type MobState } from '../shared/combat/mobs.ts';
import { AMBUSH_CREEP, AMBUSH_NEAR, PIKE_LUNGE } from '../shared/combat/tactics.ts';

function meet(id: string, hardcore: boolean, dist = 8) {
  const g = createGame({ seed: 5 });
  const st = g.state;
  st.familyMode = !hardcore;
  st.parental.hardcoreUnlocked = hardcore;
  st.timeOfDay = 0.5;
  st.resources = [];
  const p = st.player.position;
  const jac = st.companions?.jacqueline as { controller?: string; mode?: string; x: number; z: number } | undefined;
  if (jac) Object.assign(jac, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
  if (st.pet) (st.pet as { task?: string }).task = 'idle';
  const c = ensureCombat(st);
  c.mobs = [];
  c.bosses = [];
  const env = { events: [] as GameEvent[], heightAt: g.heightAt };
  const m = spawnMob(st, id, p.x + dist, p.z, env)!;
  const log: { t: number; d: number; mode: string; ev: string[] }[] = [];
  const hp0 = st.vitals.hp;
  for (let t = 0; t < 20; t += 0.05) {
    g.tick(0.05);
    const ev = g.drainEvents().filter((e) => e.type === 'mob' && e.mob === id).map((e) => (e as { name: string; shape?: string }).name + ((e as { shape?: string }).shape ? ':' + (e as { shape?: string }).shape : ''));
    const cur = c.mobs.find((q) => q.uid === m.uid) as MobState | undefined;
    if (!cur) break;
    log.push({ t, d: Math.hypot(cur.x - p.x, cur.z - p.z), mode: cur.mode, ev });
  }
  return { log, hpLost: hp0 - st.vitals.hp };
}

describe('CQ2-c pike: ambush from the weeds', () => {
  for (const hc of [false, true]) {
    it(`${hc ? 'Hardcore' : 'Family'}: creeps slowly from afar, lunges once, then swims off to deep water`, () => {
      const { log, hpLost } = meet('touched_pike', hc);
      const noticed = log.findIndex((r) => r.mode !== 'idle');
      expect(noticed).toBeGreaterThanOrEqual(0);
      // while farther than AMBUSH_NEAR it only creeps (never faster than the creep speed)
      const tele = log.findIndex((r) => r.ev.includes('telegraph:strip'));
      expect(tele).toBeGreaterThan(0);
      const far = log.slice(noticed, tele).filter((r, i, a) => i > 0 && a[i - 1]!.d > AMBUSH_NEAR + 0.2 && r.mode !== 'telegraph' && r.mode !== 'attack');
      expect(far.length).toBeGreaterThan(10); // it did lie in wait / creep before closing in
      const creep = MOB_DEFS.touched_pike!.walk * AMBUSH_CREEP * 0.05 + 1e-6;
      for (let i = 1; i < far.length; i++) if (far[i]!.t - far[i - 1]!.t < 0.06) expect(far[i - 1]!.d - far[i]!.d).toBeLessThanOrEqual(creep);
      // the lunge carries it forward
      const atk = log.findIndex((r, i) => i > tele && r.mode === 'attack');
      const before = log[atk - 1]!.d;
      const after = Math.min(...log.slice(atk, atk + 8).map((r) => r.d));
      expect(before - after).toBeGreaterThan(PIKE_LUNGE * 0.4);
      expect(after).toBeGreaterThan(0.4); // it snaps short of you, never through you
      // then off to deep water: farther away a second later, no second wind-up while fleeing, 'deep' at the end
      const deep = log.findIndex((r) => r.ev.includes('deep'));
      expect(deep).toBeGreaterThan(atk);
      expect(log[deep]!.d).toBeGreaterThan(after + 3);
      expect(log.slice(atk, deep).some((r) => r.ev.includes('telegraph:strip'))).toBe(false);
      if (!hc) expect(hpLost).toBe(0);
    });
  }
});

describe('CQ2-c eel: a short shock zone, never a lunge', () => {
  for (const hc of [false, true]) {
    it(`${hc ? 'Hardcore' : 'Family'}: slides beside you, then a circle shock; it never dashes`, () => {
      const { log, hpLost } = meet('touched_eel', hc);
      const shocks = log.filter((r) => r.ev.some((e) => e.startsWith('telegraph')));
      expect(shocks.length).toBeGreaterThan(0);
      for (const s of shocks) expect(s.ev).toContain('telegraph:circle');
      // never a dash: the eel never moves faster than its run speed in one tick
      const step = MOB_DEFS.touched_eel!.run * 0.05 + 1e-6;
      for (let i = 1; i < log.length; i++) expect(Math.abs(log[i]!.d - log[i - 1]!.d)).toBeLessThanOrEqual(step);
      // the shock zone covers the eel itself: radius ≥ range (it is in its own zone)
      const a = MOB_DEFS.touched_eel!.attack;
      expect(a.radius).toBeGreaterThanOrEqual(a.range);
      if (!hc) expect(hpLost).toBe(0);
    });
  }
  it('pike and eel differ in role and attack shape', () => {
    expect(MOB_DEFS.touched_pike!.role).toBe('ambush');
    expect(MOB_DEFS.touched_eel!.role).toBe('skirt');
    expect(MOB_DEFS.touched_pike!.attack.shape).toBe('strip');
    expect(MOB_DEFS.touched_eel!.attack.shape).toBe('circle');
  });
});
