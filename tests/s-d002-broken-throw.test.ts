/* S-d002f2c + S-6b586dc — firing a broken sling / lasso: a soft clack every time, a «tap it again to repair» line at
   most every 15 s, nothing for other tools or in Family (the shared game keeps the throw working there). */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { GameEvent, InvStack } from '../shared/types.ts';
import { BrokenThrowCue, brokenThrowLine, brokenThrowTool, LINE_GAP_S, brokenThrowStats } from '../client/src/combat/broken-throw.ts';

const broken = (item: string): GameEvent => ({ type: 'toast', key: 'toast.tool_broken', args: { item } } as GameEvent);

function slingWorld(family: boolean) {
  const g = createGame({ seed: 5 });
  g.command({ type: 'setFamily', on: family });
  g.state.inventory.push({ id: 'sling', qty: 1, eq: 1, uid: 'u9002', g: 0, dur: 0 } as InvStack);
  g.command({ type: 'setHotbarItem', slot: 2, itemId: 'sling' });
  g.command({ type: 'hotbar', slot: 2 });
  g.drainEvents();
  return g;
}

describe('S-d002f2c broken-throw cue', () => {
  it('only a tool_broken toast about the sling or lasso counts', () => {
    expect(brokenThrowTool(broken('sling'))).toBe('sling');
    expect(brokenThrowTool(broken('lasso'))).toBe('lasso');
    expect(brokenThrowTool(broken('axe'))).toBeNull();
    expect(brokenThrowTool({ type: 'toast', key: 'toast.tool_broken_family', args: { item: 'sling' } } as GameEvent)).toBeNull();
    expect(brokenThrowTool({ type: 'toast', key: 'toast.wood' } as GameEvent)).toBeNull();
  });

  it('clacks on every refused throw, says the repair line at most every 15 s', () => {
    const cue = new BrokenThrowCue();
    let clacks = 0;
    const said: string[] = [];
    const play = () => { clacks++; };
    const say = (t: string) => { said.push(t); };
    const before = brokenThrowStats.lines;
    expect(cue.handle(broken('sling'), true, 100, play, say)).toBe(true);
    expect(cue.handle(broken('sling'), true, 101, play, say)).toBe(true);
    expect(cue.handle(broken('sling'), true, 100 + LINE_GAP_S - 0.1, play, say)).toBe(true);
    expect(clacks).toBe(3);
    expect(said).toEqual(['Праща сломана — нажми на неё внизу ещё раз, чтобы починить']);
    cue.handle(broken('lasso'), false, 100 + LINE_GAP_S, play, say);
    expect(said[1]).toBe('The lasso is broken — tap it again on the bar below to repair');
    expect(brokenThrowStats.lines - before).toBe(2);
    expect(cue.handle(broken('axe'), true, 500, play, say)).toBe(false);
    expect(clacks).toBe(4);
  });

  it('lines exist in RU and EN for both tools', () => {
    for (const t of ['sling', 'lasso']) for (const ru of [true, false]) expect(brokenThrowLine(t, ru).length).toBeGreaterThan(20);
    expect(brokenThrowLine('sling', false)).toBe('The sling is broken — tap it again on the bar below to repair');
  });

  it('Classic: Fire with a broken sling emits the toast the cue listens to and throws nothing', () => {
    const g = slingWorld(false);
    g.command({ type: 'aim', on: true });
    g.tick(0.4);
    g.command({ type: 'fire' });
    const evs = g.drainEvents();
    expect(evs.some((e) => brokenThrowTool(e) === 'sling')).toBe(true);
    expect(g.state.projectiles.length).toBe(0);
  });

  it('Family: the broken sling still throws, so no cue', () => {
    const g = slingWorld(true);
    g.command({ type: 'aim', on: true });
    g.tick(0.4);
    g.command({ type: 'fire' });
    expect(g.drainEvents().some((e) => brokenThrowTool(e) !== null)).toBe(false);
  });
});
