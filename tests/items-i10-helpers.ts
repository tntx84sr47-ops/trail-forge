/** ITEMS I10: a solo game with everything a save must keep (graded, worn, worn-out, in a crate, escrowed on the market). */
import { createGame } from '../shared/create-game.ts';
import { addItem } from '../shared/inventory.ts';
import { exchangeHubs } from '../shared/orderbook.ts';
import type { GameState } from '../shared/types.ts';

export function richGame(seed = 21) {
  const g = createGame({ seed });
  const s = g.state;
  s.familyMode = true;
  s.coins = 5000;
  for (const [id, n] of [['wood', 400], ['stone', 300], ['scrap', 200], ['hide', 120], ['fiber', 200]] as const) addItem(s.inventory, id as never, n);
  const p = s.player.position;
  s.builds.push({ uid: 'i10_wb', id: 'workbench', mat: 'wood', x: p.x + 2, y: p.y, z: p.z, rot: 0 } as never);
  s.builds.push({ uid: 'i10_crate', id: 'crate', mat: 'wood', x: p.x - 2, y: p.y, z: p.z, rot: 0, store: { slots: [] } } as never);
  g.step();
  for (const r of ['craft_axe', 'craft_pick', 'craft_trail_boots', 'craft_hide_vest', 'craft_ranger_bag', 'craft_saddle'])
    for (let i = 0; i < 3; i++) g.command({ type: 'craft', recipeId: r } as never);
  g.command({ type: 'equip', itemId: 'trail_boots' } as never);
  g.command({ type: 'equip', itemId: 'hide_vest' } as never);
  const axe = s.inventory.find((r) => r.id === 'axe' && r.uid !== undefined);
  if (axe) axe.dur = 0; // broken: must survive, repairable
  const pick = s.inventory.find((r) => r.id === 'pick' && r.uid !== undefined);
  if (pick) g.command({ type: 'containerPut', uid: 'i10_crate', itemUid: pick.uid, txId: 'i10-c1' } as never);
  g.command({ type: 'containerPut', uid: 'i10_crate', item: 'wood', qty: 25, txId: 'i10-c2' } as never);
  const hub = s.villages.find((v) => v.id === exchangeHubs(s)[0])!;
  s.player.position.x = hub.center.x;
  s.player.position.z = hub.center.z;
  g.command({ type: 'orderPlace', villageId: hub.id, side: 'sell', item: 'wood', qty: 30, price: 9, txId: 'i10-o1' } as never);
  g.command({ type: 'orderPlace', villageId: hub.id, side: 'buy', item: 'stone', qty: 20, price: 1, txId: 'i10-o2' } as never);
  g.command({ type: 'woPost', villageId: hub.id, item: 'stone', qty: 10, pay: 15, txId: 'i10-w1' } as never);
  const dest = s.villages.find((v) => v.id !== hub.id)!;
  g.command({ type: 'frPost', from: hub.id, dest: dest.id, item: 'fiber', qty: 20, pay: 10, col: 0, txId: 'i10-f1' } as never);
  g.command({ type: 'sellToTrader', itemId: 'stone', qty: 10 } as never);
  for (let i = 0; i < 50; i++) g.step();
  return g;
}

export function richness(s: GameState) {
  const m = s.market as unknown as Record<string, any> | undefined;
  return {
    graded: s.inventory.filter((r) => r.uid !== undefined).length,
    worn: Object.keys(s.equipQ ?? {}).length,
    broken: s.inventory.some((r) => r.uid !== undefined && r.dur === 0),
    crate: (s.builds.find((b) => b.uid === 'i10_crate')?.store?.slots ?? []).length,
    orders: m?.book?.orders?.length ?? 0,
    wo: m?.wo?.orders?.length ?? 0,
    fr: m?.fr?.jobs?.length ?? 0,
  };
}
