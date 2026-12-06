// WORLD W-C3a: fracture cost + seed determinism of three-pinata. Run from client/: node scripts/bench-fracture.mjs
import * as THREE from 'three';
import { DestructibleMesh, FractureOptions } from '@dgreenheck/three-pinata';
const outer = new THREE.MeshStandardMaterial({ color: 0x8a8a86 });
const inner = new THREE.MeshStandardMaterial({ color: 0x6f6a62 });
for (const [label, geo, n, mode] of [
  ['rock ico1 x8', new THREE.IcosahedronGeometry(0.6, 1), 8, '3D'],
  ['rock ico1 x12', new THREE.IcosahedronGeometry(0.6, 1), 12, '3D'],
  ['rock ico2 x12', new THREE.IcosahedronGeometry(0.6, 2), 12, '3D'],
  ['wall box x12 2.5D', new THREE.BoxGeometry(3, 2.4, 0.3, 1, 1, 1), 12, '2.5D'],
]) {
  const run = (seed) => {
    const m = new DestructibleMesh(geo.clone(), outer, inner);
    const t0 = performance.now();
    const fr = m.fracture(new FractureOptions({ fractureMethod: 'voronoi', fragmentCount: n, voronoiOptions: { mode }, seed }));
    const ms = performance.now() - t0;
    const tris = fr.reduce((a, f) => a + (f.geometry.index ? f.geometry.index.count : f.geometry.attributes.position.count) / 3, 0);
    const sig = fr.map((f) => { f.geometry.computeBoundingBox(); const b = f.geometry.boundingBox; return b.min.x.toFixed(4) + b.max.y.toFixed(4); }).join(',');
    return { ms, n: fr.length, tris, sig };
  };
  run(1); // warm
  const a = run(7), b = run(7), c = run(8);
  console.log(label, JSON.stringify({ ms: +a.ms.toFixed(1), frags: a.n, tris: a.tris, sameSeedSame: a.sig === b.sig, otherSeedDiffers: a.sig !== c.sig }));
}
