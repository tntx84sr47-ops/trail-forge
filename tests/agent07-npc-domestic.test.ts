import { describe, it, expect } from 'vitest';
import { domesticActivity, domesticPose, type DomesticActivity } from '../client/src/actors/npc-domestic';
import { villagerClipIn, villagerToolIn, villagerWorkForClip, type VillagerScene } from '../client/src/actors/npc-style';
import type { NpcState } from '../shared/types';

type Worker = Pick<NpcState, 'id'|'anim'|'profession'|'taskKind'|'taskTargetId'|'cargo'>;
const day: VillagerScene = { talkId: null, night: false, deep: false };
const dusk: VillagerScene = { talkId: null, night: true, deep: false };
const night: VillagerScene = { talkId: null, night: true, deep: true };
const resident: Worker = { id: 'resident', anim: 'idle', profession: 'farmer', taskKind: 'idle', taskTargetId: null, cargo: null };

describe('agent 07 domestic visual activities', () => {
  it('distinguishes existing arrived tasks, and excludes higher priority states', () => {
    const cases: [string | null, Worker['taskKind'], string, DomesticActivity][] = [
      ['day:meal:hearth', 'idle', 'sit', 'meal'],
      ['day:supper:hearth', 'idle', 'sit', 'meal'],
      ['rest:hearth', 'idle', 'sit', 'rest'],
      ['day:eaves:roof', 'idle', 'idle', 'shelter'],
      ['day:water:well', 'idle', 'idle', 'water-pause'],
      [null, 'child_play', 'idle', 'play'],
    ];
    for (const [taskTargetId, taskKind, clip, expected] of cases) {
      const n = { ...resident, taskKind, taskTargetId };
      expect(domesticActivity(n, clip, false)).toBe(expected);
      expect(domesticActivity(n, clip, true)).toBeNull();
      expect(domesticActivity({ ...n, cargo: { resource: 'food', amount: 1 } }, clip, false)).toBeNull();
      expect(domesticActivity({ ...n, anim: 'walk' }, clip, false)).toBeNull();
      for (const higher of ['talk','walk','carry','fight','sleep']) expect(domesticActivity(n, higher, false)).toBeNull();
    }
    expect(domesticActivity({ ...resident, taskKind: 'child_play', taskTargetId: 'day:abed:home' }, 'idle', false)).toBeNull();
  });
  it('keeps the sentry standing with the duty tool through the night', () => {
    const n: Worker = { ...resident, profession: 'guard', taskKind: 'guard' };
    for (const sc of [day, dusk, night]) {
      expect(villagerClipIn(n, sc)).toBe('idle');
      expect(villagerWorkForClip(n, 'idle')).toBe('guard');
      expect(villagerToolIn(n, sc)).toBe('staff');
    }
    expect(villagerClipIn(n, { ...night, talkId: n.id })).toBe('talk');
    expect(villagerToolIn(n, { ...night, talkId: n.id })).toBeNull();
    expect(villagerWorkForClip(n, 'talk')).toBeNull();
    expect(villagerToolIn({ ...n, anim: 'walk' }, night)).toBeNull();
  });
  it('respects standing shelter and roofless sleep, without affecting normal daytime supper', () => {
    const supper = { ...resident, taskTargetId: 'day:supper:hearth' };
    const shelter = { ...resident, taskTargetId: 'day:eaves:roof' };
    expect(villagerClipIn(supper, dusk)).toBe('sit');
    expect(villagerClipIn(supper, night)).toBe('sleep');
    expect(villagerClipIn(shelter, dusk)).toBe('idle');
    expect(villagerClipIn(shelter, { ...night, talkId: shelter.id })).toBe('talk');
    expect(villagerClipIn({ ...shelter, anim: 'walk' }, dusk)).toBe('walk');
  });
  it('samples bounded, deterministic and locally continuous additive poses', () => {
    const kinds: DomesticActivity[] = ['meal','rest','shelter','water-pause','play'];
    for (const kind of kinds) for (const seed of [0, 1.25, 25, 77, 99]) for (let i=0;i<600;i++) {
      const t = i / 30, p = domesticPose(kind,t,seed), q = domesticPose(kind,t+.001,seed);
      expect(domesticPose(kind,t,seed)).toEqual(p);
      for (const k of Object.keys(p) as (keyof typeof p)[]) {
        expect(Number.isFinite(p[k])).toBe(true);
        expect(Math.abs(p[k])).toBeLessThanOrEqual(.25);
        expect(Math.abs(p[k]-q[k])).toBeLessThan(.001);
      }
    }
  });
});
