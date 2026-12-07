/* COMBAT K2 — touch lead on a moving target (shared/combat/aim-lead.ts) and "run after the target and shoot" gates. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { GameState } from '../shared/types.ts';
import { ensureCombat } from '../shared/combat/mobs.ts';
import { LEAD_MAX, applyLead, targetMotion, trackMotion } from '../shared/combat/aim-lead.ts';

const yawOf = (v: { vx: number; vz: number }) => Math.atan2(v.vx, v.vz);

function walker(st: GameState, x: number, z: number) {
  const c = ensureCombat(st);
  c.mobs = [];
  c.mobs.push({ uid: 'w', id: 'touched_boar', x, y: 0, z, yaw: 0, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, home: { x, z }, target: null } as never);
  return c.mobs[0]!;
}

describe('K2 aim lead (math)', () => {
  it('a creature walking sideways: the shot turns toward its way, never more than 1.5°; a standing one: no lead', () => {
    const g = createGame({ seed: 5 });
    const st = g.state;
    st.animals = [];
    const m = walker(st, 0, 12);
    st.aimTargetId = 'mob:w';
    // walks +x at 2 m/s for half a second (20 Hz ticks)
    for (let i = 0; i < 10; i++) {
      m.x += 0.1;
      st.tickNo = (st.tickNo ?? 0) + 1;
      trackMotion(st, 0.05);
    }
    const t = targetMotion(st, 'mob:w')!;
    expect(t.vx).toBeGreaterThan(1.8);
    const sf = { x: 0, z: 0, vx: (m.x / 12) * 20, vz: 20 }; // 20 m/s straight at it
    const before = yawOf(sf);
    const a = applyLead(st, sf);
    expect(a).toBeGreaterThan(0); // toward +x
    expect(a).toBeLessThanOrEqual(LEAD_MAX + 1e-12);
    expect(yawOf(sf) - before).toBeCloseTo(a, 9);
    expect(Math.hypot(sf.vx, sf.vz)).toBeCloseTo(Math.hypot((m.x / 12) * 20, 20), 9); // speed kept
    // it stops: the eased velocity fades and the lead goes to 0
    for (let i = 0; i < 12; i++) {
      st.tickNo = (st.tickNo ?? 0) + 1;
      trackMotion(st, 0.05);
    }
    const sf2 = { x: 0, z: 0, vx: 0, vz: 20 };
    expect(applyLead(st, sf2)).toBe(0);
    expect(sf2).toEqual({ x: 0, z: 0, vx: 0, vz: 20 });
  });

  it('a teleport (respawn, a placed creature) is not motion; no target / an unknown id: no lead', () => {
    const g = createGame({ seed: 5 });
    const st = g.state;
    const m = walker(st, 0, 12);
    st.tickNo = 1;
    trackMotion(st, 0.05);
    m.x += 30; // 600 m/s
    st.tickNo = 2;
    trackMotion(st, 0.05);
    expect(targetMotion(st, 'mob:w')!.vx).toBe(0);
    st.aimTargetId = null;
    expect(applyLead(st, { x: 0, z: 0, vx: 0, vz: 20 })).toBe(0);
    st.aimTargetId = 'mob:nobody';
    expect(applyLead(st, { x: 0, z: 0, vx: 0, vz: 20 })).toBe(0);
  });
});

describe('K2 in the game', () => {
  /** A sling throw at a creature walking sideways 12 m ahead, Fire released with or without the touch mark. */
  function throwAt(lead: boolean, walk: boolean) {
    const g = createGame({ seed: 13 });
    g.command({ type: 'setFamily', on: false });
    const st = g.state;
    st.animals = [];
    st.hotbar[st.hotbarIndex] = 'sling' as never;
    if (!st.inventory.some((r) => r.id === 'stone')) st.inventory.push({ id: 'stone' as never, qty: 10 });
    const p = st.player.position;
    const fx = Math.sin(st.player.yaw);
    const fz = Math.cos(st.player.yaw);
    const m = walker(st, p.x + fx * 12, p.z + fz * 12);
    m.y = g.heightAt(m.x, m.z);
    g.command({ type: 'aim', on: true });
    for (let i = 0; i < 20; i++) {
      if (walk) {
        m.x += Math.cos(st.player.yaw) * 0.1; // 2 m/s to the hero's right
        m.z -= Math.sin(st.player.yaw) * 0.1;
      }
      m.mode = 'idle';
      g.tick(0.05);
    }
    st.aimTargetId = 'mob:w';
    const ids = new Set(st.projectiles.map((q) => q.id));
    g.command({ type: 'fire', ...(lead ? { lead: 1 } : {}) } as never);
    const pr = st.projectiles.find((q) => !ids.has(q.id))!;
    expect(pr).toBeTruthy();
    return yawOf(pr);
  }

  it('the touch mark turns a stone toward a walking creature by up to 1.5°; no mark (PC mouse) or a standing creature: unchanged', () => {
    const plain = throwAt(false, true);
    const led = throwAt(true, true);
    let d = led - plain;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    expect(Math.abs(d)).toBeGreaterThan(0.002);
    expect(Math.abs(d)).toBeLessThanOrEqual(LEAD_MAX + 1e-9);
    // a standing creature: the mark changes nothing
    expect(throwAt(true, false)).toBe(throwAt(false, false));
  });

  it('room server: shots with the lead mark replay bit-identically (motion memory starts empty in both) and differ from unmarked ones', async () => {
    const { RoomSim } = await import('../server/world/room-sim.ts');
    const scenario = (lead: boolean) => {
      const r = new RoomSim({ seed: 21, record: true });
      r.join('ann', { profile: 'adult', char: 'hero' });
      const st = r.game.state;
      const p = { ...st.player.position };
      const z0 = p.z + 12;
      /** where the creature stands at each tick (put by hand: replayed through the tamper hook, as in VQ2) */
      const walk = new Map<number, number>();
      const place = (s: GameState, x: number) => {
        const c = ensureCombat(s);
        let m = c.mobs.find((q) => q.uid === 'w');
        if (!m) m = walker(s, x, z0);
        m.x = x;
        m.z = z0;
        m.mode = 'idle';
      };
      for (let i = 0; i < 40; i++) {
        // commands first, then the hand placement, then the steps: the replay runs them in that order
        r.command('ann', { type: 'aim', on: true });
        if (i % 10 === 9) r.command('ann', { type: 'fire', ...(lead ? { lead: 1 } : {}) } as never);
        const x = p.x + 2 + i * 0.1;
        walk.set(st.tickNo, x);
        st.hotbar[st.hotbarIndex] = 'sling' as never;
        place(st, x);
        r.advance(0.05);
      }
      const done = new Set<number>();
      const rep = RoomSim.replay(r.log!, (sim) => {
        const t = sim.game.state.tickNo;
        if (done.has(t) || !walk.has(t)) return;
        done.add(t);
        sim.game.state.hotbar[sim.game.state.hotbarIndex] = 'sling' as never;
        place(sim.game.state, walk.get(t)!);
      });
      const hash = r.game.stateHash();
      r.dispose();
      return { rep, hash };
    };
    const led = scenario(true);
    const plain = scenario(false);
    expect(led.rep.ok).toBe(true);
    expect(plain.rep.ok).toBe(true);
    expect(led.rep.checked).toBeGreaterThanOrEqual(2); // a stored hash every 20 ticks
    expect(led.rep.hash).toBe(led.hash);
    expect(led.hash).not.toBe(plain.hash); // the lead really turned the shots
  });
});
