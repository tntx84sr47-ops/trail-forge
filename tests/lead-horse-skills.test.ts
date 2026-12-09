import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { aaRideMul, riddenHorse, startHorseDash, tickHorseAa } from '../shared/horse-aa.ts';
import { knownMoves, moveBlock, moveNow, moveSpeedMul, MOVE_FX, MOVE_REST, startMove } from '../shared/horse-skills.ts';
import type { GameEvent } from '../shared/types.ts';

// HORSE-2 stage 4b (LEAD, T-44): bond skills become moves.
function setup(bondXp: number) {
  const g = createGame({ seed: 11 });
  const h = g.state.horses[0]!;
  h.tamed = true; (h as { summoned?: boolean }).summoned = true; (h as { bondXp?: number }).bondXp = bondXp;
  const p = g.state.player.position; h.x = p.x + 1.5; h.z = p.z; h.y = p.y;
  g.state.player.mounted = true; h.mounted = true;
  return { g, h };
}
const flat = (): number => 0;

describe('HORSE-2 bond moves', () => {
  it('a move needs its bond skill: level 1 none, 2 brake, 3 drift + rear, 4 piaffe', () => {
    expect(knownMoves(setup(0).h)).toEqual([]);
    expect(knownMoves(setup(300).h)).toEqual(['skid']);
    expect(knownMoves(setup(900).h)).toEqual(['skid', 'drift', 'rear']);
    expect(knownMoves(setup(2000).h)).toEqual(['skid', 'drift', 'rear', 'piaffe']);
    const { g } = setup(0);
    expect(moveBlock(g.state, 'skid')).toBe('unknown');
    expect(startMove(g.state, 'skid', [])).toBe(false);
  });
  it('brake: speed drops to almost nothing for a moment, ends a Dash, then speed returns', () => {
    const { g, h } = setup(2000);
    expect(startHorseDash(g.state)).toBe(true);
    const fast = aaRideMul(g.state);
    const ev: GameEvent[] = [];
    expect(startMove(g.state, 'skid', ev)).toBe(true);
    expect(h.dashT).toBe(0);
    expect(moveNow(h)).toBe('skid');
    expect(aaRideMul(g.state)).toBeLessThan(fast * 0.1);
    expect(ev).toContainEqual({ type: 'toast', key: 'toast.horse_move_skid' });
    tickHorseAa(g.state, MOVE_FX.skid.sec + 0.01, flat);
    expect(moveNow(h)).toBeNull();
    expect(moveSpeedMul(h)).toBe(1);
  });
  it('drift keeps more speed than the brake; rear and piaffe stand still', () => {
    const { g, h } = setup(2000);
    for (const m of ['skid', 'drift', 'rear', 'piaffe'] as const) {
      expect(startMove(g.state, m, [])).toBe(true);
      expect(moveSpeedMul(h)).toBe(MOVE_FX[m].mul);
      tickHorseAa(g.state, 60, flat);
    }
    expect(MOVE_FX.drift.mul).toBeGreaterThan(MOVE_FX.skid.mul);
    expect(MOVE_FX.rear.mul).toBe(0);
    expect(MOVE_FX.piaffe.mul).toBe(0);
  });
  it('one move at a time and a short rest between moves', () => {
    const { g, h } = setup(2000);
    expect(startMove(g.state, 'rear', [])).toBe(true);
    expect(moveBlock(g.state, 'skid')).toBe('rest');
    tickHorseAa(g.state, MOVE_FX.rear.sec + 0.1, flat);
    expect(moveNow(h)).toBeNull();
    expect(moveBlock(g.state, 'skid')).toBe('rest');
    tickHorseAa(g.state, MOVE_REST, flat);
    expect(moveBlock(g.state, 'skid')).toBeNull();
  });
  it('no cost and no harm: stamina, hunger, hp and bond stay as they were', () => {
    const { g, h } = setup(2000);
    const before = { s: h.stamina, hu: h.hunger, hp: h.hp, b: (h as { bondXp?: number }).bondXp };
    startMove(g.state, 'piaffe', []);
    expect({ s: h.stamina, hu: h.hunger, hp: h.hp, b: (h as { bondXp?: number }).bondXp }).toEqual(before);
  });
  it('only while riding', () => {
    const { g, h } = setup(2000);
    g.state.player.mounted = false; h.mounted = false;
    expect(moveBlock(g.state, 'rear')).toBe('dismounted');
  });
  it('through the command: a known move starts, an unknown one says no', () => {
    const { g } = setup(300);
    g.command({ type: 'horseMove', move: 'skid' });
    expect(moveNow(riddenHorse(g.state))).toBe('skid');
    const ev = g.command({ type: 'horseMove', move: 'piaffe' }) as unknown;
    expect(moveNow(riddenHorse(g.state))).toBe('skid');
    void ev;
  });
});

describe('HORSE-2 bond moves: body cue numbers', () => {
  it('rear lifts the front and comes back; piaffe bobs; the rest have no cue', async () => {
    const { moveCue } = await import('../client/src/actors/horse-move-cue.ts');
    const { g, h } = setup(2000);
    expect(moveCue(h, 1)).toEqual({ pitch: 0, bob: 0 });
    startMove(g.state, 'rear', []);
    tickHorseAa(g.state, MOVE_FX.rear.sec / 2, flat);
    expect(moveCue(h, 1).pitch).toBeLessThan(-0.3);
    tickHorseAa(g.state, MOVE_FX.rear.sec, flat);
    expect(moveCue(h, 1)).toEqual({ pitch: 0, bob: 0 });
    tickHorseAa(g.state, 10, flat);
    startMove(g.state, 'piaffe', []);
    tickHorseAa(g.state, 1.5, flat);
    expect(moveCue(h, 0.2).bob).toBeGreaterThan(0);
    tickHorseAa(g.state, 10, flat);
    startMove(g.state, 'skid', []);
    expect(moveCue(h, 1)).toEqual({ pitch: 0, bob: 0 });
  });
});
