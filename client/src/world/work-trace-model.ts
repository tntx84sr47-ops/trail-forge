/**
 * GFX-21 (ITEMS/GFX): work leaves a trace. A tree you chop scatters pale wood chips around its foot, a rock you break
 * leaves flakes and grit, a scrap heap you pick through sheds bent shavings, and cut grass leaves stems — more with every
 * blow, so a half-worked node looks half-worked and a cleared spot looks worked. Pure model, without three: what
 * debris a node kind leaves, how many pieces for the share of work done, and a fixed per-node layout (seeded by the node
 * id), so the same node always looks the same on every client.
 */
export type TraceShape = 'chip' | 'flake' | 'stem';
export type TracePiece = { shape: TraceShape; color: number; x: number; z: number; ry: number; tilt: number; s: number };
export type TraceNode = { id: string; kind: string; x: number; z: number; hp: number; maxHp: number };

/** What each gatherable leaves; carcass and unknown kinds leave nothing (no gore anywhere). */
export const TRACE_KIND: Record<string, { shape: TraceShape; colors: number[]; r0: number; r1: number } | undefined> = {
  tree: { shape: 'chip', colors: [0xe2c79a, 0xd4b07a, 0xc89b62, 0xb98a55], r0: 0.45, r1: 1.5 },
  stone: { shape: 'flake', colors: [0x9a9a94, 0x86867f, 0xb0aea6, 0x74736c], r0: 0.55, r1: 1.4 },
  scrap: { shape: 'flake', colors: [0x6f7378, 0x8a6a4e, 0x5d6166, 0x9b7a5a], r0: 0.5, r1: 1.3 },
  fiber: { shape: 'stem', colors: [0xa7b35a, 0x8f9c45, 0xc2b86a, 0x7d8a3c], r0: 0.2, r1: 0.8 },
};

/** Pieces around a fully worked (cleared) node. */
export const TRACE_MAX = 14;
/** Only nodes this close to the player get debris. */
export const TRACE_NEAR = 35;
/** Hard cap over all nodes (instance budget per shape). */
export const TRACE_BUDGET = 420;

/** Share of the node already worked: 0 untouched … 1 cleared (hp ≤ 0). */
export function workShare(n: Pick<TraceNode, 'hp' | 'maxHp'>): number {
  if (!(n.maxHp > 0)) return 0;
  if (n.hp <= 0) return 1;
  return Math.min(1, Math.max(0, 1 - n.hp / n.maxHp));
}

/** Pieces for a share of work: none untouched, at least 2 after the first blow, TRACE_MAX when cleared. */
export function traceCount(share: number): number {
  if (!(share > 0)) return 0;
  return Math.max(2, Math.min(TRACE_MAX, Math.round(Math.sqrt(share) * TRACE_MAX)));
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/**
 * The first `count` pieces of a node's debris, relative to its centre. The layout is fixed per node id: more work only
 * adds pieces, it never moves the ones already lying there. Chips fly mostly to one side (the side it was cut from).
 */
export function tracePieces(n: Pick<TraceNode, 'id' | 'kind'>, count: number): TracePiece[] {
  const k = TRACE_KIND[n.kind];
  if (!k || count <= 0) return [];
  const r = rng(hash(n.id));
  const side = r() * Math.PI * 2;
  const out: TracePiece[] = [];
  for (let i = 0; i < Math.min(count, TRACE_MAX); i++) {
    const spread = k.shape === 'chip' ? 1.6 : Math.PI;
    const a = side + (r() - 0.5) * 2 * spread;
    const d = k.r0 + (k.r1 - k.r0) * Math.sqrt(r());
    out.push({
      shape: k.shape,
      color: k.colors[Math.floor(r() * k.colors.length)]!,
      x: Math.cos(a) * d,
      z: Math.sin(a) * d,
      ry: r() * Math.PI * 2,
      tilt: (r() - 0.5) * 0.5,
      s: 0.7 + r() * 0.6,
    });
  }
  return out;
}

/** Nodes that get debris now: worked, a known kind, near the player, nearest first, within the budget. */
export function traceLayout(nodes: readonly TraceNode[], px: number, pz: number): { node: TraceNode; pieces: TracePiece[] }[] {
  const near = nodes
    .filter((n) => TRACE_KIND[n.kind] && workShare(n) > 0)
    .map((n) => ({ n, d: Math.hypot(n.x - px, n.z - pz) }))
    .filter((o) => o.d <= TRACE_NEAR)
    .sort((a, b) => a.d - b.d);
  const out: { node: TraceNode; pieces: TracePiece[] }[] = [];
  const used: Record<TraceShape, number> = { chip: 0, flake: 0, stem: 0 };
  for (const { n } of near) {
    const pieces = tracePieces(n, traceCount(workShare(n)));
    const shape = TRACE_KIND[n.kind]!.shape;
    if (used[shape] + pieces.length > TRACE_BUDGET) continue;
    used[shape] += pieces.length;
    out.push({ node: n, pieces });
  }
  return out;
}

/** Changes when what is drawn changes (a blow, a respawn, a node coming into range). */
export function traceKey(layout: readonly { node: TraceNode; pieces: TracePiece[] }[]): string {
  return layout.map((o) => `${o.node.id}:${o.pieces.length}`).join('|');
}
