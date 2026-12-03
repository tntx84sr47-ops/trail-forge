import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createGame } from '../shared/index.ts';

/** Owner: "mining and taking are the same thing — kindergarten". Live rule: a hit makes the item pop onto the ground; you pick it up by walking over it. */
describe('gathering drops items on the ground', () => {
  beforeAll(() => {
    delete (globalThis as { __TF_INSTANT_DROPS?: boolean }).__TF_INSTANT_DROPS;
  });
  afterAll(() => {
    (globalThis as { __TF_INSTANT_DROPS?: boolean }).__TF_INSTANT_DROPS = true;
  });
  it('the bag stays empty until the player walks onto the pile', () => {
    const g = createGame({ seed: 4 });
    const st = g.state;
    const node = st.resources.find((r) => r.kind === 'tree')!;
    st.player.position.x = node.x + 1.2;
    st.player.position.z = node.z;
    st.player.yaw = Math.atan2(node.x - st.player.position.x, node.z - st.player.position.z);
    g.command({ type: 'hotbar', slot: 0 });
    const wood0 = st.inventory.find((i) => i.id === 'wood')?.qty ?? 0;
    for (let i = 0; i < 400 && !(st.drops?.length); i++) {
      g.command({ type: 'action' });
      g.tick(0.05);
    }
    expect(st.drops!.length).toBeGreaterThan(0);
    const d = st.drops![0]!;
    expect(st.inventory.find((i) => i.id === 'wood')?.qty ?? 0).toBe(wood0);
    // standing still next to the tree is not enough when the pile lies 1.7+ m away on the other side
    st.player.position.x = d.x + 6;
    st.player.position.z = d.z;
    for (let i = 0; i < 30; i++) g.tick(0.05);
    expect(st.drops!.length).toBeGreaterThan(0);
    st.player.position.x = d.x;
    st.player.position.z = d.z;
    for (let i = 0; i < 40; i++) g.tick(0.05);
    expect(st.drops!.find((x) => x.id === d.id)).toBeUndefined();
    expect(st.inventory.find((i) => i.id === 'wood')?.qty ?? 0).toBe(wood0 + d.qty);
  });
});
