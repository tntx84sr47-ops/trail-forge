/**
 * GFX-65 (ITEMS/GFX) «the cut shows on the node», pure (no three.js). GFX-21 scatters chips round a worked node; the node
 * itself only shrank. Now a tree being chopped shows a pale fresh-wood notch in its trunk on the side the chopper stands
 * (low on the trunk, as a felling notch is), wider and deeper as the work goes on, and a rock being mined shows pale fresh-broken
 * facets on the worked side, more of them with every blow. The side is taken from the hero's position when the node loses
 * hp near them; otherwise (another member's work, a node already worked when loaded) a stable side seeded by the node id.
 */
export type CutNode = { id: string; kind: string; x: number; z: number; hp: number; maxHp: number };

/** Height of the felling notch above the node's foot (m): low, where the trunk is still single (the GLB trees fork higher). */
export const CHOP_Y = 0.5;
/** Nodes farther than this from the player are not cut-dressed. */
export const CUT_NEAR = 30;
/** The hero counts as the one working a node within this distance (m). */
export const WORKER_R = 3.5;
/** Instance budgets: notches (one per tree) and rock facets (all rocks). */
export const NOTCH_MAX = 24;
export const FACET_MAX = 160;
/** Facets on a fully worked rock. */
export const FACETS_FULL = 9;
/** Work steps: the dressing changes only when a node crosses a step (no per-blow relayout churn). */
export const STEPS = 8;

/** Share of the node already worked, 0 … 1, quantised to STEPS (0 = untouched; dead nodes are not dressed). */
export function cutStep(n: Pick<CutNode, 'hp' | 'maxHp'>): number {
  if (!(n.maxHp > 0) || n.hp <= 0 || n.hp >= n.maxHp) return 0;
  return Math.max(1, Math.round((1 - n.hp / n.maxHp) * STEPS));
}

export function hashId(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A small seeded generator (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Which side each node is worked from (angle round the node, atan2(dx, dz) toward the worker). Remembers the first side
 * seen while the node loses hp near the hero; forgets it when the node is whole again (respawned) or gone.
 */
export class CutSides {
  private readonly hp = new Map<string, number>();
  readonly side = new Map<string, number>();

  step(nodes: readonly CutNode[], hero: { x: number; z: number }): void {
    const seen = new Set<string>();
    for (const n of nodes) {
      seen.add(n.id);
      const before = this.hp.get(n.id);
      this.hp.set(n.id, n.hp);
      if (n.hp >= n.maxHp || n.hp <= 0) {
        if (n.hp >= n.maxHp) this.side.delete(n.id);
        continue;
      }
      if (this.side.has(n.id)) continue;
      const dx = hero.x - n.x, dz = hero.z - n.z;
      if (before !== undefined && n.hp < before && Math.hypot(dx, dz) <= WORKER_R) this.side.set(n.id, Math.atan2(dx, dz));
    }
    for (const id of [...this.hp.keys()]) if (!seen.has(id)) {
      this.hp.delete(id);
      this.side.delete(id);
    }
  }

  /** The side of `n`: the one seen, else a stable one from the id. */
  of(n: Pick<CutNode, 'id'>): number {
    return this.side.get(n.id) ?? (hashId(n.id) / 4294967296) * Math.PI * 2;
  }
}

/** The notch at work share `share` (0 … 1): arc of the trunk it spans (rad), height (m), how dark its crease is. */
export function notchShape(share: number): { arc: number; h: number; depth: number } {
  const s = Math.max(0, Math.min(1, share));
  return { arc: 0.9 + 1.1 * s, h: 0.16 + 0.2 * s, depth: 0.35 + 0.65 * s };
}

/** The notch height on a trunk of radius `r` (m): 1.6 … 3 radii with the work, never above the model's `max`, at least 8 cm. */
export function notchHeight(max: number, r: number, share: number): number {
  return Math.max(0.08, Math.min(max, r * (1.6 + 1.4 * Math.max(0, Math.min(1, share)))));
}

export type Facet = { a: number; y: number; s: number; tone: number; spin: number };

/**
 * The fresh facets on a rock worked to `share`, on the side `side`: angle round the rock (±0.9 rad about the side),
 * height as a share of the rock's height (0.25 … 0.85), size (m, before the rock's scale), tone 0 … 1, spin about the
 * normal. Seeded by the node id: the first k of the full list, so a facet never moves as more appear.
 */
export function rockFacets(id: string, share: number, side: number): Facet[] {
  const n = Math.round(Math.max(0, Math.min(1, share)) * FACETS_FULL);
  const r = rng(hashId(id) ^ 0x9e3779b9);
  const out: Facet[] = [];
  for (let i = 0; i < FACETS_FULL; i++) {
    const f = { a: side + (r() - 0.5) * 1.8, y: 0.25 + r() * 0.6, s: 0.09 + r() * 0.1, tone: r(), spin: r() * Math.PI * 2 };
    if (i < n) out.push(f);
  }
  return out;
}

/** Fresh wood of the notch: the bright floor, the sloped face (lit … in shadow), the crease, the bark lip. */
export const NOTCH_COLORS = { floor: 0xf0deb4, face: 0xc9a571, shade: 0x8a6640, crease: 0x4e3520, lip: 0x4b3624 } as const;
/** Fresh-broken stone: paler than weathered rock (lichen and grime gone). */
export const FACET_COLORS = [0xd3d0c6, 0xc6c2b6, 0xdcd8cd, 0xbdb8ab] as const;

export function nodeCutOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('nodecut') !== '0';
}
