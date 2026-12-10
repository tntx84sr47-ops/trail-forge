/**
 * S-05f4d6a — on Low graphics (Profile.soft: pixel ratio 1, no bloom) the boss calm / health ring over the head is a thin
 * blur. There COMBAT draws it METER_LOW_SCALE times bigger around its own centre, so the band is that much thicker while
 * the ring still clears the head (the drawn band starts at 0.72 of the 1.3 m plane: 0.61 m below the centre at ×1.3,
 * the centre sits 0.65 m over the head) and the tier pips (tier-pips.ts, at the same centre) stay in the middle.
 * The ring itself is the art lane's (client/src/mobs/boss-view.ts, not edited here): `findMeter` picks it out of the
 * view's children by its shape — the plane whose shader has the `value` and `mode` uniforms. Pure (no three.js).
 */
export const METER_LOW_SCALE = 1.3;
export const meterBoostStats = { low: false, scale: 1, found: 0 };

export const meterScale = (p: { soft: boolean } | null | undefined): number => (p?.soft ? METER_LOW_SCALE : 1);

/** The boss meter among a boss view's direct children, or null. */
export function findMeter<T>(children: readonly T[]): T | null {
  for (const c of children) {
    const o = c as { geometry?: { type?: string }; material?: { uniforms?: Record<string, unknown> } };
    const u = o.material?.uniforms;
    if (o.geometry?.type === 'PlaneGeometry' && u && 'value' in u && 'mode' in u) return c;
  }
  return null;
}
