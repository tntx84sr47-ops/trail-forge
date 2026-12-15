/**
 * WORLD W101 MAP-BREADCRUMBS (S-2b31e8d) — the way walked since leaving camp, for the big v1 family map: a crumb every
 * few metres while the player is out of camp, so a child who wandered off sees the way back. The trail starts fresh
 * when you are back at camp, and a jump (a ferry crossing, a new game, a map walk that teleports) starts a new piece
 * instead of a straight line across the map. Session-only (not in the save); pure, no three / i18n (root-testable).
 */
export const CRUMBS = {
  /** A crumb every this many metres walked. */
  stepM: 6,
  /** The oldest crumbs drop past this many (≈ 3 km of walking). */
  max: 500,
  /** Inside this distance of the camp the trail is cleared (you are home). */
  campR: 14,
  /** A step longer than this between samples is a jump: the trail breaks there. */
  jumpM: 60,
  /** Drawn crumb radius (px) and the alpha of the oldest / newest crumb. */
  dotPx: 2.2,
  alpha: [0.5, 1] as const,
} as const;

export interface Crumb { x: number; z: number; /** first crumb after a jump: not joined to the previous one */ brk?: true }
export interface CrumbTrail { key: string; crumbs: Crumb[] }

export const crumbTrail: CrumbTrail = { key: '', crumbs: [] };

/** Record the player's place (call a few times a second). `key` names the world: a new world clears the trail. */
export function recordCrumb(t: CrumbTrail, key: string, x: number, z: number, camp: { x: number; z: number }): void {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return;
  if (t.key !== key) { t.key = key; t.crumbs.length = 0; }
  if (Math.hypot(x - camp.x, z - camp.z) < CRUMBS.campR) { t.crumbs.length = 0; return; }
  const last = t.crumbs[t.crumbs.length - 1];
  if (!last) { t.crumbs.push({ x, z }); return; }
  const d = Math.hypot(x - last.x, z - last.z);
  if (d < CRUMBS.stepM) return;
  t.crumbs.push(d > CRUMBS.jumpM ? { x, z, brk: true } : { x, z });
  if (t.crumbs.length > CRUMBS.max) t.crumbs.splice(0, t.crumbs.length - CRUMBS.max);
}

/** The pieces of the trail (split at jumps), oldest first. */
export function crumbPieces(crumbs: readonly Crumb[]): Crumb[][] {
  const out: Crumb[][] = [];
  for (const c of crumbs) {
    if (c.brk || !out.length) out.push([]);
    out[out.length - 1]!.push(c);
  }
  return out;
}

/** Alpha of crumb i of n: older crumbs are fainter. */
export const crumbAlpha = (i: number, n: number): number => CRUMBS.alpha[0] + (CRUMBS.alpha[1] - CRUMBS.alpha[0]) * (n > 1 ? i / (n - 1) : 1);

/** Draw the trail: a dotted brown line through each piece plus a crumb dot at each point. Returns the crumbs drawn. */
export function drawCrumbs(
  ctx: CanvasRenderingContext2D,
  crumbs: readonly Crumb[],
  X: (x: number) => number,
  Z: (z: number) => number,
): number {
  if (!crumbs.length) return 0;
  ctx.save();
  ctx.strokeStyle = 'rgba(110,70,30,.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([2, 4]);
  for (const piece of crumbPieces(crumbs)) {
    if (piece.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(X(piece[0]!.x), Z(piece[0]!.z));
    for (const c of piece) ctx.lineTo(X(c.x), Z(c.z));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const n = crumbs.length;
  for (let i = 0; i < n; i++) {
    const c = crumbs[i]!;
    const a = crumbAlpha(i, n);
    ctx.beginPath();
    ctx.arc(X(c.x), Z(c.z), CRUMBS.dotPx, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(105,58,18,${a.toFixed(2)})`;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(255,246,225,${(a * 0.8).toFixed(2)})`; // a light rim: readable on dark woods and pale relief
    ctx.stroke();
  }
  ctx.restore();
  return n;
}
