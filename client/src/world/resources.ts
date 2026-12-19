import * as THREE from 'three';
import type { ResourceNode } from '@shared/index.ts';
import { loadTreeTemplate } from '../render/glb-forest.ts';
import { loadModelKit, modelKitReady, rockGeometry, rockMaterial } from '../render/models.ts';
import { burstNodes } from '../physics/rock-burst'; // ==== WORLD ==== W-C3b
import { RESOURCE_DRAW_DIST, RESOURCE_DRAW_MAX } from './lod.ts';
import { NodeInstancer } from '../render/world2/node-instancer'; // ==== WORLD ==== W19 one draw call per node kind
import { nodeViews } from './node-cut.ts'; // ==== ITEMS ==== GFX-65 the cut shows on the node

// W19: one material / geometry per look, so every node of a kind lands in the same InstancedMesh
const mats = new Map<string, THREE.MeshStandardMaterial>();
function M(c: number | string, rough = 0.9) {
  const k = `${c}|${rough}`;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0.04 })));
  return m;
}
const geos = new Map<string, THREE.BufferGeometry>();
function G(k: string, make: () => THREE.BufferGeometry) {
  let g = geos.get(k);
  if (!g) geos.set(k, (g = make()));
  return g;
}

const TREE_FILES = ['PineTree_1.glb', 'CommonTree_2.glb', 'BirchTree_1.glb', 'PineTree_3.glb'];
const treeTemplates: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];

function makeTree(): THREE.Group {
  const g = new THREE.Group();
  g.userData.kind = 'tree';
  if (treeTemplates.length) {
    const t = treeTemplates[Math.floor(Math.random() * treeTemplates.length)]!;
    const mesh = new THREE.Mesh(t.geo, t.mat);
    mesh.castShadow = true;
    mesh.scale.setScalar(1.0);
    g.add(mesh);
    return g;
  }
  const trunk = new THREE.Mesh(G('trunk', () => new THREE.CylinderGeometry(0.16, 0.26, 4.2, 6)), M(0x5a4030));
  trunk.position.y = 2.1;
  g.add(trunk);
  g.userData.fallback = true;
  return g;
}

function makeStone(): THREE.Group {
  const g = new THREE.Group();
  g.userData.kind = 'stone';
  const geo = rockGeometry(Math.floor(Math.random() * 3));
  if (!geo || !modelKitReady()) {
    const m = new THREE.Mesh(G('stone', () => new THREE.SphereGeometry(0.4, 8, 6)), M(0x8a8a86, 0.96));
    m.scale.set(1.2, 0.5, 1.1);
    m.position.y = 0.15;
    g.add(m);
    g.userData.fallback = true;
    return g;
  }
  const mesh = new THREE.Mesh(geo, rockMaterial());
  mesh.scale.setScalar(0.7);
  mesh.castShadow = true;
  g.add(mesh);
  return g;
}

function makeFiber(): THREE.Group {
  const g = new THREE.Group();
  const tuft = new THREE.Mesh(G('tuft', () => new THREE.SphereGeometry(0.28, 8, 6)), M(0x5aaa42));
  tuft.position.y = 0.35;
  tuft.scale.set(1.1, 1.4, 1.1);
  g.add(tuft);
  g.userData.kind = 'fiber';
  return g;
}

function makeScrap(): THREE.Group {
  const g = new THREE.Group();
  const crate = new THREE.Mesh(G('crate', () => new THREE.BoxGeometry(0.7, 0.45, 0.55)), M(0x6a4a30));
  crate.position.y = 0.22;
  g.add(crate);
  g.userData.kind = 'scrap';
  return g;
}

function factory(kind: ResourceNode['kind']): THREE.Group {
  if (kind === 'tree') return makeTree();
  if (kind === 'stone') return makeStone();
  if (kind === 'fiber') return makeFiber();
  // carcass: the dead animal itself is the visual (fauna view); the node is invisible
  if (kind === 'carcass') {
    const g = new THREE.Group();
    g.userData.kind = 'carcass';
    return g;
  }
  return makeScrap();
}

/** Interactive harvest nodes (separate from decorative forest). */
export class ResourceView {
  readonly group = new THREE.Group();
  /** W19: the per-node groups (transform, scale, bob, visibility) — logic only, never drawn; `instancer` draws them. */
  private nodes = new THREE.Group();
  private instancer = new NodeInstancer();
  private meshes = new Map<string, THREE.Group>();
  private pulse = 0;

  constructor() {
    this.group.add(this.instancer.group); // ==== WORLD ==== W19
    void Promise.all([
      loadModelKit(),
      ...TREE_FILES.map((f) => loadTreeTemplate(f).then((t) => treeTemplates.push(t)).catch(() => undefined)),
    ]).then(() => {
      for (const [id, m] of this.meshes) {
        if (m.userData.fallback) {
          this.nodes.remove(m);
          this.meshes.delete(id);
        }
      }
    });
  }

  sync(nodes: ResourceNode[], dt = 0, focus?: { x: number; z: number }, nearId: string | null = null) {
    this.pulse += dt;
    const fx = focus?.x ?? 0;
    const fz = focus?.z ?? 0;
    // Near+mid ring so harvestables don't pop in only at feet (owner: map draws too late)
    const ranked = nodes
      .map((n) => ({ n, d: Math.hypot(n.x - fx, n.z - fz) }))
      .filter((x) => x.d < RESOURCE_DRAW_DIST)
      .sort((a, b) => a.d - b.d)
      .slice(0, RESOURCE_DRAW_MAX);
    const keep = new Set(ranked.map((x) => x.n.id));
    if (nearId) keep.add(nearId);

    for (const { n } of ranked) {
      let m = this.meshes.get(n.id);
      if (!m) {
        m = factory(n.kind);
        m.rotation.y = Math.random() * Math.PI * 2;
        this.meshes.set(n.id, m);
        this.nodes.add(m);
        nodeViews.set(n.id, m); // ==== ITEMS ==== GFX-65
      }
      const depleted = n.hp <= 0;
      const targetScale = depleted ? 0.15 : 0.55 + (n.hp / n.maxHp) * 0.55;
      const s = THREE.MathUtils.lerp(m.scale.x || 1, targetScale, Math.min(1, dt * 6));
      m.scale.setScalar(Math.max(0.08, s));
      m.position.set(n.x, n.y, n.z);
      m.visible = (!depleted || s > 0.12) && !(depleted && burstNodes.has(n.id)); // ==== WORLD ==== W-C3b: a burst rock is gone at once
      if (!depleted) burstNodes.delete(n.id); // ==== WORLD ==== W-C3b: respawned
      if (nearId === n.id && !depleted) {
        m.position.y = n.y + Math.sin(this.pulse * 6) * 0.04;
      }
    }

    for (const [id, m] of this.meshes) {
      if (!keep.has(id)) {
        this.nodes.remove(m);
        this.meshes.delete(id);
        nodeViews.delete(id); // ==== ITEMS ==== GFX-65
      }
    }
    this.instancer.update(this.meshes.values()); // ==== WORLD ==== W19
  }
}
