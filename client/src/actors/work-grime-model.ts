/**
 * GFX-64 (ITEMS/GFX) «tools get dirty from the work», pure (no three.js). Every real gather hit dirties the tool that made
 * it with what it worked: chopping → resin and bark, mining stone → pale stone dust, cutting fibre / grass → green juice,
 * scrap → dark metal dust. No stain from a carcass (family game). Rain washes it off over about a minute (not under a
 * roof), wading or swimming in seconds; otherwise it wears off slowly by itself. Per person and tool kind.
 */

/** What a hit on each resource kind leaves on the tool. */
export const WORK_DIRT: Readonly<Record<string, { color: number; per: number }>> = {
  tree: { color: 0x80603a, per: 0.1 }, // bark and amber resin
  stone: { color: 0xb9b3a7, per: 0.12 },
  fiber: { color: 0x56702f, per: 0.1 },
  scrap: { color: 0x4b4946, per: 0.1 },
};
/** Seconds to wash a fully dirty tool clean: in the rain, in the water, and by itself. */
export const WASH_RAIN_S = 60;
export const WASH_WATER_S = 4;
export const WEAR_OFF_S = 900;

export type Dirt = { k: number; color: number };

/** The wash conditions at the person: precipitation on them (not under a roof), and wading / swimming. */
export type WashInput = { raining: boolean; inWater: boolean };

function mix(a: number, b: number, t: number): number {
  const c = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (c(16) << 16) | (c(8) << 8) | c(0);
}

export class WorkGrime {
  /** person id → tool kind → dirt. */
  readonly by = new Map<string, Map<string, Dirt>>();
  hits = 0;

  /** One real gather hit by `pid` with `tool` on a resource `kind`. Returns false when nothing sticks. */
  hit(pid: string, tool: string | null | undefined, kind: string): boolean {
    const d = WORK_DIRT[kind];
    if (!pid || !tool || !d) return false;
    let m = this.by.get(pid);
    if (!m) this.by.set(pid, (m = new Map()));
    const cur = m.get(tool);
    if (!cur) m.set(tool, { k: d.per, color: d.color });
    else {
      // a new kind of work blends in by how much it adds
      const k = Math.min(1, cur.k + d.per);
      cur.color = mix(cur.color, d.color, d.per / k);
      cur.k = k;
    }
    this.hits++;
    return true;
  }

  /** Washes / wears off every tool of `pid` over `dt` seconds. */
  step(pid: string, dt: number, w: WashInput): void {
    const m = this.by.get(pid);
    if (!m || !(dt > 0)) return;
    const rate = (w.inWater ? 1 / WASH_WATER_S : 0) + (w.raining ? 1 / WASH_RAIN_S : 0) + 1 / WEAR_OFF_S;
    for (const [tool, d] of m) {
      d.k = Math.max(0, d.k - rate * Math.min(dt, 1));
      if (d.k <= 0) m.delete(tool);
    }
  }

  /** The dirt on `pid`'s `tool`, or null when clean. */
  of(pid: string, tool: string | null | undefined): Dirt | null {
    return (tool && this.by.get(pid)?.get(tool)) || null;
  }

  /** Quantised key (5 steps) for re-tinting only on a visible change; '' when clean. */
  key(pid: string, tool: string | null | undefined): string {
    const d = this.of(pid, tool);
    const q = d ? Math.round(d.k * 4) : 0;
    return q ? `w${q}${d!.color.toString(16)}` : '';
  }

  forget(pid: string): void {
    this.by.delete(pid);
  }
}

/** The wash conditions from a person's weather input: liquid rain on them (not snow, not under a roof), wading / swimming. */
export function washFrom(i: { weather: string; inWater: boolean; swimming: boolean; snowShare?: number }, sheltered: boolean): WashInput {
  const rain = (i.weather === 'rain' || i.weather === 'storm') && (i.snowShare ?? 0) < 0.5;
  return { raining: rain && !sheltered, inWater: i.inWater || i.swimming };
}

/** The game state the event route reads the hitter's tool from (set once a frame by GearWear.update). */
export const grimeWorld: { state: { activeId: string } | null } = { state: null };

/** The one shared instance (the event route, the hero, other members and the hung tools read it). */
export const workGrime = new WorkGrime();

export function workGrimeOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('workgrime') !== '0';
}
