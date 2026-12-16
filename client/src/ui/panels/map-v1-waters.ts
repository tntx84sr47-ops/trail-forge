/**
 * WORLD W118 V1-MAP-WATERS: the brook, its ponds, the footpaths and the places to cross, drawn on the family (v1) map
 * and its close-up. Once per base (map-v2.ts caches it), on top of the relief and under the village / camp labels.
 * Paths are dashed tan lines (side paths thinner); the brook is blue, thin at its spring and widening to its mouth;
 * stepping stones are a row of pale dots across it, a fallen trunk is a small brown log.
 */
import type { Game } from '@shared/index.ts';
import { brookLinePx, v1MapWaters, type MapCrossing } from '@shared/world/v1-map-waters.ts';

/** QA (e2e): what the last base drew. */
export const mapV1Waters = { brooks: 0, paths: 0, ponds: 0, stones: 0, logs: 0, label: '', draws: 0, crossings: [] as { kind: string; x: number; z: number }[], mini: 0 };
(globalThis as unknown as { __tfMapWaters?: unknown }).__tfMapWaters = mapV1Waters;

const BROOK = '#3b82c4';
const BROOK_EDGE = 'rgba(22,58,96,.55)';
const POND = 'rgba(64,138,200,.92)';
const PATH = '#e2c48c';
const PATH_EDGE = 'rgba(70,48,20,.55)';

export function drawV1Waters(
  ctx: CanvasRenderingContext2D,
  g: Game,
  X: (x: number) => number,
  Z: (z: number) => number,
  k: number,
  side: number,
  brookLabel = '',
): void {
  const w = v1MapWaters(g.state, g.heightAt, g.waterLevel);
  const fs = Math.max(10, Math.round(side / 40));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // footpaths: a dark under-stroke so the tan dashes read on pale meadow and on dark wood alike
  for (const p of w.paths) {
    if (p.pts.length < 2) continue;
    const lw = Math.max(p.main ? 2.2 : 1.6, p.width * k);
    ctx.beginPath();
    ctx.moveTo(X(p.pts[0]!.x), Z(p.pts[0]!.z));
    for (const q of p.pts) ctx.lineTo(X(q.x), Z(q.z));
    const dash = Math.max(4, lw * 2.4);
    ctx.setLineDash([dash, dash * (p.main ? 0.7 : 1)]);
    ctx.lineWidth = lw + 1.6;
    ctx.strokeStyle = PATH_EDGE;
    ctx.stroke();
    ctx.lineWidth = lw;
    ctx.strokeStyle = PATH;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  let ponds = 0;
  for (const b of w.brooks) {
    // ponds: the flooded grid cells, slightly grown so neighbours merge into one sheet of water
    for (const p of b.ponds) {
      ctx.fillStyle = POND;
      const s = p.cell * k * 1.15;
      for (const c of p.cells) ctx.fillRect(X(c.x) - s / 2, Z(c.z) - s / 2, s, s);
      ponds++;
    }
    // the brook: a dark rim, then the water, segment by segment so it widens downstream
    for (const pass of [0, 1]) {
      for (let i = 1; i < b.pts.length; i++) {
        const a = b.pts[i - 1]!, c = b.pts[i]!;
        const lw = brookLinePx(c, k);
        ctx.beginPath();
        ctx.moveTo(X(a.x), Z(a.z));
        ctx.lineTo(X(c.x), Z(c.z));
        ctx.lineWidth = pass ? lw : lw + 1.4;
        ctx.strokeStyle = pass ? BROOK : BROOK_EDGE;
        ctx.stroke();
      }
    }
    // the spring: a small pale ring
    const sx = X(b.spring.x), sz = Z(b.spring.z);
    ctx.beginPath();
    ctx.arc(sx, sz, Math.max(2.6, fs * 0.28), 0, Math.PI * 2);
    ctx.fillStyle = BROOK;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(235,248,255,.95)';
    ctx.stroke();
  }
  let stones = 0, logs = 0;
  for (const c of w.crossings) {
    if (c.kind === 'stones') stones++;
    else logs++;
    drawCrossing(ctx, c, X, Z, k, fs);
  }
  // one name for the brook, beside the middle of its course (kids read the map by names)
  let label = '';
  const main = w.brooks.reduce<(typeof w.brooks)[number] | null>((m, b) => (!m || b.pts.length > m.pts.length ? b : m), null);
  if (brookLabel && main && main.pts.length > 4) {
    const m = main.pts[Math.floor(main.pts.length * 0.45)]!;
    const n = main.pts[Math.min(main.pts.length - 1, Math.floor(main.pts.length * 0.45) + 2)]!;
    let ang = Math.atan2(Z(n.z) - Z(m.z), X(n.x) - X(m.x));
    if (ang > Math.PI / 2) ang -= Math.PI;
    if (ang < -Math.PI / 2) ang += Math.PI;
    const off = brookLinePx(m, k) / 2 + fs * 0.75;
    ctx.save();
    ctx.translate(X(m.x) + Math.sin(ang) * -off, Z(m.z) + Math.cos(ang) * off);
    ctx.rotate(ang);
    ctx.font = `italic 600 ${fs}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(240,248,255,.85)';
    ctx.strokeText(brookLabel, 0, 0);
    ctx.fillStyle = '#1d4f86';
    ctx.fillText(brookLabel, 0, 0);
    ctx.restore();
    label = brookLabel;
  }
  ctx.restore();
  Object.assign(mapV1Waters, { brooks: w.brooks.length, paths: w.paths.length, ponds, stones, logs, label, draws: mapV1Waters.draws + 1, crossings: w.crossings.map((c) => ({ kind: c.kind, x: c.x, z: c.z })) });
}

/**
 * W118b: the same brook, ponds and footpaths on the round HUD minimap tile (4 m per tile pixel, drawn dim like the rest
 * of the disc): plain thin lines, no dashes, names or crossing marks at that size. Returns the lines drawn.
 */
export function drawV1WatersMini(ctx: CanvasRenderingContext2D, g: Game, X: (x: number) => number, Z: (z: number) => number, k: number): number {
  const w = v1MapWaters(g.state, g.heightAt, g.waterLevel);
  let n = 0;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.9;
  for (const p of w.paths) {
    if (p.pts.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(X(p.pts[0]!.x), Z(p.pts[0]!.z));
    for (const q of p.pts) ctx.lineTo(X(q.x), Z(q.z));
    ctx.lineWidth = p.main ? 1.4 : 1.1;
    ctx.strokeStyle = 'rgb(176,140,92)'; // the v2 trail colour of the minimap (MAP-REAL-4)
    ctx.stroke();
    n++;
  }
  for (const b of w.brooks) {
    for (const p of b.ponds) {
      ctx.fillStyle = 'rgb(70,140,176)';
      const s = Math.max(1, p.cell * k * 1.15);
      for (const c of p.cells) ctx.fillRect(X(c.x) - s / 2, Z(c.z) - s / 2, s, s);
    }
    for (let i = 1; i < b.pts.length; i++) {
      const a = b.pts[i - 1]!, c = b.pts[i]!;
      ctx.beginPath();
      ctx.moveTo(X(a.x), Z(a.z));
      ctx.lineTo(X(c.x), Z(c.z));
      ctx.lineWidth = Math.max(c.w * k, 1.3 + 0.7 * c.t);
      ctx.strokeStyle = 'rgb(70,140,176)'; // the v2 river colour of the minimap
      ctx.stroke();
    }
    n++;
  }
  ctx.restore();
  mapV1Waters.mini = n;
  return n;
}

function drawCrossing(ctx: CanvasRenderingContext2D, c: MapCrossing, X: (x: number) => number, Z: (z: number) => number, k: number, fs: number): void {
  const cx = X(c.x), cz = Z(c.z);
  // direction of the crossing on screen (yaw = atan2(dx, dz); screen x = world x, screen y = world z)
  const ux = Math.sin(c.yaw), uz = Math.cos(c.yaw);
  const half = Math.max(fs * 0.55, (c.len * k) / 2);
  if (c.kind === 'log') {
    ctx.beginPath();
    ctx.moveTo(cx - ux * half, cz - uz * half);
    ctx.lineTo(cx + ux * half, cz + uz * half);
    ctx.lineWidth = Math.max(3, fs * 0.34) + 1.6;
    ctx.strokeStyle = 'rgba(40,24,10,.8)';
    ctx.stroke();
    ctx.lineWidth = Math.max(3, fs * 0.34);
    ctx.strokeStyle = '#8a5a2b';
    ctx.stroke();
    return;
  }
  // stepping stones: three pale dots in a row across the water
  const r = Math.max(1.6, fs * 0.17);
  for (const t of [-0.75, 0, 0.75]) {
    ctx.beginPath();
    ctx.arc(cx + ux * half * t, cz + uz * half * t, r, 0, Math.PI * 2);
    ctx.fillStyle = '#e9e4d8';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(50,50,50,.75)';
    ctx.stroke();
  }
}
