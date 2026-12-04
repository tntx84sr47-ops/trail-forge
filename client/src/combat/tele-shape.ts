/**
 * B1 stage 2b — maps a shared telegraph (shared/combat/mobs.ts inShapeAt) onto the instanced ground decal
 * (client/src/mobs/telegraphs.ts) so the drawn shape is exactly the area that gets hit:
 * - circle: centred on the aim, radius as is;
 * - cone: starts at the attacker and reaches max(radius, length) (the hit test uses that reach);
 * - strip: starts at the attacker and runs `length` forward, half-width radius/2 (the decal is centred, so shift it).
 */
export interface TeleIn {
  shape: 'circle' | 'cone' | 'strip';
  x: number;
  z: number;
  yaw: number;
  radius: number;
  length: number;
}
export interface TeleOut {
  x: number;
  z: number;
  radius: number;
  length: number;
}

export function decalFor(t: TeleIn): TeleOut {
  if (t.shape === 'cone') return { x: t.x, z: t.z, radius: Math.max(t.radius, t.length), length: t.length };
  if (t.shape === 'strip') {
    const h = t.length / 2;
    return { x: t.x + Math.sin(t.yaw) * h, z: t.z + Math.cos(t.yaw) * h, radius: t.radius * 0.5, length: t.length };
  }
  return { x: t.x, z: t.z, radius: t.radius, length: t.length };
}
