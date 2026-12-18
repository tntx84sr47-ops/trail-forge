/**
 * GFX-48 (ITEMS/GFX) «weather on what you wear». The ground soaks in rain (render/wetness-model.ts) and the horse gets a wet
 * coat, but the hero's worn gear stayed dry and clean in a storm and after a muddy walk. Pure model (no three): how wet the
 * outfit is and how muddy the boots are, stepped once a frame from the weather and the hero's own movement.
 *  - wet: rain / storm soak the outfit in ~40 s; it dries in ~5 min after the rain (cloth holds water longer than the
 *    ground). Fog only dampens. Swimming soaks everything at once; wading soaks the boots and trousers (`low`).
 *  - mud: walking on foot over wet ground puts mud on the boots (~1 min of walking on soaked ground = fully muddy),
 *    half as much on the trousers. It dries and flakes off slowly (~10 min) on dry ground and washes off in water in ~3 s.
 *    Riding keeps the boots clean.
 * The tint (gear-wear.ts → held-look applyCondition) reads `look(slot)`: { wet, mud } in 0..1.
 * GFX-49 «drying by the campfire»: next to a burning campfire or furnace (`nearFire`) the outfit dries 6× faster
 * (~50 s instead of ~5 min), soaks only half as much in the rain, mud dries and flakes 3× faster, and the wet cloth steams
 * (`steamRate`: puffs per second for the shared particle pool, only while it is still wet).
 * GFX-51 «snow on what you wear»: above the snowline rain falls as snow (GFX-SNOWFALL `snowShare`). That share of the
 * precipitation settles on the hat, shoulders and bag instead of soaking them (white in ~1 min of snowfall, ~1.7 min in
 * plain 'rain'); walking on snow cover (GFX-SNOWLINE `coverAt`, the terrain's own rule) packs snow on the boots and trouser
 * hems (~30 m). Out of the snowfall the snow melts (~2 min; by a fire ~20 s), and melting snow wets what it lay on.
 * Wading washes the boots' snow off; swimming washes all of it.
 * GFX-53 «the tool in your hand in the weather»: `look('tool')` gives the held tool the outfit's wetness and part of its
 * snow, and in hard frost (COMBAT's beast-breath `coldness` ≥ ~0.6) bare metal grows a pale rime (`rime`, ~1.5 min to
 * full; melts in ~10 s by a fire, ~1 min in milder air). The rime shows on the held tool and on worn metal parts.
 */
import { rainWetTarget, wetApproach } from '../render/wetness-model.ts';

export type WeatherInput = {
  weather: string;
  /** Metres moved this step on foot (0 when riding). */
  walked: number;
  inWater: boolean;
  swimming: boolean;
  /** GFX-49: a burning campfire or furnace within FIRE_R. */
  nearFire?: boolean;
  /** GFX-51: share (0..1) of the precipitation at the hero's height that is snow (snowShare; 0 when it is dry). */
  snowShare?: number;
  /** GFX-51: snow cover (0..1) of the ground under the feet (coverAt without rime). */
  groundSnow?: number;
  /** GFX-53: how cold the air is (beast-breath coldness 0..1). */
  cold?: number;
};

/** GFX-49: how close (m) to a campfire or furnace its heat dries the outfit. */
export const FIRE_R = 3.2;
const FIRE_DRY = 6;
const FIRE_MUD = 3;
const SNOW_S = 60; // a storm of snow whitens the outfit in a minute (plain 'rain' ~1.7 min)
const BOOT_SNOW_PER_M = 1 / 30;
const MELT_S = 120;
const FIRE_MELT_S = 20;
/** Melting snow wets what it lay on: this much wetness per unit of snow melted. */
const MELT_WET = 0.9;
const RIME_FROM = 0.6;
const RIME_S = 90;
const RIME_OFF_S = 60;
const RIME_FIRE_S = 10;

/**
 * GFX-55/56: the input under cover (a roof over the spot): no rain or snow reaches it (fog still creeps in), so wet things
 * start to dry and snow melts; the frost is milder. Pure.
 */
export function underCover(i: WeatherInput): WeatherInput {
  const weather = i.weather === 'rain' || i.weather === 'storm' ? 'clear' : i.weather;
  return { ...i, weather, snowShare: 0, cold: (i.cold ?? 0) * 0.8 };
}

/** GFX-53: the hero's live gear weather, shared with the held tool (set by gear-wear.ts; null when off). */
export const heroWeather: { w: GearWeather | null } = { w: null };

/** GFX-49: the nearest burning fire (campfire / furnace) within FIRE_R of (x, z), or null. Pure. */
export function fireNear(builds: readonly { id: string; x: number; z: number }[] | undefined, x: number, z: number): { x: number; z: number } | null {
  let best: { x: number; z: number } | null = null;
  let bd = FIRE_R;
  for (const b of builds ?? []) {
    if (b.id !== 'campfire' && b.id !== 'furnace') continue;
    const d = Math.hypot(b.x - x, b.z - z);
    if (d <= bd) { bd = d; best = b; }
  }
  return best;
}

/** GFX-49: steam puffs per second rising off wet gear by a fire (0 away from a fire or once nearly dry). */
export function steamRate(wet: number, low: number, nearFire: boolean): number {
  if (!nearFire) return 0;
  const w = Math.max(wet, low * 0.8);
  return w < 0.08 ? 0 : 0.8 + w * 2.4;
}

const SOAK_S = 40;
const DRY_S = 300;
const MUD_PER_M = 1 / 80; // ~80 m of walking on soaked ground (about a minute) = fully muddy
const MUD_DRY_S = 600;
const WASH_S = 3;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export class GearWeather {
  /** Outfit wetness (head, chest, hands, bag). */
  wet = 0;
  /** Boots and trousers wetness (wading counts too). */
  low = 0;
  /** Mud on the boots (trousers get half). */
  mud = 0;
  /** The ground's own wetness, the same curve the terrain uses. */
  ground = 0;
  /** GFX-51: snow on the hat, shoulders and bag. */
  snow = 0;
  /** GFX-51: snow packed on the boots (trouser hems get part of it). */
  bootSnow = 0;
  /** GFX-53: hoar frost on bare metal (held tool, buckles). */
  rime = 0;

  step(dt: number, i: WeatherInput): void {
    if (!(dt > 0)) return;
    const d = Math.min(dt, 1);
    const fire = !!i.nearFire;
    const share = i.weather === 'rain' || i.weather === 'storm' ? clamp(i.snowShare ?? 0) : 0;
    // the snow share of the precipitation settles as snow instead of soaking (by a fire it melts as it lands)
    const target = Math.min(1, rainWetTarget(i.weather) * (i.weather === 'fog' ? 0.6 : 1.1) * (fire ? 0.5 : 1) * (1 - share));
    this.ground = wetApproach(this.ground, rainWetTarget(i.weather), d);
    const toward = (v: number, t: number) => (t > v ? Math.min(t, v + d / SOAK_S) : Math.max(t, v - (d * (fire ? FIRE_DRY : 1)) / DRY_S));
    this.wet = i.swimming ? 1 : toward(this.wet, target);
    this.low = i.swimming || i.inWater ? 1 : toward(this.low, Math.max(target, 0));
    if (i.inWater || i.swimming) this.mud = Math.max(0, this.mud - d / WASH_S);
    else {
      const add = i.walked * MUD_PER_M * clamp((this.ground - 0.25) / 0.6);
      this.mud = clamp(this.mud + add - (this.ground < 0.25 || fire ? (d * (fire ? FIRE_MUD : 1)) / MUD_DRY_S : 0));
    }
    this.stepSnow(d, i, share, fire);
    // GFX-53: rime grows on cold metal in hard frost, melts by a fire or in milder air
    const want = fire || i.swimming ? 0 : clamp(((i.cold ?? 0) - RIME_FROM) / (1 - RIME_FROM) / 0.6);
    this.rime = want > this.rime ? Math.min(want, this.rime + d / RIME_S) : Math.max(want, this.rime - d / (fire ? RIME_FIRE_S : RIME_OFF_S));
  }

  /** GFX-51: snow settles, packs on the boots, melts into wetness. */
  private stepSnow(d: number, i: WeatherInput, share: number, fire: boolean): void {
    const melt = d / (fire ? FIRE_MELT_S : MELT_S);
    const falling = share > 0.3 && !fire;
    if (i.swimming) {
      this.snow = 0;
      this.bootSnow = 0;
      return;
    }
    if (falling) this.snow = clamp(this.snow + (d * share * (i.weather === 'storm' ? 1 : 0.6)) / SNOW_S);
    else if (this.snow > 0) {
      const m = Math.min(this.snow, melt);
      this.snow -= m;
      this.wet = clamp(this.wet + m * MELT_WET);
    }
    const cover = clamp(i.groundSnow ?? 0);
    if (i.inWater) this.bootSnow = Math.max(0, this.bootSnow - d / WASH_S);
    else if (cover > 0.3 && !fire) this.bootSnow = clamp(this.bootSnow + i.walked * BOOT_SNOW_PER_M * cover);
    else if (this.bootSnow > 0) {
      const m = Math.min(this.bootSnow, melt);
      this.bootSnow -= m;
      this.low = clamp(this.low + m * MELT_WET);
    }
  }

  /** The weather look of one worn slot. */
  look(slot: string): { wet: number; mud: number; snow: number; rime: number } {
    const rime = this.rime;
    if (slot === 'feet') return { wet: this.low, mud: this.mud, snow: this.bootSnow, rime };
    if (slot === 'legs') return { wet: this.low, mud: this.mud * 0.5, snow: Math.max(this.bootSnow * 0.5, this.snow * 0.3), rime };
    // GFX-53: the held tool: as wet as the outfit, some snow on the head of the tool
    const top = slot === 'head' ? 1 : slot === 'chest' ? 0.8 : slot === 'hands' ? 0.35 : slot === 'tool' ? 0.5 : 0.6;
    return { wet: this.wet, mud: 0, snow: this.snow * top, rime };
  }

  /** Quantised (5 steps each) so materials are re-tinted only when the look really changes. */
  key(slot: string): string {
    const l = this.look(slot);
    const sn = Math.round(l.snow * 4), ri = Math.round(l.rime * 4);
    // GFX-51/53: snow / rime parts only while there is some (older keys stay as they were)
    return `${Math.round(l.wet * 4)}${Math.round(l.mud * 4)}${sn ? `s${sn}` : ''}${ri ? `r${ri}` : ''}`;
  }
}
