import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { fellTree } from '../shared/world/logs.ts';
import { FALL_WARN_CROWN, fallZones, inFallZone } from '../shared/world/fall-warn.ts';

/** W33 (S-7a91b78): the kids' "a tree falls here" strip predicts exactly where W-C1 lays the log. */
const setup = (worldV: 1 | 2) => {
  const g = createGame({ seed: 7, worldV } as any);
  const st: any = g.state;
  const tree = st.resources.find((r: any) => r.kind === 'tree' && Math.hypot(r.x - st.player.position.x, r.z - st.player.position.z) < 30)!;
  return { g, st, tree };
};

describe('W33 fall warning', () => {
  for (const worldV of [1, 2] as const) {
    it(`v${worldV}: a whole tree or a far cutter shows nothing; a third left + a cutter at it shows the zone away from them`, () => {
      const { st, tree } = setup(worldV);
      const p = st.player.position;
      Object.assign(p, { x: tree.x - 2, z: tree.z - 1 });
      tree.hp = tree.maxHp;
      expect(fallZones(st, p)).toEqual([]);
      tree.hp = Math.max(1e-3, tree.maxHp * 0.3);
      const zs = fallZones(st, p).filter((z) => z.id === tree.id);
      expect(zs.length).toBe(1);
      const z = zs[0]!;
      expect(z.kind).toBe('soon');
      expect(inFallZone(z, p.x, p.z)).toBe(false); // the cutter stands behind the stump, outside the strip
      // the prediction matches the real fall: fell it from the same spot and compare the lying log
      const logs: any[] = [];
      const l = fellTree(logs, 'lgX', tree, p.x, p.z);
      expect(Math.abs(Math.atan2(Math.sin(l.yaw - z.yaw), Math.cos(l.yaw - z.yaw)))).toBeLessThan(1e-9);
      expect(z.len).toBeCloseTo(l.len * FALL_WARN_CROWN, 9);
      const top = { x: tree.x + Math.sin(l.yaw) * l.len, z: tree.z + Math.cos(l.yaw) * l.len };
      expect(inFallZone(z, top.x, top.z)).toBe(true); // where the top lands is inside the strip
      // the cutter walks away (> 4 m): nobody is chopping, no zone
      Object.assign(p, { x: tree.x - 9, z: tree.z });
      expect(fallZones(st, p).some((q) => q.id === tree.id)).toBe(false);
    });
  }
  it('a falling log shows a falling zone until it lands; far zones are not reported', () => {
    const { st, tree } = setup(2);
    st.logs = [];
    const l = fellTree(st.logs, 'lgY', tree, tree.x - 2, tree.z);
    const near = { x: tree.x + 5, z: tree.z };
    expect(fallZones(st, near).find((z) => z.id === 'lgY')?.kind).toBe('falling');
    expect(fallZones(st, { x: tree.x + 80, z: tree.z }).some((z) => z.id === 'lgY')).toBe(false);
    l.phase = 'ground';
    expect(fallZones(st, near).some((z) => z.id === 'lgY')).toBe(false);
  });
  it('a guest slice chopping counts as the cutter (the toddler sees Dad\'s tree)', () => {
    const { g, st, tree } = setup(2);
    st.familyMode = true;
    expect((g as any).addPlayer('g1', { profile: 'adult', char: 'jacqueline' })).toBe(true);
    Object.assign(st.player.position, { x: tree.x + 12, z: tree.z }); // the viewer stands off
    Object.assign(st.slices.g1.player.position, { x: tree.x, z: tree.z - 2 });
    tree.hp = tree.maxHp * 0.2;
    const z = fallZones(st, st.player.position).find((q) => q.id === tree.id)!;
    expect(z).toBeTruthy();
    expect(Math.cos(z.yaw)).toBeGreaterThan(0.99); // away from the guest: +z
  });
});
