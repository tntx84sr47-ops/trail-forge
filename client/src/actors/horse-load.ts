/**
 * GFX-12 (ITEMS/GFX): the horse carries its load (horse-load-model.ts). ONE merged vertex-colour mesh per loaded horse,
 * a child of the horse body group (so it rides, turns and scales with the horse), rebuilt only when the stash changes,
 * hidden beyond 40 m, no shadow casting. Off with ?load=0 (same switch as the hero's back load).
 * GFX-63: the load takes the weather at the horse (GearWeather stepped every HORSE_STEP_S from drop-weather's air: wet,
 * snow on the upward faces via the GFX-62 vertex pass, frost; a roof / a fire keeps it dry; soaked while its rider swims).
 */
import * as THREE from 'three';
import type { HorseState } from '@shared/types.ts';
import { wornOf } from '@shared/horse-gear-play.ts';
import { loadOn, mergePieces, snowLoad, weatherTint } from './carry-load.ts';
import { GearWeather } from './gear-weather-model.ts';
import { airAt, worldAir } from '../world/drop-weather.ts';
import { dropInput, seededWeather, SEED_MAX_S } from '../world/drop-weather-model.ts';
import { carriedKey, carriedLook, loadSnow } from './carried-weather.ts';
import { gearWeatherOn } from './gear-wear.ts';
import { horseLoadKey, horseLoadLayout, STRAP } from './horse-load-model.ts';

const ON = loadOn();
const FAR = 40;
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
const MESH = new WeakMap<THREE.Group, THREE.Mesh>();
const BY_ID = new Map<string, THREE.Mesh>();
const V = new THREE.Vector3();

/** Test / QA readout (`window.__tfHorseLoad`): pieces per horse id as last drawn; `forced` false hides all (A/B shots). */
export const horseLoadStats = {
  pieces: {} as Record<string, number>,
  /** GFX-63: per horse id, the applied weather key and snowed vertex count. */
  weather: {} as Record<string, { key: string; snowed: number; wet: number; snow: number }>,
  /** GFX-63 e2e: the GearWeather of a horse's load (to set its state directly), or null. */
  model(id: string): GearWeather | null {
    return (BY_ID.get(id)?.userData.weather as LoadWeather | undefined)?.w ?? null;
  },
  forced: null as false | null,
  /** World centre of a horse's bundle, whether it hangs on a horse rig, vertex count and visibility (e2e), or null. */
  where(id: string) {
    const mesh = BY_ID.get(id);
    if (!mesh?.parent) return null;
    const g = mesh.geometry;
    if (!g.getAttribute('position')) return { x: 0, y: 0, z: 0, onHorse: !!mesh.parent.userData.motionHead, verts: 0, visible: mesh.visible };
    g.computeBoundingBox();
    g.boundingBox!.getCenter(V);
    mesh.updateWorldMatrix(true, false);
    V.applyMatrix4(mesh.matrixWorld);
    return { x: V.x, y: V.y, z: V.z, onHorse: !!mesh.parent.userData.motionHead, verts: g.getAttribute('position').count, visible: mesh.visible };
  },
};
if (ON && typeof window !== 'undefined') (window as unknown as { __tfHorseLoad?: typeof horseLoadStats }).__tfHorseLoad = horseLoadStats;

/** Call once per drawn horse per frame. `distance` = metres from the camera focus. */
export function syncHorseLoad(m: THREE.Group, h: HorseState, distance: number): void {
  if (!ON) return;
  let mesh = MESH.get(m);
  const bag = (h as { bag?: { id: string; qty: number }[] }).bag;
  if (!mesh && !bag?.length) return;
  if (!mesh) {
    mesh = new THREE.Mesh(new THREE.BufferGeometry(), MAT);
    mesh.name = 'horse-load';
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    mesh.userData.key = '';
    m.add(mesh);
    MESH.set(m, mesh);
  }
  BY_ID.set(h.id, mesh);
  const saddlebags = !!wornOf(h).saddlebags;
  const key = horseLoadKey(bag, saddlebags);
  if (key !== mesh.userData.key) {
    mesh.userData.key = key;
    const pieces = horseLoadLayout(bag, saddlebags);
    mesh.geometry.dispose();
    mesh.geometry = mergePieces(pieces);
    horseLoadStats.pieces[h.id] = pieces.filter((p) => p.color !== STRAP).length; // goods only, not the straps
  }
  mesh.visible = (horseLoadStats.forced ?? true) && distance < FAR && (horseLoadStats.pieces[h.id] ?? 0) > 0;
  if (mesh.visible) loadWeather(mesh, h);
}

type LoadWeather = { w: GearWeather; last: number; key: string };
const HORSE_STEP_S = 0.5;
/** ?gearweather=0 (as for the outfit and the carried kit) or ?dropweather=0 (no air read) leave the load plain. */
const WEATHER_ON = gearWeatherOn();
const P = new THREE.Vector3();

/** GFX-63: steps the load's weather at the horse every HORSE_STEP_S and re-tints / re-snows it when the look changes. */
function loadWeather(mesh: THREE.Mesh, h: HorseState): void {
  if (!WEATHER_ON) return;
  const now = (typeof performance === 'undefined' ? Date.now() : performance.now()) / 1000;
  let lw = mesh.userData.weather as LoadWeather | undefined;
  if (lw && now - lw.last < HORSE_STEP_S && mesh.geometry.userData.snowStep !== undefined) return;
  mesh.getWorldPosition(P);
  const air = airAt(P.y);
  if (!air) return;
  const st = worldAir.state;
  const swims = !!(h.mounted && st?.player?.swimming);
  const input = dropInput({ x: P.x, y: P.y, z: P.z }, air, swims);
  // a load first seen in a storm is as soaked as if it had been out in it all along (as GFX-54 seeds ground items)
  if (!lw) mesh.userData.weather = lw = { w: seededWeather(SEED_MAX_S, input), last: now, key: '' };
  else lw.w.step(Math.min(1, now - lw.last), input);
  lw.last = now;
  const look = carriedLook(lw.w, 'back');
  const snowed = snowLoad(mesh.geometry, loadSnow(lw.w));
  const key = carriedKey(lw.w, 'back');
  if (key !== lw.key || !mesh.userData.heldBase) {
    lw.key = key;
    weatherTint(mesh, look);
  }
  horseLoadStats.weather[h.id] = { key, snowed, wet: Math.round(lw.w.wet * 100) / 100, snow: Math.round(lw.w.snow * 100) / 100 };
}
