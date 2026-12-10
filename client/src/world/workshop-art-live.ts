import * as THREE from 'three';
import type { GameState, PlacedBuild } from '@shared/index.ts';
import { WorkshopArtLayer, type WorkshopViewSnapshot } from '../render/gfx/workshop-art-layer.ts';
import { ForgeStationArt } from '../render/gfx/forge-station-art.ts';
import { CraftWorkpieceVisual } from '../render/gfx/craft-workpiece-visual.ts';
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
  /** The piece being made lies on the bench the player works at (craft-workpiece-visual: blank, shaped, finishing). */
  private socket = new THREE.Group();
  private piece = new CraftWorkpieceVisual(this.socket);
  private pieceHost = '';
  /** Bellows beside every near furnace and a coal bed in its mouth (forge-station-art), by building uid. */
  private forges = new Map<string, { art: ForgeStationArt; socks: THREE.Object3D[] }>();
  private forgeT = 0;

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
    const host = job && !snaps.some((q) => q.working && /^workbench/.test(q.id)) && /^craft_(bow|sling|axe|hide_vest|trail_boots|leather_gloves|ranger_bag|field_hat|plank|canvas_|waxed_|work_)/.test(job.recipeId) ? snaps.filter((q) => /^workbench/.test(q.id) && q.distance < 7).sort((a, b) => a.distance - b.distance)[0] : snaps.find((q) => q.working && /^workbench/.test(q.id));
    if (host && job && (this.piece.sync({ key: `${job.recipeId}|${job.qty}`, recipeId: job.recipeId, progress: job.progress, duration: job.duration, completed: false }), true)) {
      if (this.pieceHost !== host.uid) { this.socket.removeFromParent(); this.socket.position.set(0, 0.95, 0); host.parent.add(this.socket); this.pieceHost = host.uid; }
    } else if (this.pieceHost) { this.piece.clear(); this.socket.removeFromParent(); this.pieceHost = ''; }
    this.forgeT = (this.forgeT + dt) % 0.9;
    for (const q of snaps) {
      if (q.id !== 'furnace') continue;
      let f = this.forges.get(q.uid);
      if (!f) {
        const bellows = new THREE.Group(), coals = new THREE.Group();
        bellows.position.set(0.82, -0.6, 0.12); // beside the furnace, on the ground (furnace is 1 x 1.2 x 1, origin at its centre)
        coals.position.set(0, -0.255, 0.43); // the coal bed in front of the mouth recess
        q.parent.add(bellows, coals);
        f = { art: new ForgeStationArt({ bellows, coals }), socks: [bellows, coals] };
        this.forges.set(q.uid, f);
      }
      f.art.update({ working: q.working, beat: this.forgeT / 0.9, visible: q.distance < 14, dt, hot: q.hot });
    }
    this.layer.sync(snaps, previousCalls, dt, state?.batterySaver ?? false);
    if (typeof window !== 'undefined') (window as unknown as { __tfWorkshopArt?: unknown }).__tfWorkshopArt = { piece: this.socket.children.length, candidates: snaps.length, active: this.layer.count() }; // test/QA read-out
  }
  /** Before a building's meshes are disposed or replaced. */
  release(uid: string): void { const f = this.forges.get(uid); if (f) { f.art.dispose(); for (const o of f.socks) o.removeFromParent(); this.forges.delete(uid); } if (uid === this.pieceHost) { this.piece.clear(); this.socket.removeFromParent(); this.pieceHost = ''; } this.layer.release(uid); }
}
