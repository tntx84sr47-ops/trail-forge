import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { setGrassArt } from './gfx/grass-shape';
import { ForestAir, type AtmosphereTier, type AirKind } from './gfx/forest-air';
import { isNight } from './lantern-lights-pure.ts';
import { windU } from './wind.ts';

/** LEAD (owner 2026-12-10: "integrate everything ChatGPT made"): small live seats for ChatGPT's environment art modules, one URL switch each (default ON, =0 off).
 *   ?grassart=0   grass blades tapered + arched (gfx/grass-shape.ts, same triangle count)
 *   ?air=0        pollen / dust by day, fireflies at night around the hero (gfx/forest-air.ts, one point batch, none on Low / battery saver, hidden in rain) */
const flag = (k: string): boolean => typeof location === 'undefined' || new URLSearchParams(location.search).get(k) !== '0';
export const grassArtOn = (): boolean => flag('grassart');
export const airOn = (): boolean => flag('air');

export function applyGrassArt(grass: THREE.InstancedMesh): void {
  if (!grassArtOn()) return;
  try { setGrassArt(grass, true); } catch (e) { console.warn('grass art', String(e)); }
}

export class ForestAirLive {
  readonly air = new ForestAir(7);
  readonly stats = { visible: false, kind: 'pollen' as AirKind };
  private on = airOn();
  constructor(scene: THREE.Object3D) {
    scene.add(this.air.points);
    if (typeof window !== 'undefined') (window as unknown as { __tfAir?: unknown }).__tfAir = this.stats;
  }
  update(game: Game, t: number, pixelRatio: number, heightAt: (x: number, z: number) => number): void {
    const st = game.state;
    if (!this.on || st.batterySaver) { this.air.points.visible = false; this.stats.visible = false; return; }
    const night = isNight(st.timeOfDay) ? 1 : 0;
    const kind: AirKind = night ? 'fireflies' : 'pollen';
    const p = st.player.position;
    this.air.points.position.set(p.x, heightAt(p.x, p.z), p.z);
    this.air.update(t, st.quality as AtmosphereTier, kind, st.weather, windU.str.value, Math.atan2(windU.dir.value.y, windU.dir.value.x), pixelRatio, night);
    this.stats.visible = this.air.points.visible;
    this.stats.kind = kind;
  }
}

import { HabitatArtView } from './gfx/habitat-art-view';
import type { HabitatQuality, HabitatRegion, HabitatSample } from './gfx/habitat-art-data.mjs';
import { regionAt } from '@shared/world2-spawn.ts';
import { roadsideCtx } from './world2/roadside-mesh';
import { troddenAt } from './world2/trodden'; // ==== WORLD ==== W111

/** ?habitat=0 off. Region plants (bunchgrass, wildflowers, ferns, saplings, sedge, cattails, reeds, scrub, dune grass, lily pads; gfx/habitat-art-*.ts) scattered by
 *  region around the hero, rebuilt when the hero has moved 24 m or the quality changes. Visual only, no shadows, none on Low / battery saver. */
export const habitatOn = (): boolean => flag('habitat');
export class HabitatLive {
  readonly view = new HabitatArtView();
  readonly stats = this.view.stats;
  private on = habitatOn();
  private cx = 1e9;
  private cz = 1e9;
  private q = '';
  constructor(scene: THREE.Object3D) {
    this.view.root.name = 'habitat-live';
    scene.add(this.view.root);
    if (typeof window !== 'undefined') (window as unknown as { __tfHabitat?: unknown }).__tfHabitat = this.stats;
  }
  update(game: Game): void {
    const st = game.state;
    const quality = st.quality as HabitatQuality;
    const off = !this.on || st.batterySaver || quality === 'low';
    this.view.root.visible = !off;
    if (off) return;
    const p = st.player.position;
    if (Math.hypot(p.x - this.cx, p.z - this.cz) < 24 && this.q === quality) return;
    this.cx = p.x; this.cz = p.z; this.q = quality;
    const c = roadsideCtx(game);
    const waterY = c?.waterLevel ?? st.lake.y;
    const sample = (x: number, z: number): HabitatSample => {
      const y = game.heightAt(x, z);
      const slope = Math.hypot(game.heightAt(x + 1.5, z) - y, game.heightAt(x, z + 1.5) - y) / 1.5;
      return { y, waterY, slope, blocked: troddenAt(x, z) > 0.5 }; // ==== WORLD ==== W111 no tufts on v1 footpaths / desire lines
    };
    const r = regionAt(p.x, p.z);
    const region: HabitatRegion = r === 'wild' ? 'meadow' : r;
    this.view.rebuild(`${Math.round(p.x)}|${Math.round(p.z)}|${quality}`, { seed: st.seed, cx: p.x, cz: p.z, region, quality, sample });
  }
}
