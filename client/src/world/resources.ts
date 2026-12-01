import * as THREE from 'three';
import type { ResourceNode } from '@shared/index.ts';

function M(c: number | string, rough = 0.9) {
  return new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0.04 });
}

function crownMat(c: number, opacity = 0.32) {
  return new THREE.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity,
    depthWrite: false,
  });
}

function makeTree(): THREE.Group {
  const g = new THREE.Group();
  // Tall clear trunk so the canopy sits above eye/camera height
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 6.8, 7), M(0x5a4030));
  trunk.position.y = 3.4;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.1, 7), crownMat(0x62b86a, 0.24));
  crown.position.y = 8.0;
  crown.castShadow = false;
  crown.renderOrder = 2;
  const crown2 = new THREE.Mesh(new THREE.ConeGeometry(0.78, 2.1, 7), crownMat(0x70c478, 0.18));
  crown2.position.y = 9.4;
  crown2.castShadow = false;
  crown2.renderOrder = 2;
  g.add(trunk, crown, crown2);
  g.userData.kind = 'tree';
  return g;
}

/** Soft irregular boulder — not a pyramid / crystalline faceted pile. */
function warpRock(geo: THREE.BufferGeometry, amount: number, seed: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const w =
      1 +
      amount *
        (0.55 * Math.sin(x * 9.1 + seed) +
          0.35 * Math.cos(z * 7.3 + seed * 1.7) +
          0.25 * Math.sin((x + z) * 4.2 + y * 6 + seed));
    pos.setXYZ(i, x * w, y * (0.62 + amount * 0.55), z * w);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function makeStone(): THREE.Group {
  const g = new THREE.Group();
  const r = 0.45;
  const geo = new THREE.SphereGeometry(r, 10, 8);
  warpRock(geo, 0.28, Math.random() * 40);
  const mesh = new THREE.Mesh(geo, M(0x8a8a86, 0.96));
  mesh.scale.set(1.2, 0.45, 1.1);
  mesh.position.y = mesh.scale.y * r * 0.5;
  mesh.castShadow = true;
  g.add(mesh);
  g.userData.kind = 'stone';
  return g;
}

function makeFiber(): THREE.Group {
  const g = new THREE.Group();
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), M(0x5aaa42));
  tuft.position.y = 0.35;
  tuft.scale.set(1.1, 1.4, 1.1);
  g.add(tuft);
  g.userData.kind = 'fiber';
  return g;
}

function makeScrap(): THREE.Group {
  const g = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.55), M(0x6a4a30));
  crate.position.y = 0.22;
  g.add(crate);
  g.userData.kind = 'scrap';
  return g;
}

function factory(kind: ResourceNode['kind']): THREE.Group {
  if (kind === 'tree') return makeTree();
  if (kind === 'stone') return makeStone();
  if (kind === 'fiber') return makeFiber();
  return makeScrap();
}

/** Interactive harvest nodes (separate from decorative forest). */
export class ResourceView {
  readonly group = new THREE.Group();
  private meshes = new Map<string, THREE.Group>();
  private pulse = 0;

  sync(nodes: ResourceNode[], dt = 0, focus?: { x: number; z: number }, nearId: string | null = null) {
    this.pulse += dt;
    const fx = focus?.x ?? 0;
    const fz = focus?.z ?? 0;
    // Near+mid ring so harvestables don't pop in only at feet (owner: map draws too late)
    const ranked = nodes
      .map((n) => ({ n, d: Math.hypot(n.x - fx, n.z - fz) }))
      .filter((x) => x.d < 95)
      .sort((a, b) => a.d - b.d)
      .slice(0, 28);
    const keep = new Set(ranked.map((x) => x.n.id));
    if (nearId) keep.add(nearId);

    for (const { n } of ranked) {
      let m = this.meshes.get(n.id);
      if (!m) {
        m = factory(n.kind);
        m.rotation.y = Math.random() * Math.PI * 2;
        this.meshes.set(n.id, m);
        this.group.add(m);
      }
      const depleted = n.hp <= 0;
      const targetScale = depleted ? 0.15 : 0.55 + (n.hp / n.maxHp) * 0.55;
      const s = THREE.MathUtils.lerp(m.scale.x || 1, targetScale, Math.min(1, dt * 6));
      m.scale.setScalar(Math.max(0.08, s));
      m.position.set(n.x, n.y, n.z);
      m.visible = !depleted || s > 0.12;
      if (nearId === n.id && !depleted) {
        m.position.y = n.y + Math.sin(this.pulse * 6) * 0.04;
      }
    }

    for (const [id, m] of this.meshes) {
      if (!keep.has(id)) {
        this.group.remove(m);
        this.meshes.delete(id);
      }
    }
  }
}
