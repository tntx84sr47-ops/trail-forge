import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, PlacedBuild } from '../shared/types.ts';
import {
  can,
  accessOf,
  applyBuildingDamage,
  nearLandmark,
  logChange,
  CHANGE_LOG_MAX,
  LANDMARK_CLEAR_R,
  LANDMARK_HP_MUL,
  LANDMARK_HEAL_SEC,
  markVillageLandmarks,
  tickLandmarks,
  type Act,
  type Access,
} from '../shared/rights.ts';

const lm = (g: Game) => g.state.villages.flatMap((v) => v.buildings).filter((b) => b.landmark);

describe('W1 landmarks', () => {
  it('village hall/hearth/shrine are landmarks with ×100 HP; others are not', () => {
    const g = createGame({ seed: 4 });
    for (const v of g.state.villages)
      for (const b of v.buildings) {
        const should = ['hall', 'hearth', 'shrine'].includes(b.type);
        expect(!!b.landmark, `${v.id}/${b.type}`).toBe(should);
        if (should) expect(b.maxHp).toBeGreaterThanOrEqual(100 * LANDMARK_HP_MUL);
      }
    markVillageLandmarks(g.state.villages); // idempotent
    for (const b of lm(g)) expect(b.maxHp).toBeLessThan(100 * LANDMARK_HP_MUL * 2);
  });

  it('Family: a landmark takes no damage; Hardcore: almost none; it heals in 5 minutes', () => {
    const b = { hp: 10000, maxHp: 10000, landmark: true };
    expect(applyBuildingDamage(b, 500, true)).toBe(0);
    expect(b.hp).toBe(10000);
    applyBuildingDamage(b, 500, false);
    expect(b.hp).toBe(9500);
    const normal = { hp: 100, maxHp: 100 };
    applyBuildingDamage(normal, 35, true);
    expect(normal.hp).toBe(65);
    const g = createGame({ seed: 4 });
    const l = lm(g)[0];
    if (!l) throw new Error('no landmark seeded');
    l.hp = l.maxHp / 2;
    tickLandmarks(g.state, LANDMARK_HEAL_SEC / 2);
    expect(l.hp).toBeCloseTo(l.maxHp, 0);
  });

  it('nobody can place a piece within 15 m of a landmark; outside it is fine', () => {
    const g = createGame({ seed: 4 });
    const l = lm(g)[0]!;
    expect(nearLandmark(g.state, l.x + LANDMARK_CLEAR_R - 1, l.z)).toBe(true);
    expect(nearLandmark(g.state, l.x + LANDMARK_CLEAR_R + 1, l.z)).toBe(false);
    expect(g.canPlace('foundation', l.x + 2, 0, l.z, 0)).toMatchObject({ ok: false, reason: 'landmark' });
  });

  it('a landmark piece built by a player does not decay and cannot be demolished', () => {
    const g = createGame({ seed: 5 });
    const p = g.state.player.position;
    const b: PlacedBuild = { uid: 'lmk', id: 'foundation', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0, hp: 50, owner: g.state.activeId, landmark: true };
    g.state.builds.push(b);
    g.tick(30);
    expect(g.state.builds.find((x) => x.uid === 'lmk')!.hp).toBe(50);
    g.command({ type: 'buildDemolish', uid: 'lmk' });
    expect(g.state.builds.some((x) => x.uid === 'lmk')).toBe(true);
  });

  it('raids in a Family world never damage a landmark', () => {
    const g = createGame({ seed: 6 });
    g.state.familyMode = true;
    const hp = lm(g).map((b) => b.hp);
    for (let i = 0; i < 400; i++) g.tick(1);
    lm(g).forEach((b, i) => expect(b.hp).toBeGreaterThanOrEqual(Math.min(hp[i]!, b.maxHp)));
  });
});

const meta = (g: Game, id: string, profile: 'adult' | 'child') => {
  g.addPlayer(id, { profile, char: profile === 'adult' ? 'hero' : 'jacqueline' } as never);
};

describe('W1 rights matrix', () => {
  const g = createGame({ seed: 8 });
  meta(g, 'mom', 'adult');
  meta(g, 'kid', 'child');
  const host = Object.values(g.state.players).find((m) => m.host)!.id;
  const acts: Act[] = ['use', 'store_put', 'store_take', 'repair', 'demolish', 'lock', 'setAccess'];
  const who = (access: Access) => {
    const t = { owner: 'mom', access };
    return Object.fromEntries(['mom', host, 'kid', 'stranger'].map((p) => [p, acts.filter((a) => can(g.state, p, a, t))]));
  };

  it('personal: only the owner; family: adults use the store, kids put in only; public: guests may use', () => {
    const p = who('personal');
    expect(p.mom).toHaveLength(7);
    expect(p[host]).toEqual([]);
    expect(p.kid).toEqual([]);
    const f = who('family');
    expect(f[host]).toContain('demolish');
    expect(f.kid).toEqual(['use', 'store_put', 'repair']);
    expect(f.stranger).toEqual([]);
    const pub = who('public');
    expect(pub.stranger).toEqual(['use', 'store_put']);
    expect(pub.kid).not.toContain('store_take');
    expect(pub.kid).not.toContain('demolish');
  });

  it('legacy pieces keep the old rule: locked → owner only, otherwise open', () => {
    expect(accessOf({ owner: 'mom', locked: true })).toBe('personal');
    expect(accessOf({ owner: 'mom' })).toBe('public');
    expect(can(g.state, 'kid', 'use', { owner: 'mom', locked: true })).toBe(false);
    expect(can(g.state, 'kid', 'use', {})).toBe(true);
  });

  it('commands obey it: a child cannot demolish dad\'s family piece, the owner can set access, both are logged', () => {
    const p = g.state.player.position;
    const b: PlacedBuild = { uid: 'x1', id: 'foundation', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0, hp: 100, owner: host, access: 'family' };
    g.state.builds.push(b);
    const kp = g.state.slices.kid!.player.position;
    kp.x = p.x + 1;
    kp.z = p.z;
    expect(g.command({ type: 'buildAccess', uid: 'x1', access: 'public' }, host)).toBeDefined();
    expect(g.state.builds.find((x) => x.uid === 'x1')!.access).toBe('public');
    expect(g.state.changeLog?.some((e) => e.act === 'access')).toBe(true);
    g.command({ type: 'buildAccess', uid: 'x1', access: 'family' }, host);
    g.command({ type: 'buildDemolish', uid: 'x1' }, 'kid');
    expect(g.state.builds.some((x) => x.uid === 'x1')).toBe(true);
    g.command({ type: 'buildDemolish', uid: 'x1' }, host);
    expect(g.state.builds.some((x) => x.uid === 'x1')).toBe(false);
  });

  it('change log is capped', () => {
    for (let i = 0; i < CHANGE_LOG_MAX + 30; i++) logChange(g.state, host, 'demolish', 'wall');
    expect(g.state.changeLog).toHaveLength(CHANGE_LOG_MAX);
  });
});
