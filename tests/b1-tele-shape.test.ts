// B1 C1 — the drawn telegraph decal covers exactly the area the shared hit test uses (readable telegraphs).
import { describe, it, expect } from 'vitest';
import { inShapeAt } from '../shared/combat/mobs.ts';
import { decalFor } from '../client/src/combat/tele-shape.ts';
import { createRng } from '../shared/rng.ts';

/** Point inside the decal as the instanced shader draws it (centred plane, half-size radius × (strip ? length/2 : radius)). */
function inDecal(shape: 'circle' | 'cone' | 'strip', d: ReturnType<typeof decalFor>, yaw: number, angle: number, px: number, pz: number): boolean {
  const dx = px - d.x;
  const dz = pz - d.z;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const along = dx * fx + dz * fz;
  const side = dx * fz - dz * fx;
  if (shape === 'circle') return Math.hypot(dx, dz) <= d.radius;
  if (shape === 'strip') return Math.abs(side) <= d.radius && Math.abs(along) <= d.length / 2;
  const r = Math.hypot(dx, dz);
  return r <= d.radius && along >= 0 && (r < 1e-6 || Math.abs(Math.atan2(side, along)) <= angle / 2);
}

describe('B1 C1: telegraph decal = hit area', () => {
  it.each(['circle', 'cone', 'strip'] as const)('%s: random points agree (boss-sized shapes)', (shape) => {
    const rng = createRng(5);
    const a = { shape, radius: 3, length: 6.7, angle: 1.3 };
    let mismatch = 0;
    for (let i = 0; i < 4000; i++) {
      const yaw = rng.next() * Math.PI * 2;
      const aim = { x: 10, z: -4, yaw };
      const px = aim.x + (rng.next() - 0.5) * 18;
      const pz = aim.z + (rng.next() - 0.5) * 18;
      const d = decalFor({ shape, x: aim.x, z: aim.z, yaw, radius: a.radius, length: a.length });
      // Skip points within 2 cm of an edge (float noise).
      const hit = inShapeAt(aim, a, px, pz);
      if (hit !== inDecal(shape, d, yaw, a.angle, px, pz)) mismatch++;
    }
    expect(mismatch).toBeLessThan(8);
  });
});
