import * as THREE from 'three';
import type { GameState, PlacedBuild } from '@shared/index.ts';
import { WorkshopArtLayer, type WorkshopViewSnapshot } from '../render/gfx/workshop-art-layer.ts';
import { craftStyle } from '../actors/craft-motion.ts';

/** LEAD (owner 2026-12-09: ChatGPT's art must be in the game, not only in labs): the workshop art layer (workshop-art-layer.ts: tabletop tools, forge facing, vice,
 *  loom, ... and a working-activity overlay) drawn on the player's and village's built workshops. Decoration only: no collision, no new build ids, at most 6 extra
 *  draw calls (battery saver 2), released automatically under draw-call pressure (the layer's own rule). Off with ?workshopart=0. */
export function workshopArtOn(): boolean {
  return typeof location === 'undefined' || new URLSearchParams(location.search).get('workshopart') !== '0';
}

export class WorkshopArtLive {
  private layer = new WorkshopArtLayer();
  private last = typeof performance !== 'undefined' ? performance.now() : 0;
  private on = workshopArtOn();

  /** Call once per BuildView.sync with the buildings in the draw set (near ones carry their level-0 mesh). */
  sync(near: ReadonlyArray<{ b: PlacedBuild; d: number }>, meshes: Map<string, THREE.Object3D>, state: GameState | undefined, previousCalls: number): void {
    if (!this.on) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const job = state?.craftQueue?.[0];
    const snaps: WorkshopViewSnapshot[] = [];
    let nearest = Infinity;
    for (const { b, d } of near) if ((b.stage ?? 'done') === 'done' && d < nearest && /^(workbench|workbench_2|workbench_3|furnace|campfire)$/.test(b.id)) nearest = d;
    for (const { b, d } of near) {
      if (!/^(workbench|workbench_2|workbench_3|furnace|campfire)$/.test(b.id)) continue;
      const holder = meshes.get(b.uid);
      const level0 = (holder?.userData.levels as (THREE.Object3D | undefined)[] | undefined)?.[0];
      if (!level0 || holder?.userData.lod !== 0) continue;
      const mine = !!job && d === nearest && d < 7; // the player works at the nearest station
      snaps.push({
        uid: b.uid, id: b.id, parent: level0, distance: d, done: (b.stage ?? 'done') === 'done',
        working: mine, style: mine ? craftStyle(job!.recipeId) : undefined,
        progress: mine ? job!.progress : 0, duration: mine ? job!.duration : 1, hot: mine && (b.id === 'furnace' || b.id === 'campfire'),
      });
    }
    this.layer.sync(snaps, previousCalls, dt, state?.batterySaver ?? false);
    if (typeof window !== 'undefined') (window as unknown as { __tfWorkshopArt?: unknown }).__tfWorkshopArt = { candidates: snaps.length, active: this.layer.count() }; // test/QA read-out
  }
  /** Before a building's meshes are disposed or replaced. */
  release(uid: string): void { this.layer.release(uid); }
}
