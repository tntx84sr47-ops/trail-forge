/**
 * GFX-16 (ITEMS/GFX): applies gear-wear-model.ts to the worn gear groups (`gear:<id>`, made by gear-meshes.ts attach)
 * on one or more rigs — the hero and the companions who wear the same wardrobe (main.ts G179). Uses the GFX-15
 * per-mesh material copy + re-tint (held-look.ts applyCondition). A rebuilt gear group (new id or grade) is a new
 * object, so it is tinted afresh. 0 extra draws. Off with ?gearwear=0. QA readout: window.__tfGearWear.
 */
import type * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { applyCondition } from './held-look.ts';
import { gearConditions, gearKey, gearLook } from './gear-wear-model.ts';
import { GearWeather, fireNear, heroWeather, steamRate, underCover, type WeatherInput } from './gear-weather-model.ts';
import { underRoof } from '../world/drop-weather-model.ts';
import { grimeWorld, washFrom, workGrime } from './work-grime-model.ts';
import { coldness } from '@shared/combat/beast-breath.ts';
import { kickFx } from '../combat/kick-fx';
import { FolkBreath } from './folk-breath.ts';
import { snowUniform } from '../render/snowline.ts';
import { coverAt } from '../render/snowline-model.ts';
import { snowShare } from '../render/snowfall-model.ts';

export function gearWearOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('gearwear') !== '0';
}

/** GFX-48: rain soaks and mud dirties the worn gear (?gearweather=0 off). */
export function gearWeatherOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('gearweather') !== '0';
}

/**
 * GFX-48…56 weather input at one person's spot (the hero, or GFX-59 another family member): the weather, how much of it
 * is snow at their height, snow cover and frost under the feet, a fire near them, and a roof over them.
 */
export function spotWeatherInput(
  state: GameState,
  p: { x: number; y: number; z: number },
  walked: number,
  inWater: boolean,
  swimming: boolean,
): { input: WeatherInput; fire: boolean; sheltered: boolean } {
  const fire = !!fireNear(state.builds, p.x, p.z);
  // GFX-51: how much of the precipitation here is snow, and the snow cover under the feet (no rime: frost 0)
  const u = snowUniform.value;
  const share = snowShare(p.y + 1.2, u.x);
  const gy = kickFx.on ? kickFx.height(p.x, p.z) : p.y;
  const groundSnow = u.w > 0 ? coverAt(p.x, gy, p.z, 1, u.x, 0) : 0;
  const cold = coldness(u.x - p.y, u.y, state.weather); // GFX-53: the same cold the breath puffs use
  const input: WeatherInput = { weather: String(state.weather ?? 'clear'), walked, inWater, swimming, nearFire: fire, snowShare: share, groundSnow, cold };
  return { input, fire, sheltered: underRoof(state.builds, { x: p.x, y: gy, z: p.z }) };
}

export class GearWear {
  private on = gearWearOn();
  /** GFX-48: the outfit's wetness and mud (e2e: window.__tfGearWear.weather). */
  readonly weather = new GearWeather();
  private weatherOn = gearWeatherOn();
  private last = -1;
  private lastX = NaN;
  private lastZ = NaN;
  private steam = 0;
  private readonly breath = new FolkBreath();
  /** GFX-56 (e2e): a player's roof piece is over the hero. */
  sheltered = false;
  /** GFX-49 (e2e): a fire is within FIRE_R; steam puffs emitted so far. */
  nearFire = false;
  puffs = 0;
  /** e2e: per slot, the last key applied on the first rig and its first metal colour (−1 = no metal part). */
  readonly applied: Record<string, { key: string; metal: number; found: number; color: number }> = {};

  constructor() {
    if (this.on) (globalThis as { __tfGearWear?: GearWear }).__tfGearWear = this;
  }

  private sig = '';
  private tick = 0;

  /**
   * Once a frame. Walks the rigs only when the worn ids / wear bands change, or every 30th call (a gear group rebuilt by
   * a grade change is re-tinted within half a second), one walk per rig.
   */
  update(roots: ReadonlyArray<THREE.Object3D | undefined>, state: GameState): void {
    this.breath.step(roots, state); // GFX-50 breath in the cold (own ?folkbreath=0 switch)
    grimeWorld.state = state; // GFX-64: the gatherHit route reads who holds what
    heroWeather.w = this.on && this.weatherOn ? this.weather : null; // GFX-53: the held tool reads the same weather
    if (!this.on) return;
    if (this.weatherOn) this.stepWeather(state);
    const conds = gearConditions(state);
    const wk = (slot: string) => (this.weatherOn ? '|' + this.weather.key(slot) : '');
    const keys = new Map(conds.map((c) => [`gear:${c.id}`, { ...c, key: gearKey(c.id, c.cond) + wk(c.slot) }]));
    const sig = [...keys.values()].map((c) => c.key).join(',');
    if (sig === this.sig && ++this.tick % 30 !== 0) return;
    this.sig = sig;
    const seen: Record<string, { key: string; metal: number; found: number; color: number }> = {};
    for (const root of roots) {
      if (!root) continue;
      root.traverse((o) => {
        const c = keys.get(o.name);
        if (!c) return;
        const prev = this.applied[c.slot]?.key === c.key ? this.applied[c.slot] : undefined;
        const rec = (seen[c.slot] ??= { key: c.key, metal: prev?.metal ?? -1, found: 0, color: prev?.color ?? -1 });
        rec.found++;
        if (o.userData.gearWearKey === c.key) return;
        o.userData.gearWearKey = c.key;
        const m = applyCondition(o, this.weatherOn ? { ...gearLook(c.cond), ...this.weather.look(c.slot) } : gearLook(c.cond));
        if (m >= 0) rec.metal = m;
        // first mesh colour after the tint (e2e: cloth-only gear has no metal part)
        let first: THREE.Mesh | undefined;
        o.traverse((q) => { if (!first && (q as THREE.Mesh).isMesh) first = q as THREE.Mesh; });
        const fm = first?.material as THREE.MeshStandardMaterial | undefined;
        if (fm?.color) rec.color = fm.color.getHex();
      });
    }
    for (const k of Object.keys(this.applied)) delete this.applied[k];
    Object.assign(this.applied, seen);
  }

  /** GFX-48: one weather step from the clock, the weather and the hero's own walking (riding keeps boots clean). */
  private stepWeather(state: GameState): void {
    const now = typeof performance === 'undefined' ? Date.now() : performance.now();
    const dt = this.last < 0 ? 0 : (now - this.last) / 1000;
    this.last = now;
    const p = state.player.position;
    const riding = (state.horses ?? []).some((h) => h.mounted);
    const walked = Number.isFinite(this.lastX) && !riding ? Math.min(5, Math.hypot(p.x - this.lastX, p.z - this.lastZ)) : 0;
    this.lastX = p.x;
    this.lastZ = p.z;
    const spot = spotWeatherInput(state, p, walked, !!state.player.inWater, !!state.player.swimming);
    const { input } = spot;
    this.nearFire = spot.fire;
    const fire = spot.fire;
    this.sheltered = spot.sheltered; // GFX-56: a roof over the hero keeps rain and snow off
    this.weather.step(dt, this.sheltered ? underCover(input) : input);
    workGrime.step(state.activeId, dt, washFrom(input, this.sheltered)); // GFX-64: rain / water wash the work dirt off the tools
    // GFX-49: wet cloth steams by the fire: soft puffs off the shoulders (and off the boots when only they are wet)
    this.steam += dt * steamRate(this.weather.wet, this.weather.low, !!fire);
    while (this.steam >= 1) {
      this.steam -= 1;
      const top = this.weather.wet >= this.weather.low * 0.8;
      const a = Math.random() * Math.PI * 2;
      kickFx.emit('breath', p.x + Math.cos(a) * 0.22, p.y + (top ? 1.15 + Math.random() * 0.3 : 0.25), p.z + Math.sin(a) * 0.22, 1, 0.38);
      this.puffs++;
    }
  }
}
