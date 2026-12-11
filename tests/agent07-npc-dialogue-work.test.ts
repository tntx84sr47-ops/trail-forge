import { describe, expect, it } from 'vitest';
import { villagerClipIn, villagerWorkForClip, villagerToolIn, villagerToolNow, type VillagerScene, type VillagerWork, type NpcTool } from '../client/src/actors/npc-style';
import type { NpcState } from '../shared/types';

type Worker = Pick<NpcState, 'id' | 'anim' | 'profession' | 'taskKind' | 'taskTargetId' | 'cargo'>;
const day: VillagerScene = { talkId: null, night: false, deep: false };
const cases: [Worker['profession'], Worker['taskKind'], Worker['taskTargetId'], VillagerWork, NpcTool, string][] = [
  ['lumberjack', 'harvest', null, 'axe', 'axe', 'chop'],
  ['mason', 'harvest', null, 'pick', 'pick', 'mine'],
  ['builder', 'build', null, 'hammer', 'hammer', 'hammer'],
  ['farmer', 'farm', null, 'sickle', 'sickle', 'harvest'],
  ['fisher', 'harvest', null, 'fish', 'rod', 'idle'],
  ['guard', 'guard', null, 'guard', 'staff', 'idle'],
  ['porter', 'yard', 'yard:stone', 'pick', 'pick', 'mine'],
  ['porter', 'yard', 'yard:fiber', 'sickle', 'sickle', 'harvest'],
  ['porter', 'idle', 'day:water:well1', 'draw', null, 'harvest'],
];
describe('NPC speech/work visual precedence', () => {
  for (const [profession, taskKind, taskTargetId, work, tool, clip] of cases) {
    it(`interrupts and resumes ${profession}/${taskKind}/${taskTargetId}`, () => {
      const n: Worker = { id: 'worker', anim: 'work', profession, taskKind, taskTargetId, cargo: null };
      const original = { ...n };
      const speaking = { ...day, talkId: n.id };
      expect(villagerClipIn(n, day)).toBe(clip);
      expect(villagerWorkForClip(n, clip)).toBe(work);
      expect(villagerToolIn(n, day)).toBe(tool);
      expect(villagerClipIn(n, speaking)).toBe('talk');
      expect(villagerWorkForClip(n, 'talk')).toBeNull();
      expect(villagerToolIn(n, speaking)).toBeNull();
      expect(villagerToolNow(n)).toBe(tool);
      expect(villagerToolIn(n, { ...day, talkId: 'someone-else' })).toBe(tool);
      expect(villagerClipIn(n, day)).toBe(clip);
      expect(villagerWorkForClip(n, clip)).toBe(work);
      expect(villagerToolIn(n, day)).toBe(tool);
      expect(n).toEqual(original);
    });
  }
  it('also pauses an explicit build clip only for the active speaker', () => {
    const n: Worker = { id: 'b', anim: 'build', profession: 'builder', taskKind: 'build', taskTargetId: null, cargo: null };
    expect(villagerWorkForClip(n, 'hammer')).toBe('hammer');
    expect(villagerWorkForClip(n, 'talk')).toBeNull();
    expect(villagerToolIn(n, { ...day, talkId: 'b' })).toBeNull();
    expect(villagerToolIn(n, day)).toBe('hammer');
  });
});
