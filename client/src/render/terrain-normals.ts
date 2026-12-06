/**
 * G186: optional splat-layer normal maps (dirt/rock/sand) when the LOD budget allows.
 * Grass already uses MeshStandardMaterial.normalMap; extra layers cost samples.
 * `groundDetail` from profileFor: 0 low · 1 medium · 2 high/ultra.
 */
export function layerNormalsEnabled(groundDetail: number): boolean {
  return groundDetail >= 2;
}

/** Quality tiers that load rock/sand normal maps into VRAM. */
export function wantExtraTerrainNormals(quality: 'low' | 'medium' | 'high' | 'ultra'): boolean {
  return quality === 'high' || quality === 'ultra';
}
