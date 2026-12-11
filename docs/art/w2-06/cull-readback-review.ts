/** Review-only accessor for the existing sector-cull.ts, not a separate owner.
 * Returns that culler's current captured set, NOT pre-ForestLOD canonical world
 * instances. Missing/stale ownership fails closed. Copy only; never mutate mesh. */
export function copyCapturedInstanceMatrices(mesh: THREE.InstancedMesh): Float32Array | null {
  const st = states.get(mesh);
  if (!st || st.version !== mesh.instanceMatrix.version || st.written !== mesh.count) return null;
  return st.src.slice();
}
