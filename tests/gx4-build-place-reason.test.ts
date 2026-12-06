/**
 * GX4: build.placeReason surfaces canPlace failures for the piece bar + toasts.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';

function stash(g: ReturnType<typeof createGame>, id: string, n: number) {
  const row = g.state.inventory.find((i) => i.id === id);
  if (row) row.qty = Math.max(row.qty, n);
  else g.state.inventory.push({ id: id as never, qty: n });
}

describe('GX4 build placeReason', () => {
  it('ships the construction inventory doc', () => {
    const doc = readFileSync('docs/qa/GX4-CONSTRUCTION-ESTATE.md', 'utf8');
    expect(doc).toMatch(/placeReason/);
    expect(doc).toMatch(/G148/);
  });

  it('sets placeReason on overlap after craft ghost pin', () => {
    const g = createGame({ seed: 21 });
    stash(g, 'wood', 20);
    stash(g, 'stone', 20);
    g.command({ type: 'craft', recipeId: 'craft_campfire' });
    expect(g.state.build.selected).toBe('campfire');
    // Drop an existing build under the pin
    const px = g.state.player.position.x + 3;
    const pz = g.state.player.position.z;
    g.state.builds.push({
      uid: 'bx',
      id: 'campfire',
      mat: 'stone',
      hp: 10,
      owner: g.state.activeId,
      x: px,
      y: g.state.player.position.y,
      z: pz,
      rot: 0,
    });
    g.command({ type: 'buildGhost', x: px, z: pz });
    expect(g.state.build.pin).toBe(true);
    expect(g.state.build.canPlace).toBe(false);
    expect(g.state.build.placeReason).toBe('overlap');
  });

  it('clears placeReason when Place succeeds', () => {
    const g = createGame({ seed: 22 });
    stash(g, 'wood', 20);
    stash(g, 'stone', 20);
    g.command({ type: 'craft', recipeId: 'craft_campfire' });
    const p = g.state.player.position;
    let placed = false;
    for (let i = 2; i < 20; i++) {
      g.command({ type: 'buildGhost', x: p.x + i, z: p.z + i * 0.5 });
      if (g.state.build.canPlace) {
        g.command({ type: 'buildPlace' });
        placed = true;
        break;
      }
    }
    expect(placed).toBe(true);
    expect(g.state.builds.some((b) => b.id === 'campfire')).toBe(true);
    expect(g.state.build.selected).toBeNull();
    expect(g.state.build.placeReason).toBeNull();
  });

  it('piece bar maps placeReason to copy', () => {
    const aim = readFileSync('client/src/ui/panels/build-aim.ts', 'utf8');
    expect(aim).toMatch(/placeReason/);
    expect(aim).toMatch(/overlap/);
    expect(aim).toMatch(/water/);
    expect(aim).toMatch(/no_support/);
  });

  it('ships water/overlap toast keys EN+RU', () => {
    const en = readFileSync('client/src/i18n/en.json', 'utf8');
    const ru = readFileSync('client/src/i18n/ru.json', 'utf8');
    expect(en).toMatch(/"toast\.build_water"/);
    expect(en).toMatch(/"toast\.build_overlap"/);
    expect(ru).toMatch(/"toast\.build_water"/);
    expect(ru).toMatch(/"toast\.build_overlap"/);
  });
});
