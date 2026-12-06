/**
 * G212: three-free building / hero gear LOD budgets (CI-safe).
 */
export type BuildLod = 0 | 1 | 2;

export const BUILD_LOD_NEAR = 40;
export const BUILD_LOD_MID = 80;
/** Hero / worn gear stay full detail inside this range (consumers). */
export const HERO_GEAR_FULL_DIST = 25;

export function buildLodLevel(dist: number): BuildLod {
  if (dist <= BUILD_LOD_NEAR) return 0;
  if (dist <= BUILD_LOD_MID) return 1;
  return 2;
}

/** Approximate: full cottage ~80–200 tris · mid ~24 · far atlas cross-quad 4 */
export function triangleBudget(level: BuildLod): number {
  return level === 0 ? 160 : level === 1 ? 24 : 4;
}
