/**
 * S-1c8c657 — where the aim arc lands, for the sling and the bow (the blowpipe / net already have the HUD ring on the
 * impact point). Pure: the end of `state.aimPath` (shared create-game: the arc stops at the ground, a creature, or after
 * 1.6 s of flight) when it ends on the ground; null in the air (a long shot) or on a creature (the dot already turns
 * amber / red there). land-marker.ts draws a small ring on that spot.
 */
export const LAND_TOOLS = ['sling', 'bow'];

export function landSpot(
  path: readonly { x: number; y: number; z: number }[],
  tool: string | null | undefined,
  aiming: boolean,
  onTarget: boolean,
  heightAt: (x: number, z: number) => number,
): { x: number; z: number } | null {
  if (!aiming || onTarget || !tool || !LAND_TOOLS.includes(tool) || path.length < 3) return null;
  const e = path[path.length - 1]!;
  if (e.y > heightAt(e.x, e.z) + 0.6) return null; // still flying: no landing inside the preview
  return { x: e.x, z: e.z };
}
