import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game';
import { maxDurability } from '../shared/quality';

describe('T-18 repair', () => {
  it('broken worn gear is repairable at a workshop; max durability intact; no scrap = refused', () => {
    const g = createGame({ seed: 3 } as never);
    const pp = g.state.player.position;
    g.state.builds.push({ uid: 'wb1', id: 'workbench', mat: 'wood', x: pp.x + 1, y: pp.y, z: pp.z, rot: 0 } as never);
    g.state.inventory.push({ id: 'ranger_bag' as never, qty: 1, g: 3, dur: 80 });
    g.command({ type: 'equip', itemId: 'ranger_bag' as never });
    g.state.equipQ!.bag!.dur = 0;
    g.state.inventory.find((r) => r.id === ('scrap' as never))!.qty = 0;
    g.command({ type: 'repair', slot: 'bag' });
    expect(g.state.equipQ!.bag!.dur).toBe(0);
    g.state.inventory = g.state.inventory.filter((r) => r.id !== ('scrap' as never) && r.id !== ('hide' as never));
    g.state.inventory.push({ id: 'scrap' as never, qty: 50 }, { id: 'hide' as never, qty: 50 }); // B1: scrap + matching material
    g.command({ type: 'repair', slot: 'bag' });
    expect(g.state.equipQ!.bag!.dur).toBe(maxDurability(100, 3, 1));
    expect(g.state.equipQ!.bag!.g).toBe(3);
  });
});
