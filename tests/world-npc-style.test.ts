/**
 * WORLD N1 — villager style rules: stable variation per id, the right work tool per profession, and the idle fidget
 * schedule (pure, no three.js). Visual check: tests/e2e/world-npc-lab.spec.ts (shots before/after).
 */
import { describe, expect, it } from 'vitest';
import { FIDGETS, fidgetAt, npcHash, npcTool, villagerClip, villagerToolShown, villagerWork } from '../client/src/actors/npc-style.ts';

describe('N1 villager style', () => {
  it('hash is stable, in [0,1), and differs between ids and salts', () => {
    expect(npcHash('n3', 1)).toBe(npcHash('n3', 1));
    const vals = ['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'].map((id) => npcHash(id, 1));
    for (const v of vals) expect(v >= 0 && v < 1).toBe(true);
    expect(new Set(vals.map((v) => v.toFixed(3))).size).toBeGreaterThan(5);
    expect(npcHash('n3', 1)).not.toBe(npcHash('n3', 2));
  });
  it('each profession works with its own tool; tasks override; children carry none; no weapons beyond work tools', () => {
    const t = (profession: string, taskKind = 'gather', role = 'migrant') => npcTool({ profession, taskKind, role } as never);
    expect(t('lumberjack')).toBe('axe');
    expect(t('mason')).toBe('pick');
    expect(t('builder')).toBe('hammer');
    expect(t('farmer')).toBe('sickle');
    expect(t('fisher')).toBe('rod');
    expect(t('guard')).toBe('staff');
    expect(t('child')).toBeNull();
    expect(t('lumberjack', 'build')).toBe('hammer');
    expect(t('mason', 'farm')).toBe('sickle');
    const all = ['lumberjack', 'mason', 'forager', 'hunter', 'fisher', 'farmer', 'porter', 'builder', 'trader', 'guard', 'child', 'elder'].map((p) => t(p));
    for (const x of all) expect([null, 'axe', 'pick', 'hammer', 'sickle', 'rod', 'staff', 'knife']).toContain(x);
  });
  it('idle fidgets: deterministic, weight 0..1, plain-idle gaps, every fidget shows up over a few minutes, villagers differ', () => {
    expect(fidgetAt(12.5, 40)).toEqual(fidgetAt(12.5, 40));
    const seen = new Set<string>();
    let gaps = 0;
    for (let t = 0; t < 600; t += 0.5) {
      const f = fidgetAt(31.7, t);
      expect(f.w).toBeGreaterThanOrEqual(0);
      expect(f.w).toBeLessThanOrEqual(1);
      if (f.w === 0) gaps++;
      if (f.kind && f.w > 0.5) seen.add(f.kind);
    }
    expect(gaps).toBeGreaterThan(200); // most of the time they just stand
    for (const k of FIDGETS) expect(seen.has(k), k).toBe(true);
    const a = Array.from({ length: 40 }, (_, i) => fidgetAt(3.1, i * 2).kind).join();
    const b = Array.from({ length: 40 }, (_, i) => fidgetAt(57.9, i * 2).kind).join();
    expect(a).not.toBe(b);
  });
  it('N2 work motions: each job its own; fishers and guards stand (no chopping), tools only while working', () => {
    const n = (profession: string, anim = 'work', taskKind = 'gather', cargo: unknown = null) => ({ profession, anim, taskKind, cargo }) as never;
    expect(villagerWork(n('lumberjack'))).toBe('axe');
    expect(villagerWork(n('mason'))).toBe('pick');
    expect(villagerWork(n('farmer'))).toBe('sickle');
    expect(villagerWork(n('fisher'))).toBe('fish');
    expect(villagerWork(n('guard'))).toBe('guard');
    expect(villagerWork(n('hunter'))).toBe('skin');
    expect(villagerWork(n('fisher', 'work', 'build'))).toBe('hammer');
    expect(villagerWork(n('lumberjack', 'walk'))).toBeNull();
    expect(villagerClip(n('lumberjack'))).toBe('chop');
    expect(villagerClip(n('mason'))).toBe('mine');
    expect(villagerClip(n('builder'))).toBe('hammer');
    expect(villagerClip(n('farmer'))).toBe('harvest');
    expect(villagerClip(n('fisher'))).toBe('idle');
    expect(villagerClip(n('guard'))).toBe('idle');
    expect(villagerClip(n('porter', 'walk', 'haul', { resource: 'wood', amount: 2 }))).toBe('carry');
    expect(villagerClip(n('child', 'walk', 'idle'))).toBe('run');
    expect(villagerClip(n('trader', 'idle', 'trade'))).toBe('talk');
    expect(villagerClip(n('farmer', 'idle', 'idle'))).toBe('idle');
    expect(villagerToolShown(n('fisher'))).toBe(true);
    expect(villagerToolShown(n('fisher', 'idle', 'idle'))).toBe(false);
  });
});
