// S-1c8c657: a ring where the sling stone / arrow lands (client/src/combat/land-spot.ts).
import { describe, it, expect } from 'vitest';
import { landSpot } from '../client/src/combat/land-spot.ts';
import { createGame } from '../shared/index.ts';
import type { InvStack } from '../shared/types.ts';

const flat = () => 0;
const arc = (endY: number) => [{ x: 0, y: 1.5, z: 0 }, { x: 0, y: 2, z: 3 }, { x: 0, y: endY, z: 9 }];

describe('S-1c8c657 landing spot', () => {
  it('sling / bow while aiming, the arc ending on the ground; nothing in the air, on a target, or for other tools', () => {
    expect(landSpot(arc(0.1), 'sling', true, false, flat)).toEqual({ x: 0, z: 9 });
    expect(landSpot(arc(0.1), 'bow', true, false, flat)).toEqual({ x: 0, z: 9 });
    expect(landSpot(arc(0.1), 'sling', false, false, flat)).toBeNull(); // not aiming
    expect(landSpot(arc(0.1), 'sling', true, true, flat)).toBeNull(); // on a creature: the dot shows it
    expect(landSpot(arc(3), 'sling', true, false, flat)).toBeNull(); // still flying at the end of the preview
    expect(landSpot(arc(0.1), 'dart_rifle', true, false, flat)).toBeNull(); // the blowpipe has its HUD ring
    expect(landSpot(arc(0.1).slice(0, 2), 'sling', true, false, flat)).toBeNull();
  });

  it('real game: aiming the sling down at open ground gives a spot ahead of the player', () => {
    const g = createGame({ seed: 7 });
    g.command({ type: 'setFamily', on: true });
    if (!g.state.inventory.some((r) => r.id === 'sling')) g.state.inventory.push({ id: 'sling', qty: 1 } as InvStack);
    g.command({ type: 'setHotbarItem', slot: 2, itemId: 'sling' });
    g.command({ type: 'hotbar', slot: 2 });
    g.state.animals.length = 0;
    if (g.state.combat) { g.state.combat.mobs.length = 0; g.state.combat.bosses = []; }
    g.command({ type: 'look', yaw: 0, pitch: 0.3 }); // positive pitch = down
    g.command({ type: 'aim', on: true });
    g.tick(0.05);
    const p = g.state.player.position;
    const spot = landSpot(g.state.aimPath, 'sling', g.state.player.aiming, !!g.state.aimTargetId, (x, z) => g.heightAt(x, z));
    expect(spot).not.toBeNull();
    const d = Math.hypot(spot!.x - p.x, spot!.z - p.z);
    expect(d).toBeGreaterThan(2);
    expect(d).toBeLessThan(45);
  });
});
