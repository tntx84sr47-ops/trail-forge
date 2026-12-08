import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { acct, ensureMarket } from '../shared/market.ts';
import { GOALS, familyGoal, goalProgress } from '../shared/family-goal.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import { createGame } from '../shared/index.ts';

function room(family = true): RoomSim {
  const r = new RoomSim({ seed: 9 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('jac', { profile: 'child', char: 'jacqueline' });
  r.game.state.familyMode = family;
  acct(r.game.state, 'dad')!.coins = 200;
  acct(r.game.state, 'jac')!.coins = 50;
  return r;
}

describe('LEAD S-7480564 family goal bar', () => {
  it('a grown-up sets a horse goal; the family store fills it; the child cannot change it', () => {
    const r = room();
    r.command('jac', { type: 'familyGoal', op: 'set', kind: 'house' });
    expect(familyGoal(r.game.state)).toBeNull();
    r.command('dad', { type: 'familyGoal', op: 'set', kind: 'horse' });
    expect(familyGoal(r.game.state)?.target).toBe(GOALS.horse.target);
    r.command('jac', { type: 'familyPut', coins: 30, txId: 'jac:p1' });
    r.command('dad', { type: 'familyPut', coins: 45, txId: 'dad:p1' });
    expect(goalProgress(r.game.state)).toMatchObject({ have: 75, target: 150, share: 0.5, done: false });
    r.command('dad', { type: 'familyGoal', op: 'adjust', delta: -80 });
    expect(goalProgress(r.game.state)).toMatchObject({ target: 70, done: true });
    r.command('jac', { type: 'familyGoal', op: 'clear' });
    expect(familyGoal(r.game.state)).not.toBeNull();
    r.command('dad', { type: 'familyGoal', op: 'clear' });
    expect(familyGoal(r.game.state)).toBeNull();
  });
  it('the target stays between 10 and 5000 and ignores junk', () => {
    const r = room();
    r.command('dad', { type: 'familyGoal', op: 'set', kind: 'treat' });
    for (let i = 0; i < 10; i++) r.command('dad', { type: 'familyGoal', op: 'adjust', delta: -10 });
    expect(familyGoal(r.game.state)?.target).toBe(10);
    r.command('dad', { type: 'familyGoal', op: 'set', kind: 'castle' as never });
    expect(familyGoal(r.game.state)?.kind).toBe('treat');
    (ensureMarket(r.game.state) as { goal?: unknown }).goal = { kind: 'horse', target: 1e9 };
    expect(familyGoal(r.game.state)?.target).toBe(5000);
  });
  it('no goal outside a Family world', () => {
    const r = room(false);
    r.command('dad', { type: 'familyGoal', op: 'set', kind: 'horse' });
    expect(familyGoal(r.game.state)).toBeNull();
  });
  it('the goal is saved and loaded with the world', () => {
    const r = room();
    r.command('dad', { type: 'familyGoal', op: 'set', kind: 'boat' });
    const g2 = createGame({ seed: 9 });
    g2.state.familyMode = true;
    applySaveBlob(g2.state, deserializeSave(serializeState(r.game.state))!);
    expect(familyGoal(g2.state)?.kind).toBe('boat');
  });
});
