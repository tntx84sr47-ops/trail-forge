// Batch 21: S-1bc7580 the bow string is fraying (10 %), S-5e530df the ready flash is 2 px thicker.
import { describe, it, expect } from 'vitest';
import { frayLine } from '../client/src/combat/broken-throw.ts';
import { RING_FLASH_PX, RING_PX } from '../client/src/combat/fire-ring.ts';
import type { GameEvent } from '../shared/types.ts';

const ev = (key: string, item: string): GameEvent => ({ type: 'toast', key, args: { item } } as GameEvent);

describe('S-1bc7580 fraying line', () => {
  it('only the 10 % wear toast of a bow / crossbow, RU and EN', () => {
    expect(frayLine(ev('toast.wear10', 'bow'), true)).toBe('Тетива лука перетирается — почини его, пока не порвалась');
    expect(frayLine(ev('toast.wear10', 'bow'), false)).toBe('The bow string is fraying — repair it before it snaps');
    expect(frayLine(ev('toast.wear10', 'crossbow'), false)).toMatch(/^The crossbow string/);
    expect(frayLine(ev('toast.wear25', 'bow'), true)).toBeNull();
    expect(frayLine(ev('toast.wear10', 'axe'), true)).toBeNull();
    // S-be6c420: the sling cord and the lasso rope
    expect(frayLine(ev('toast.wear10', 'sling'), true)).toBe('Шнур пращи перетирается — почини её, пока он не порвался');
    expect(frayLine(ev('toast.wear10', 'sling'), false)).toBe('The sling cord is fraying — repair it before it snaps');
    expect(frayLine(ev('toast.wear10', 'lasso'), false)).toBe('The lasso rope is fraying — repair it before it snaps');
    expect(frayLine(ev('toast.wear10', 'lasso'), true)).toMatch(/^Верёвка лассо/);
  });

  it('a crafted bow worn to 10 % really sends that toast (ITEMS wear, COMBAT shotWear)', async () => {
    const { createGame } = await import('../shared/index.ts');
    const { shotWear } = await import('../shared/combat/use-wear.ts');
    const g = createGame({ seed: 3 });
    g.state.familyMode = false;
    g.state.inventory.push({ id: 'bow', qty: 1, eq: 1, uid: 'qa-b', g: 0, dur: 11 } as never);
    g.state.hotbar[g.state.hotbarIndex] = 'bow' as never;
    const out: GameEvent[] = [];
    shotWear(g.state, 'bow', out);
    shotWear(g.state, 'bow', out);
    expect(out.map((e) => frayLine(e, false)).filter(Boolean)).toHaveLength(1);
  });

  it('S-be6c420: a crafted sling worn by throws to 10 % sends one cord line (COMBAT throwUse)', async () => {
    const { createGame } = await import('../shared/index.ts');
    const { throwUse } = await import('../shared/combat/use-wear.ts');
    const g = createGame({ seed: 3 });
    g.state.familyMode = false;
    g.state.inventory.push({ id: 'sling', qty: 1, eq: 1, uid: 'qa-s', g: 0, dur: 11 } as never);
    g.state.hotbar[g.state.hotbarIndex] = 'sling' as never;
    const out: GameEvent[] = [];
    throwUse(g.state, 'sling', out);
    throwUse(g.state, 'sling', out);
    expect(out.map((e) => frayLine(e, false)).filter(Boolean)).toEqual(['The sling cord is fraying — repair it before it snaps']);
  });
});

describe('S-5e530df ready flash width', () => {
  it('the flash is 2 px thicker than the fill', () => {
    expect(RING_FLASH_PX - RING_PX).toBe(2);
  });
});
