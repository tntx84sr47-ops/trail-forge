/**
 * GFX-54 (ITEMS/GFX): the three-side of drop-weather-model.ts. Once a frame drops.ts hands over its pile views; each
 * pile that lies as its own art (GFX-19 `userData.look`: a tool, a piece of gear, goods, tack, arrows) keeps a
 * GearWeather stepped every DROP_STEP_S with the weather at its spot, and is re-tinted through the GFX-15 applyCondition
 * only when its quantised look key changes. The plain wood / stone / fiber piles and the old cube are left as they are.
 * 0 new draws, no new materials beyond applyCondition's own per-pile copies. Off with ?dropweather=0.
 * QA readout: window.__tfDropWeather.
 */
import type * as THREE from 'three';
import type { GameState, GroundDrop } from '@shared/types.ts';
import { coldness } from '@shared/combat/beast-breath.ts';
import type { GearWeather } from '../actors/gear-weather-model.ts';
import { applyCondition } from '../actors/held-look.ts';
import type { ToolLook } from '../actors/held-look-model.ts';
import { snowUniform } from '../render/snowline.ts';
import { snowShare } from '../render/snowfall-model.ts';
import { DROP_STEP_S, SEED_MAX_S, dropInput, dropWeatherKey, lookWithWeather, seededWeather, type DropAir, type DropSpot } from './drop-weather-model.ts';

export function dropWeatherOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('dropweather') !== '0';
}
export const DROP_WEATHER_ON = dropWeatherOn();
const ON = DROP_WEATHER_ON;

type Held = { w: GearWeather; key: string; metal: number };
let last = NaN;
let acc = 0;
const live = new Map<string, Held>();

/** GFX-63: the last state the drop step saw (read-only), so draw code without a state (horse loads) can read the air. */
export const worldAir: { state: GameState | null } = { state: null };

/** GFX-63: the air at height y from the last seen state, or null before the first frame / with ?gearweather=0. */
export function airAt(y: number): DropAir | null {
  return ON && worldAir.state ? air(worldAir.state, y) : null;
}

function air(state: GameState, y: number): DropAir {
  const u = snowUniform.value;
  const weather = String(state.weather ?? 'clear');
  return { weather, snowShare: snowShare(y + 0.3, u.x), cold: coldness(u.x - y, u.y, weather), builds: state.builds };
}

/**
 * Once a frame from DropRender.update, after the views are placed. Steps every lying item's weather and re-tints the
 * ones whose look changed; forgets the ones that are gone.
 */
export function stepDropWeather(views: ReadonlyMap<string, THREE.Group>, list: readonly GroundDrop[], state: GameState, time: number): void {
  if (!ON) return;
  worldAir.state = state;
  const dt = Number.isFinite(last) ? Math.max(0, Math.min(1, time - last)) : 0;
  last = time;
  acc += dt;
  const due = acc >= DROP_STEP_S; // a new pile is caught up at once; the rest step every DROP_STEP_S
  const step = acc;
  if (due) acc = 0;
  const seen = new Set<string>();
  for (const d of list) {
    const v = views.get(d.id);
    const look = v?.userData.look as THREE.Object3D | undefined;
    if (!v || !look) continue;
    seen.add(d.id);
    let h = live.get(d.id);
    if (h && !due) continue;
    const wd = d as typeof d & { float?: boolean; sunk?: boolean };
    const input = dropInput(v.position, air(state, v.position.y), !!(wd.float || wd.sunk));
    if (!h) {
      h = { w: seededWeather(d.t, input), key: '', metal: -1 };
      live.set(d.id, h);
    } else h.w.step(step, input);
    const key = dropWeatherKey(h.w);
    if (key === h.key) continue;
    h.key = key;
    h.metal = applyCondition(look, lookWithWeather(look.userData.baseLook as ToolLook | undefined, h.w));
  }
  if (due) for (const id of [...live.keys()]) if (!seen.has(id)) live.delete(id);
}

if (ON && typeof window !== 'undefined')
  (window as unknown as { __tfDropWeather?: unknown }).__tfDropWeather = {
    /** id → { key, wet, snow, rime, metal (first metal colour or −1) }. */
    list: () => [...live].map(([id, h]) => ({ id, key: h.key, wet: h.w.wet, snow: h.w.snow, rime: h.w.rime, metal: h.metal })),
    /** e2e: set a pile's weather directly (soaking and snowing take a minute or more of game time). */
    set: (id: string, v: Partial<Pick<GearWeather, 'wet' | 'snow' | 'rime'>>) => { const h = live.get(id); if (h) Object.assign(h.w, v); return !!h; },
  };

/**
 * GFX-55: re-tint every part under `root` that carries `userData.baseLook` (a tool's or a gear piece's wear look, or
 * null for a plain wooden frame / cloth dummy) with the weather on top. Returns the first metal colour (or −1).
 */
export function tintWeather(root: THREE.Object3D, w: GearWeather): number {
  let metal = -1;
  root.traverse((o) => {
    if (!('baseLook' in o.userData)) return;
    const m = applyCondition(o, lookWithWeather(o.userData.baseLook as ToolLook | null, w));
    if (metal < 0 && m >= 0) metal = m;
  });
  return metal;
}

/**
 * GFX-55: the weather of one fixed display outside (the GFX-37 tool rack, the GFX-38 armour stand): one GearWeather for
 * the spot, caught up SEED_MAX_S when the display moves to another crate (it has stood there a while), stepped by the
 * clock, re-tinted only when the quantised key changes or the display was rebuilt (`fresh`).
 */
export class SpotWeather {
  w: GearWeather | null = null;
  key = '';
  metal = -1;
  private id = '';
  private last = NaN;

  step(id: string | null, root: THREE.Object3D, at: DropSpot | null, state: GameState, now: number, fresh: boolean): void {
    if (!ON) return;
    if (!id || !at) {
      this.w = null;
      this.id = '';
      return;
    }
    const input = dropInput(at, air(state, at.y));
    const dt = Number.isFinite(this.last) ? Math.max(0, Math.min(1, now - this.last)) : 0;
    this.last = now;
    if (!this.w || id !== this.id) {
      this.w = seededWeather(SEED_MAX_S, input);
      this.id = id;
      this.key = '';
    } else this.w.step(dt, input);
    const key = dropWeatherKey(this.w);
    if (key === this.key && !fresh) return;
    this.key = key;
    this.metal = tintWeather(root, this.w);
  }
}
