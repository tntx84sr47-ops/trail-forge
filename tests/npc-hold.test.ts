import { describe, it, expect } from 'vitest';
import { npcHoldCommand, npcHoldStep, HOLD_STAND_M, HOLD_MAX_S } from '../shared/npc-hold.ts';
import type { GameState, NpcState } from '../shared/types.ts';

const npc = (o: Partial<NpcState> = {}): NpcState => ({
  id: 'n1', role: 'trader', mood: 'idle', gender: 'f', palette: 0, x: 20, y: 0, z: 0, yaw: 0, homeX: 20, homeZ: 0, villageId: 'v1',
  job: 'idle' as never, jobT: 0, tx: 30, tz: 5, anim: 'walk', age: 30, cool: 0, hp: 10, maxHp: 10, hostile: false, hiredT: 0,
  profession: 'farmer' as never, cargo: null, taskKind: 'goto_resource' as never, taskTargetId: 'r1', workT: 3, knockedOutT: 0, ...o,
});
const world = (n: NpcState): GameState => ({ npcs: [n], player: { position: { x: 0, y: 0, z: 0 } } }) as unknown as GameState;

describe('L2 npcHold (D-2 walk-up)', () => {
  it('takes only an ordinary adult villager and caps the time', () => {
    const n = npc();
    expect(npcHoldCommand(world(n), 'n1', 1000)).toBe(true);
    expect(n.hold).toBe(HOLD_MAX_S);
    expect(npcHoldCommand(world(n), 'nope', 5)).toBe(false);
    expect(npcHoldCommand(world(npc()), 'n1', 0)).toBe(false); // nothing to release
    expect(npcHoldCommand(world(npc({ hostile: true })), 'n1', 5)).toBe(false);
    expect(npcHoldCommand(world(npc({ hiredT: 9 })), 'n1', 5)).toBe(false);
    expect(npcHoldCommand(world(npc({ role: 'child' })), 'n1', 5)).toBe(false);
    expect(npcHoldCommand(world(npc({ knockedOutT: 2 })), 'n1', 5)).toBe(false);
  });
  it('walks to 3 m from the hero, stands facing them, then is free', () => {
    const n = npc();
    const st = world(n);
    npcHoldCommand(st, 'n1', 10);
    expect(npcHoldStep(n, st, 1)).toBe('walk');
    expect(Math.hypot(n.tx, n.tz)).toBeCloseTo(HOLD_STAND_M, 5);
    expect(n.taskKind).toBe('idle');
    n.x = 3.2; n.z = 0; // arrived (the walking itself is sim's)
    expect(npcHoldStep(n, st, 1)).toBe('stand');
    expect(n.anim).toBe('idle');
    expect(n.yaw).toBeCloseTo(Math.atan2(-3.2, 0), 5); // faces the hero at the origin
    expect(npcHoldStep(n, st, 7.9)).toBe('stand');
    expect(npcHoldStep(n, st, 1)).toBe('done');
    expect(n.hold).toBeUndefined();
    expect(n.taskKind).toBe('idle');
    expect([n.tx, n.tz]).toEqual([n.x, n.z]);
  });
  it('seconds <= 0 releases a held villager at the next tick, and does nothing to a free one', () => {
    const n = npc();
    const st = world(n);
    expect(npcHoldCommand(st, 'n1', 0)).toBe(false);
    npcHoldCommand(st, 'n1', 20);
    expect(npcHoldCommand(st, 'n1', 0)).toBe(true);
    expect(npcHoldStep(n, st, 0.05)).toBe('done');
    expect(n.hold).toBeUndefined();
  });
  it('is deterministic: same state, same steps', () => {
    const run = () => { const n = npc(); const st = world(n); npcHoldCommand(st, 'n1', 4); const out: string[] = []; for (let i = 0; i < 6; i++) { out.push(npcHoldStep(n, st, 1)); n.x -= 2; } return JSON.stringify([out, n]); };
    expect(run()).toBe(run());
  });
});
