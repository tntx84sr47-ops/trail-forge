/**
 * NPCs use the MakeHuman game_engine skeleton the hero already drives (SPEC_MH),
 * plus the CMU bone map and the phone LOD distances. No three.js.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NPC_CROWD_M, NPC_MID_M, NPC_NEAR_M, npcHumanOn, npcProfile } from '../client/src/actors/npc-human-plan.ts';

describe('npc human skeleton and lod', () => {
  it('the hero SPEC_MH bones are the ones the mocap map targets', () => {
    const live = readFileSync('client/src/actors/hero-glb-live.ts', 'utf8');
    const fk = readFileSync('scripts/npc/amc_fk.py', 'utf8');
    const spec = live.slice(live.indexOf('const SPEC_MH'), live.indexOf('const HAND_SOCKETS'));
    const names = [...spec.matchAll(/name: '([a-z0-9_]+)'/g)].map((m) => m[1]!);
    expect(names.length).toBeGreaterThanOrEqual(12);
    for (const n of names) expect(fk).toContain(`"${n}"`);
    const rig = JSON.parse(readFileSync('art-src/hero-v2/mh-cc0/data/rigs/standard/rig.game_engine.json', 'utf8')) as Record<string, unknown>;
    for (const n of names) expect(rig).toHaveProperty(n);
    // real hands: the CC0 rig has a thumb and three fingers, not a sphere
    for (const n of ['thumb_01_l', 'index_01_l', 'middle_01_l', 'ring_01_l']) expect(rig).toHaveProperty(n);
  });

  it('lod bands are 12 m and 26 m, and the realistic mesh is on unless asked off', () => {
    expect(NPC_NEAR_M).toBe(12);
    expect(NPC_MID_M).toBe(26);
    expect(NPC_CROWD_M).toBeGreaterThan(NPC_MID_M);
    expect(npcHumanOn('')).toBe(true);
    expect(npcHumanOn('?gpu=1')).toBe(true);
    expect(npcHumanOn('?npchuman=0')).toBe(false);
    expect(npcProfile({ role: 'elder', gender: 'm' })).toBe('elder');
    expect(npcProfile({ profession: 'child', gender: 'f' })).toBe('child');
    expect(npcProfile({ gender: 'f' })).toBe('woman');
    expect(npcProfile({ gender: 'm' })).toBe('man');
  });

  it('the built manifest stays inside the phone budgets once the GLBs exist', () => {
    const raw = readFileSync('data/npc/manifest.json', 'utf8');
    const man = JSON.parse(raw) as { presets: { preset: string; lod0: number; lod1: number; bones: number; clips: string[] }[]; clips: string[] };
    expect(man.clips).toEqual(expect.arrayContaining(['idle', 'walk', 'run', 'talk', 'turn']));
    expect(man.presets.length).toBeGreaterThanOrEqual(1);
    for (const p of man.presets) {
      expect(p.bones).toBe(53);
      expect(p.lod0).toBeLessThan(22000);
      expect(p.lod1).toBeLessThan(p.lod0);
      expect(p.lod1).toBeGreaterThan(500);
    }
  });
});
