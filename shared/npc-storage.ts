/**
 * ITEMS I-C2 — NPC storage follows the player's container rules (owner rule: "NPC villages, storages and chests follow the
 * same building rules and materials as players").
 *
 * A village warehouse / market shows up in `state.builds` as a native `crate` (villages/sim.ts syncNativeBuilds), so the
 * crate sheet opens on it and `container.ts` moveIn accepts items — but syncNativeBuilds rebuilds every native piece each
 * tick, so whatever a player put in was gone one tick later (items destroyed; broken gear "deleted"). The contents now
 * live on the village building itself (it persists in the save with the village); the native crate only points at them.
 * Every move still goes through container.ts (rights, reach, txId, slot and stack caps, change log) — the same rules as a
 * player crate.
 */
import type { GameState, PlacedBuild } from './types.ts';
import type { Container } from './container.ts';

type WithStore = { store?: Container };

/** The village building a native piece mirrors (same id as the piece's uid), if any. */
export function villageBuildingOf(state: GameState, b: PlacedBuild) {
  if (!b.native) return undefined;
  for (const v of state.villages ?? []) for (const vb of v.buildings) if (vb.id === b.uid) return vb;
  return undefined;
}

/** The persistent store of a native container (created on first use); `undefined` for player pieces. */
export function nativeStoreOf(state: GameState, b: PlacedBuild): Container | undefined {
  const vb = villageBuildingOf(state, b) as WithStore | undefined;
  if (!vb) return undefined;
  return (vb.store ??= { slots: [] });
}

/** After the village sim rebuilt its native pieces: point each native crate back at its village building's store. */
export function reattachNativeStores(state: GameState): void {
  let byId: Map<string, WithStore> | null = null;
  for (const b of state.builds) {
    if (!b.native || b.id !== 'crate' || b.store) continue;
    if (!byId) {
      byId = new Map();
      for (const v of state.villages ?? []) for (const vb of v.buildings) if ((vb as WithStore).store) byId.set(vb.id, vb as WithStore);
    }
    const s = byId.get(b.uid)?.store;
    if (s) b.store = s;
  }
}
