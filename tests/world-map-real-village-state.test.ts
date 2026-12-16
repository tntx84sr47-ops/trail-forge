import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { buildFraction, drawBuildings, mapBuildingsStats, repairTargets, villageAtTap, villageCardText, villageDamaged, villageStateKey, waitsText } from '../client/src/ui/panels/map-buildings.ts';

function fakeCtx() {
  const ctx: Record<string, unknown> = { fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, lineJoin: '' };
  for (const m of ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'arc', 'stroke', 'setLineDash', 'fill']) ctx[m] = () => {};
  return ctx as unknown as CanvasRenderingContext2D;
}
const W = { level: 'level', building: 'building', repair: 'needs repair', kept: 'kept by the world' };

/** WORLD MAP-REAL-22: village buildings on the close-up show their real state (progress, damage, landmark) and a card. */
describe('MAP-REAL-22 village building state on the map', () => {
  it('progress runs over all five stages; damage is <40 % of a finished, non-landmark building', () => {
    expect(buildFraction({ type: 'house', x: 0, z: 0, rot: 0, stage: 'plan', progress: 0 })).toBe(0);
    expect(buildFraction({ type: 'house', x: 0, z: 0, rot: 0, stage: 'walls', progress: 0.5 })).toBeCloseTo(0.7);
    expect(buildFraction({ type: 'house', x: 0, z: 0, rot: 0, stage: 'done' })).toBe(1);
    expect(villageDamaged({ type: 'house', x: 0, z: 0, rot: 0, stage: 'done', hp: 30, maxHp: 100 })).toBe(true);
    expect(villageDamaged({ type: 'house', x: 0, z: 0, rot: 0, stage: 'done', hp: 30, maxHp: 100, landmark: true })).toBe(false);
    expect(villageDamaged({ type: 'house', x: 0, z: 0, rot: 0, stage: 'roof', hp: 10, maxHp: 100 })).toBe(false);
  });

  it('cards read like a builder would say them', () => {
    expect(villageCardText({ type: 'workshop', x: 0, z: 0, rot: 0, stage: 'done', level: 2, hp: 85, maxHp: 100 }, 'Workshop', W)).toBe('Workshop · level 2 · 85%');
    expect(villageCardText({ type: 'house', x: 0, z: 0, rot: 0, stage: 'frame', progress: 0 }, 'House', W)).toBe('House · building 40%');
    expect(villageCardText({ type: 'house', x: 0, z: 0, rot: 0, stage: 'done', level: 1, hp: 20, maxHp: 100 }, 'House', W)).toBe('House · level 1 · 20% · needs repair');
    expect(villageCardText({ type: 'hall', x: 0, z: 0, rot: 0, stage: 'done', level: 3, hp: 900, maxHp: 900, landmark: true }, 'Hall', W)).toBe('Hall · level 3 · 100% · kept by the world');
  });

  it('the seeded villages draw with tap targets; the cache key moves with growth and damage', () => {
    const st = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never).state;
    const list = st.villages.flatMap((v) => v.buildings);
    const n = drawBuildings(fakeCtx(), list, (x) => x, (z) => z, 1);
    expect(n).toBeGreaterThan(3);
    expect(mapBuildingsStats.hits.length).toBe(n); // every village building has an id: every footprint is tappable
    const h = mapBuildingsStats.hits[0]!;
    expect(villageAtTap(mapBuildingsStats.hits, h.px + 1, h.py)!.id).toBe(h.id);
    const k0 = villageStateKey(list);
    const b = list.find((q) => q.stage === 'done' && !q.landmark)!;
    b.hp = b.maxHp * 0.2;
    const k1 = villageStateKey(list);
    expect(k1).not.toBe(k0);
    drawBuildings(fakeCtx(), list, (x) => x, (z) => z, 1);
    expect(mapBuildingsStats.damaged).toBeGreaterThanOrEqual(1);
    console.log('MAP-REAL-22', list.length, 'buildings', mapBuildingsStats.building, 'in progress', mapBuildingsStats.landmarks, 'landmarks');
  });

  it('MAP-REAL-23: a building in progress tells what its stage waits for; the 🔧 chip also counts damaged village buildings', () => {
    expect(waitsText({ wood: 6, stone: 2, food: 0 }, 'waits for', 'has what it needs')).toBe(' · waits for 🪵 6 🪨 2');
    expect(waitsText({}, 'waits for', 'has what it needs')).toBe(' · has what it needs');
    expect(villageCardText({ type: 'house', x: 0, z: 0, rot: 0, stage: 'walls', progress: 0.5 }, 'House', W, { wood: 4 })).toBe('House · building 70% · waits for 🪵 4');
    const st = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never).state;
    const v = st.villages[0]!;
    const b = v.buildings.find((q) => q.stage === 'done' && !q.landmark)!;
    b.hp = b.maxHp * 0.1;
    st.builds.push({ uid: 'w1', id: 'wall', mat: 'wood', x: b.x + 500, y: 0, z: b.z, rot: 0, hp: 5 } as never);
    const t = repairTargets(st, { x: b.x + 2, z: b.z }, 180);
    expect(t[0]).toEqual({ uid: b.id, x: b.x, z: b.z, village: true });
    expect(t.some((q) => q.uid === 'w1')).toBe(false); // 500 m away: out of the minimap's range
    expect(repairTargets(st, { x: b.x + 499, z: b.z }, 180)[0]!.uid).toBe('w1');
  });
});
