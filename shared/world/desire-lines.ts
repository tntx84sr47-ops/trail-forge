/**
 * WORLD W110 DESIRE-LINES — the family's own paths. Where people (and horses) walk often, real grass wears into a
 * trodden line (a "desire line"), and it greens over again when left alone. A coarse wear grid round the camp (1 m cells)
 * gets wear for every metre a hero or a horse walks over it (spread a little sideways, like a walker's two feet); the
 * wear fades with a half-life of play time. The ground shader turns it into worn grass, then bare earth.
 * Pure (no three, no DOM): the client records what it sees and keeps the grid on the device (serialize / deserialize).
 * Visual only: nothing in the rules reads it, nothing in the save.
 */

export const DESIRE = {
  /** Grid cell (m) and half extent round the camp (m): 384 × 384 cells. */
  cellM: 1,
  half: 192,
  /** Wear per metre walked: on foot, a horse (hooves cut the turf harder). */
  footK: 1,
  hoofK: 1.6,
  /** Ignore moves shorter than this (standing about) or longer (a teleport / respawn) between two samples (m). */
  minMoveM: 0.3,
  jumpM: 8,
  /** Wear on one cell (a pass leaves ~0.7 on the cells under the line): worn grass shows from `showFrom` (~6 passes),
   *  bare earth at `full` (~35 passes); wear stops growing at `cap`. Faster than a real meadow, so a family session shows. */
  showFrom: 4,
  full: 24,
  cap: 40,
  /** Greening: wear halves every this many seconds of play (6 h). */
  halfLifeS: 6 * 3600,
} as const;

/** Spread of one deposit over the cells round it (centre and the 4 neighbours), summing to 1. */
const SIDE = 0.15;
const MID = 1 - 4 * SIDE;

export class WearGrid {
  readonly n: number;
  readonly data: Float32Array;
  /** world x / z of the grid's (0, 0) corner */
  readonly x0: number;
  readonly z0: number;
  /** cells changed since the last `takeDirty()` */
  private dirty = false;

  readonly cx: number;
  readonly cz: number;

  constructor(cx: number, cz: number, data?: Float32Array) {
    this.cx = cx;
    this.cz = cz;
    this.n = Math.round((2 * DESIRE.half) / DESIRE.cellM);
    this.data = data && data.length === this.n * this.n ? data : new Float32Array(this.n * this.n);
    this.x0 = cx - DESIRE.half;
    this.z0 = cz - DESIRE.half;
  }

  private cell(x: number, z: number): number {
    const i = Math.floor((x - this.x0) / DESIRE.cellM), j = Math.floor((z - this.z0) / DESIRE.cellM);
    return i < 1 || j < 1 || i >= this.n - 1 || j >= this.n - 1 ? -1 : j * this.n + i;
  }

  private put(k: number, w: number): void {
    const v = this.data[k]! + w;
    this.data[k] = v > DESIRE.cap ? DESIRE.cap : v;
  }

  /** Wear for a walk from (ax, az) to (bx, bz) with this tread (footK / hoofK). Returns the metres counted (0 = ignored). */
  walk(ax: number, az: number, bx: number, bz: number, k: number = DESIRE.footK): number {
    const d = Math.hypot(bx - ax, bz - az);
    if (d < DESIRE.minMoveM || d > DESIRE.jumpM) return 0;
    const steps = Math.max(1, Math.ceil(d / (DESIRE.cellM * 0.5)));
    const w = (d / steps) * k;
    for (let s = 0; s < steps; s++) {
      const f = (s + 0.5) / steps;
      const c = this.cell(ax + (bx - ax) * f, az + (bz - az) * f);
      if (c < 0) continue;
      this.put(c, w * MID);
      this.put(c - 1, w * SIDE);
      this.put(c + 1, w * SIDE);
      this.put(c - this.n, w * SIDE);
      this.put(c + this.n, w * SIDE);
    }
    this.dirty = true;
    return d;
  }

  /** Greening over `dtS` seconds of play. */
  decay(dtS: number): void {
    if (dtS <= 0) return;
    const f = Math.pow(0.5, dtS / DESIRE.halfLifeS);
    const a = this.data;
    let any = false;
    for (let i = 0; i < a.length; i++) {
      const v = a[i]!;
      if (v === 0) continue;
      const nv = v * f;
      a[i] = nv < 0.05 ? 0 : nv;
      any = true;
    }
    if (any) this.dirty = true;
  }

  /** How worn the ground at (x, z) looks: 0 = untouched … 1 = bare earth (showFrom..full mapped). */
  level(x: number, z: number): number {
    const c = this.cell(x, z);
    return c < 0 ? 0 : wornLevel(this.data[c]!);
  }

  /** Wear as bytes for the shader texture (0..255 = 0..cap). */
  toBytes(out: Uint8Array): Uint8Array {
    const a = this.data, s = 255 / DESIRE.cap;
    for (let i = 0; i < a.length; i++) out[i] = Math.min(255, Math.round(a[i]! * s));
    return out;
  }

  takeDirty(): boolean {
    const d = this.dirty;
    this.dirty = false;
    return d;
  }

  /** Cells with any wear (QA). */
  worn(): number {
    let n = 0;
    for (const v of this.data) if (v >= DESIRE.showFrom) n++;
    return n;
  }

  /** Compact text for the device store: zero runs and byte values (quantized to 1/4 pass), base36. */
  serialize(): string {
    const parts: string[] = [`${DESIRE.cellM}:${DESIRE.half}:${Math.round(this.cx)}:${Math.round(this.cz)}`];
    let zeros = 0;
    const flush = (): void => {
      if (zeros) parts.push(`.${zeros.toString(36)}`); // '.' (base36 digits include z)
      zeros = 0;
    };
    for (const v of this.data) {
      const q = Math.round(v * 4);
      if (q === 0) zeros++;
      else {
        flush();
        parts.push(q.toString(36));
      }
    }
    flush();
    return parts.join(',');
  }

  /** Back from `serialize` (null when it does not fit this camp / grid). */
  static deserialize(s: string, cx: number, cz: number): WearGrid | null {
    const parts = s.split(',');
    const [cell, half, x, z] = (parts[0] ?? '').split(':').map(Number);
    if (cell !== DESIRE.cellM || half !== DESIRE.half || x !== Math.round(cx) || z !== Math.round(cz)) return null;
    const g = new WearGrid(cx, cz);
    let k = 0;
    for (let i = 1; i < parts.length && k < g.data.length; i++) {
      const p = parts[i]!;
      if (p[0] === '.') k += parseInt(p.slice(1), 36);
      else g.data[k++] = Math.min(DESIRE.cap, parseInt(p, 36) / 4);
    }
    return k === g.data.length ? g : null;
  }
}

/** Passes → look: 0 below showFrom, 1 at full (smooth). */
export function wornLevel(w: number): number {
  const t = Math.max(0, Math.min(1, (w - DESIRE.showFrom) / (DESIRE.full - DESIRE.showFrom)));
  return t * t * (3 - 2 * t);
}

/** Who treads the ground this sample: members on foot (not riding), and every moving horse (ridden or led). */
export interface Walker { id: string; x: number; z: number; k: number }
export function walkersOf(st: {
  activeId: string;
  player: { position: { x: number; z: number }; inWater?: boolean };
  players?: Record<string, { id: string; online?: boolean }>;
  slices?: Record<string, { player?: { position: { x: number; z: number }; inWater?: boolean } }>;
  horses?: readonly { id: string; x: number; z: number; mounted: boolean }[];
}): Walker[] {
  const out: Walker[] = [];
  const riding = (st.horses ?? []).some((h) => h.mounted);
  if (!riding && !st.player.inWater) out.push({ id: `p:${st.activeId}`, x: st.player.position.x, z: st.player.position.z, k: DESIRE.footK });
  for (const m of Object.values(st.players ?? {})) {
    if (m.id === st.activeId || !m.online) continue;
    const p = st.slices?.[m.id]?.player;
    if (p && !p.inWater) out.push({ id: `p:${m.id}`, x: p.position.x, z: p.position.z, k: DESIRE.footK });
  }
  for (const h of st.horses ?? []) out.push({ id: `h:${h.id}`, x: h.x, z: h.z, k: DESIRE.hoofK });
  return out;
}
