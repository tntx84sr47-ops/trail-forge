import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { regionAt } from '@shared/world/regions.ts';
import { HabitatArtView } from './gfx/habitat-art-view';
import { habitatQuality, habitatRegion, keepClear, liveSample, needsRebuild, PATCH_RADIUS } from './habitat-live-model';

/** LEAD ART-INT-5: ChatGPT's living-biome plants (grass tufts, flowers, ferns, reeds, cattails, saplings, lily pads…) on the live ground around the hero.
 *  ?habitat=0 switches it off. Off on Low tier and battery saver. One InstancedMesh per plant kind, rebuilt only when the hero walked 7 m or the ground / builds changed. */
const on = (): boolean => typeof location === 'undefined' || new URLSearchParams(location.search).get('habitat') !== '0';

export class HabitatLive {
  readonly view = new HabitatArtView();
  readonly stats = { on: on(), shown: false, region: 'meadow', instances: 0, rebuilds: 0, rebuildMs: 0 };
  private last: { x: number; z: number; key: string } | null = null;
  private enabled = on();
  private gate = '';
  constructor(scene: THREE.Object3D) {
    scene.add(this.view.root);
    this.view.root.visible = false;
    if (typeof window !== 'undefined') (window as unknown as { __tfHabitat?: unknown }).__tfHabitat = this.stats;
  }
  update(game: Game): void {
    const st = game.state;
    const q = this.enabled ? habitatQuality(st.quality, !!st.batterySaver) : null;
    if (!q) {
      this.view.root.visible = false;
      this.stats.shown = false;
      return;
    }
    const p = st.player.position;
    // cheap gate: the key (region lookup, string) is only worth building when the hero moved a little or something visible changed
    if (this.last && this.gate === `${q}|${(st.builds ?? []).length}|${st.villages.length}|${st.terrainDelta?.rev ?? 0}` && Math.hypot(p.x - this.last.x, p.z - this.last.z) < 3) {
      this.view.root.visible = true;
      this.stats.shown = true;
      return;
    }
    this.gate = `${q}|${(st.builds ?? []).length}|${st.villages.length}|${st.terrainDelta?.rev ?? 0}`;
    const region = habitatRegion(regionAt(p.x, p.z).id);
    const key = `${st.seed}|${st.mapId}|${q}|${region}|${(st.builds ?? []).length}|${st.villages.length}|${st.terrainDelta?.rev ?? 0}`;
    if (needsRebuild(this.last, p.x, p.z, key)) {
      this.last = { x: p.x, z: p.z, key };
      // the view skips a rebuild when its key is unchanged, so the key carries the centre (rounded: the grid is world-anchored)
      this.view.rebuild(`${key}|${Math.round(p.x)}|${Math.round(p.z)}`, {
        seed: Number(st.seed) || 1,
        cx: p.x,
        cz: p.z,
        region,
        quality: q,
        radius: PATCH_RADIUS,
        sample: liveSample(game.heightAt, game.waterLevel, keepClear(st.builds, st.villages)),
      });
      Object.assign(this.stats, { region, instances: this.view.stats.instances, rebuilds: this.view.stats.rebuilds, rebuildMs: this.view.stats.rebuildMs });
    }
    this.view.root.visible = true;
    this.stats.shown = true;
  }
}
