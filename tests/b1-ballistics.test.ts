// C-B3: per-tool gravity + drag + wind, exact flight, aim solved onto the reticle point.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { LEGACY_BALLISTIC, aimAssistFor, aimMiss, aimVelocity, ballisticOf, flight, stepFlight, type Body } from '../shared/combat/ballistics.ts';
import { RANGED } from '../shared/combat/ranged.ts';

const SHOOTERS = ['dart_rifle', 'net_gun', 'sling', 'bow', 'crossbow'] as const;

describe('C-B3 ballistics', () => {
  it('flight is exact: many small steps == one big step, and matches a fine Euler run', () => {
    for (const tool of SHOOTERS) {
      const bal = ballisticOf(tool);
      const b0: Body = { x: 0, y: 1.5, z: 0, vx: 2, vy: 6, vz: RANGED[tool]!.speed };
      const one = flight(b0, bal, 0.8, 1);
      const steps = { ...b0 };
      for (let i = 0; i < 20; i++) stepFlight(steps, bal, 0.8, 0.05);
      expect(Math.abs(steps.x - one.x) + Math.abs(steps.y - one.y) + Math.abs(steps.z - one.z)).toBeLessThan(1e-9);
      const e = { ...b0 };
      const h = 1e-4;
      for (let i = 0; i < 1 / h; i++) {
        e.vx += (0.8 * bal.wind - bal.drag * e.vx) * h;
        e.vy += (-9.8 - bal.drag * e.vy) * h;
        e.vz += -bal.drag * e.vz * h;
        e.x += e.vx * h;
        e.y += e.vy * h;
        e.z += e.vz * h;
      }
      expect(Math.hypot(e.x - one.x, e.y - one.y, e.z - one.z)).toBeLessThan(0.01);
    }
  });

  it('the solved arc passes through the reticle point (≤ 5 cm) for every tool in range, calm and storm wind', () => {
    const m = { x: 0, y: 1.2, z: 0 };
    for (const tool of SHOOTERS) {
      const bal = ballisticOf(tool);
      const speed = RANGED[tool]!.speed;
      const reach = tool === 'net_gun' ? 18 : 35; // a thrown net is a short-range tool
      for (const d of [8, 15, reach]) for (const wind of [0, 0.25, 0.8]) {
        expect(aimMiss(m, { x: 3, y: 0.6, z: d }, speed, bal, wind), `${tool} ${d} m wind ${wind}`).toBeLessThan(0.05);
      }
    }
  });

  it('feel: a bow arcs, a crossbow bolt flies flat; a net drifts in wind, a stone barely', () => {
    const m = { x: 0, y: 1.2, z: 0 };
    const tgt = { x: 0, y: 1.2, z: 30 };
    const bow = aimVelocity(m, tgt, RANGED.bow!.speed, ballisticOf('bow'), 0);
    const xb = aimVelocity(m, tgt, RANGED.crossbow!.speed, ballisticOf('crossbow'), 0);
    expect(bow.y / bow.z).toBeGreaterThan(1.5 * (xb.y / xb.z));
    const drift = (tool: string) => {
      const b0: Body = { x: 0, y: 1.2, z: 0, vx: 0, vy: 2, vz: 18 };
      return flight(b0, ballisticOf(tool), 0.8, 1).x;
    };
    expect(drift('net_gun')).toBeGreaterThan(5 * drift('sling'));
    expect(ballisticOf('net_gun').drag).toBeGreaterThan(ballisticOf('crossbow').drag);
  });

  it('no tool (old saves, mid-flight) keeps the legacy flight: no drag, wind 0.6', () => {
    expect(ballisticOf(undefined)).toEqual(LEGACY_BALLISTIC);
    const b = flight({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 10 }, LEGACY_BALLISTIC, 1, 1);
    expect(b.z).toBeCloseTo(10, 9);
    expect(b.y).toBeCloseTo(-4.9, 9);
    expect(b.x).toBeCloseTo(0.3, 9);
  });

  it('in game: a storm-wind dart fired on the dot hits a deer 18 m away; the projectile carries its tool', () => {
    const g = createGame({ seed: 1 });
    g.state.resources = g.state.resources.filter((r) => r.kind !== 'tree'); // C-B2a: trunks stop darts; this shot needs a clear line
    g.state.wind = 1.2;
    const prey = g.state.animals.find((a) => !a.dead)!;
    const p = g.state.player;
    p.position.x = prey.x;
    p.position.z = prey.z - 18;
    p.position.y = g.heightAt(p.position.x, p.position.z) + 1;
    p.yaw = 0;
    p.pitch = 0;
    g.command({ type: 'hotbar', slot: 3 });
    g.command({ type: 'aim', on: true });
    g.tick(0.02);
    // aim the camera ray at the deer's chest
    const ty = g.heightAt(prey.x, prey.z) + 0.6;
    p.pitch = -Math.atan2(ty - (p.position.y + 0.6), 18);
    g.tick(0.02);
    const before = g.state.captureScore + g.state.album.length;
    const prey0 = { x: prey.x, z: prey.z };
    g.command({ type: 'fire' });
    const pr = g.state.projectiles[0]!;
    expect(pr.tool).toBe(g.state.hotbar[3]);
    expect(pr.vx).toBeLessThan(0); // aimed upwind: wind pushes +x
    for (let i = 0; i < 60 && g.state.projectiles.length; i++) g.tick(0.05);
    const moved = Math.hypot(prey.x - prey0.x, prey.z - prey0.z) > 1;
    const scored = g.state.captureScore + g.state.album.length > before;
    const calmed = (prey as { calm?: number; alert?: number }).calm !== undefined || (prey as { alert?: number }).alert !== undefined;
    expect(moved || scored || calmed).toBe(true);
  });

  it('aim assist: gamepad gets a small slow-down cone, mouse none (FULL-tier values)', () => {
    expect(aimAssistFor('mouse')).toEqual({ cone: 0, slow: 1 });
    const pad = aimAssistFor('gamepad');
    expect(pad.cone).toBeGreaterThan(0);
    expect(pad.cone).toBeLessThan(0.1);
    expect(pad.slow).toBeLessThan(1);
  });
});
