/**
 * WORLD MAP-REAL-15: village buildings as real footprints on the ×4 close-up map — size by type (the same solid radius the
 * walk collision uses, village-solids.ts), turned by the building's rot, finished = a roof, under construction = a dashed
 * outline. Round things (well, hearth, tower) are circles. Types without a solid (fields, palisade, gate, pier) are left to
 * their own layers.
 */
import { SOLID_R } from '@shared/world/village-solids.ts';

export interface MapBuilding { type: string; x: number; z: number; rot: number; stage: string }

const ROOF: Record<string, string> = {
  house: '#b5643a', workshop: '#a0603a', forge: '#6e5a4a', market: '#c58a3a', warehouse: '#8a6a4a',
  hall: '#9a4a32', tower: '#7d7466', well: '#6fa8c8', hearth: '#d0662a', shrine: '#c9b27a',
};
const ROUND = new Set(['well', 'hearth', 'tower']);
export const mapBuildingsStats = { drawn: 0, building: 0 };

/** Returns the number of footprints drawn. */
export function drawBuildings(ctx: CanvasRenderingContext2D, list: readonly MapBuilding[], X: (x: number) => number, Z: (z: number) => number, k: number): number {
  let n = 0;
  let wip = 0;
  ctx.save();
  ctx.lineJoin = 'round';
  for (const b of list) {
    const r0 = SOLID_R[b.type];
    if (!r0) continue;
    const r = Math.max(2, r0 * k); // px; never smaller than a dot
    const x = X(b.x), y = Z(b.z);
    const done = b.stage === 'done';
    ctx.beginPath();
    if (ROUND.has(b.type)) ctx.arc(x, y, r, 0, Math.PI * 2);
    else {
      const h = r * 0.88; // a square inside the solid circle, turned like the 3D building
      const c = Math.cos(b.rot), s = Math.sin(b.rot);
      ([[-h, -h], [h, -h], [h, h], [-h, h]] as const).forEach(([u, v], i) => {
        const px = x + u * c + v * s, py = y - u * s + v * c;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      });
      ctx.closePath();
    }
    if (done) {
      ctx.fillStyle = ROOF[b.type] ?? '#a2552e';
      ctx.fill();
      ctx.strokeStyle = '#3d2a14';
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(241,226,192,.55)';
      ctx.fill();
      ctx.strokeStyle = '#6b3a1e';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
      wip++;
    }
    n++;
  }
  ctx.restore();
  mapBuildingsStats.drawn = n;
  mapBuildingsStats.building = wip;
  return n;
}

if (typeof window !== 'undefined') (window as unknown as { __tfMapBuildings?: unknown }).__tfMapBuildings = mapBuildingsStats;
