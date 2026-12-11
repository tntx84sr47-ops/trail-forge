import * as THREE from 'three';

type Region = 'forest' | 'ridge';
export type FoundationResult = 'adapted' | 'unchanged' | 'unsupported';
const BASE_MAX_Y = .035;
const MIN_GAP = .10;
const MAX_EXTENSION = .60;
const OVERLAP = .025;

/** Build-time visual contact correction for the two owned merged art bases.
 * Extend only existing bottom vertices downhill; uphill burial is intentional.
 * Never raise/tilt the lantern, alter upper vertices or create geometry/materials.
 * The factory owns these non-indexed buffers; do not pass shared or instanced art.
 * Caller positions the root at the existing quest anchor before invoking once. */
export function seatLanternFoundation(root: THREE.Group, region: Region,
  heightAt: (x: number, z: number) => number, waterLevel: number): FoundationResult {
  const shell = root.getObjectByName(region === 'forest' ? 'art-forest-lantern-shell' : 'art-ridge-shrine-shell');
  if (!(shell instanceof THREE.Group) || shell.parent !== root) return 'unsupported';
  const mesh = region === 'forest' ? shell.getObjectByName('body') : shell.children[0];
  if (!(mesh instanceof THREE.Mesh) || mesh.parent !== shell || mesh instanceof THREE.InstancedMesh) return 'unsupported';
  // These factories currently build identity-transformed merged shells. Fail closed
  // if a future factory changes the coordinate convention or topology.
  const identity = (o: THREE.Object3D) => o.position.lengthSq() === 0 && o.quaternion.equals(new THREE.Quaternion()) && o.scale.equals(new THREE.Vector3(1,1,1));
  if (!identity(shell) || !identity(mesh) || !root.quaternion.equals(new THREE.Quaternion()) || !root.scale.equals(new THREE.Vector3(1,1,1))) return 'unsupported';
  const g = mesh.geometry as THREE.BufferGeometry;
  const p = g.getAttribute('position'), n = g.getAttribute('normal');
  if (g.index || !(p instanceof THREE.BufferAttribute) || !(n instanceof THREE.BufferAttribute) || p.itemSize !== 3 || n.itemSize !== 3 || p.count !== n.count || p.count % 3 !== 0) return 'unsupported';
  if (![root.position.x,root.position.y,root.position.z,waterLevel].every(Number.isFinite)) return 'unsupported';
  const changes = new Map<number,number>();
  const samples = new Map<string,number>();
  let worstGap = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (![x,y,z].every(Number.isFinite)) return 'unsupported';
    if (y > BASE_MAX_Y) continue;
    const key = `${x},${z}`;
    let ground = samples.get(key);
    if (ground === undefined) {
      ground = heightAt(root.position.x + x, root.position.z + z);
      if (!Number.isFinite(ground) || ground < waterLevel) return 'unsupported';
      samples.set(key,ground);
    }
    const gap = root.position.y + y - ground;
    worstGap = Math.max(worstGap,gap);
    const target = Math.min(y,ground-root.position.y-OVERLAP);
    if (y-target > MAX_EXTENSION) return 'unsupported';
    if (y-target > .00001) changes.set(i,target);
  }
  if (worstGap <= MIN_GAP || changes.size === 0) return 'unchanged';
  const changedTriangles = new Set<number>();
  for (const [i,y] of changes) { p.setY(i,y); changedTriangles.add(i-i%3); }
  // Preserve authored normals everywhere except triangles that were deformed.
  const a=new THREE.Vector3(), b=new THREE.Vector3(), c=new THREE.Vector3();
  for (const i of changedTriangles) {
    a.fromBufferAttribute(p,i); b.fromBufferAttribute(p,i+1); c.fromBufferAttribute(p,i+2);
    b.sub(a); c.sub(a); b.cross(c);
    if (b.lengthSq() > 1e-16) { b.normalize(); for(let j=i;j<i+3;j++)n.setXYZ(j,b.x,b.y,b.z); }
  }
  p.needsUpdate=true; n.needsUpdate=true;
  g.computeBoundingBox(); g.computeBoundingSphere();
  return 'adapted';
}
