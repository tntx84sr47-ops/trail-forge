/* L3 RULES AUDIT, rule 6 (CLAUDE.md, owner): NPC villages, storages and chests follow the same building rules and materials as
   players, and quest locations (the village landmarks: hall, hearth, shrine) take damage but have very, very high durability.
   Pins: every village piece shows up in `state.builds` as a REAL buildable made of a REAL player material; village chests
   keep what is put in them through the same container rules; landmarks have x100 HP, lose nothing in Family and hardly
   anything elsewhere, and can never be demolished down to nothing. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { MAT_HP } from '../shared/building.ts';
import { LANDMARK_HP_MUL, LANDMARK_TYPES, applyBuildingDamage, markVillageLandmarks } from '../shared/rights.ts';
import { nativeStoreOf } from '../shared/npc-storage.ts';

const buildables = JSON.parse(readFileSync(new URL('../data/buildables.json', import.meta.url), 'utf8')) as { id: string; materials?: unknown }[];
const BUILD_IDS = new Set(buildables.map((b) => b.id));
const MATS = new Set(Object.keys(MAT_HP));

function world() {
  const g = createGame({ seed: 3 } as never);
  g.step();
  return g;
}

describe('rules: NPC villages obey the player building rules and materials', () => {
  it('a fresh world has villages with buildings (so the checks below are real)', () => {
    const g = world();
    expect(g.state.villages.length).toBeGreaterThanOrEqual(3);
    expect(g.state.builds.filter((b) => b.native).length).toBeGreaterThan(10);
  });
  it('every village piece is a buildable the player can also build, in a material the player can also use', () => {
    const g = world();
    const bad = g.state.builds.filter((b) => b.native).filter((b) => !BUILD_IDS.has(b.id) || !MATS.has(b.mat)).map((b) => `${b.uid}: ${b.id}/${b.mat}`);
    expect(bad).toEqual([]);
  });
  it('village chests / warehouses are real crates handled by the player container rules (persistent store, not a side channel)', () => {
    const g = world();
    const crates = g.state.builds.filter((b) => b.native && b.id === 'crate');
    expect(crates.length).toBeGreaterThan(0);
    for (const c of crates) {
      const store = nativeStoreOf(g.state, c);
      expect(store, c.uid).toBeDefined();
      expect(Array.isArray(store!.slots)).toBe(true);
    }
    const mine = g.state.builds.find((b) => !b.native && b.id === 'crate') ?? ({ uid: 'p', id: 'crate', mat: 'wood', x: 0, y: 0, z: 0, rot: 0 } as never);
    expect(nativeStoreOf(g.state, mine)).toBeUndefined(); // player crates keep their own container
  });
  it('what is put into a village chest survives the per-tick rebuild of native pieces', () => {
    const g = world();
    const crate = g.state.builds.find((b) => b.native && b.id === 'crate')!;
    const store = nativeStoreOf(g.state, crate)!;
    store.slots.push({ id: 'axe', qty: 1, dur: 0, uid: 'broken_axe' } as never);
    for (let i = 0; i < 40; i++) g.step();
    const again = g.state.builds.find((b) => b.native && b.uid === crate.uid)!;
    expect(nativeStoreOf(g.state, again)!.slots.some((s) => (s as { uid?: string }).uid === 'broken_axe')).toBe(true);
  });
});

describe('rules: quest locations (landmarks) are very durable', () => {
  it('hall, hearth and shrine are the landmark types and every village has them marked after init', () => {
    expect([...LANDMARK_TYPES].sort()).toEqual(['hall', 'hearth', 'shrine']);
    const g = world();
    markVillageLandmarks(g.state.villages);
    const lms = g.state.villages.flatMap((v) => v.buildings.filter((b) => LANDMARK_TYPES.has(b.type)));
    expect(lms.length).toBeGreaterThan(0);
    for (const b of lms) expect(b.landmark, `${b.id} ${b.type}`).toBe(true);
  });
  it('a landmark has at least x100 the HP of a 100-HP piece, and far more than the toughest player metal wall', () => {
    expect(LANDMARK_HP_MUL).toBeGreaterThanOrEqual(100);
    const g = world();
    for (const b of g.state.villages.flatMap((v) => v.buildings.filter((x) => x.landmark))) {
      expect(b.maxHp, b.id).toBeGreaterThanOrEqual(100 * LANDMARK_HP_MUL);
      expect(b.maxHp, b.id).toBeGreaterThan(MAT_HP.metal * 10);
    }
  });
  it('Family: no damage at all; Classic / Hardcore: it does take damage, but one raid is a scratch and it never reaches 0', () => {
    const b = { hp: 10000, maxHp: 10000, landmark: true };
    expect(applyBuildingDamage(b, 99999, true)).toBe(0);
    expect(b.hp).toBe(10000);
    const lost = applyBuildingDamage(b, 35, false);
    expect(lost).toBe(35); // "take damage": it is not immortal
    expect(b.hp).toBeGreaterThan(b.maxHp * 0.99);
    applyBuildingDamage(b, 1e9, false);
    expect(b.hp).toBeGreaterThan(0); // floor: never destroyed
  });
  it('CONTROL: an ordinary (non-landmark) piece does lose health in Family-off damage', () => {
    const b = { hp: 100, maxHp: 100 };
    expect(applyBuildingDamage(b, 35, false)).toBe(35);
  });
});
