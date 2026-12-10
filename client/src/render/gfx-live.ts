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
