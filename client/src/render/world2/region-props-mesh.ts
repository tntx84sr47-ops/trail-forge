/**
 * T-33 T33d — the region props (shared/world/region-props.ts) drawn: small hand-made shapes (fish rack, basket, bench,
 * sawhorse, log stack, resin pot, waymarker, haystack, fence, trough, ore cart, cairn, rope rail, buoy, drying net,
 * boat cradle), merged into ONE vertex-coloured mesh per cluster (round a village, beside a find), each hidden beyond
 * VIEW_M and frustum-culled: one to three are drawn at a time. No shadow casting (no extra shadow-pass calls).
 * v1 / Florida: nothing.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/types.ts';
import { type PropKind, type RegionProp } from '@shared/world/region-props.ts';
import { propsGrounded } from '@shared/world/decor-ground.ts';
import { findsOn } from '@shared/world/region-packs.ts';
import { roadsideCtx } from './roadside-mesh';

/** A cluster's props are drawn while the camera is within this distance of their bounding sphere (m). */
export const VIEW_M = 160;

type Part = { g: () => THREE.BufferGeometry; c: number; p: [number, number, number]; r?: [number, number, number]; s?: [number, number, number] };

const WOOD = 0x7a5530, PALE = 0xb08a5a, STRAW = 0xd8b45a, STONE = 0x8a8a82, IRON = 0x3a3632, ROPE = 0xc2a878, WATER = 0x3f6f86;
const box = (x: number, y: number, z: number) => () => new THREE.BoxGeometry(x, y, z);
const cyl = (r0: number, r1: number, h: number, n = 8) => () => new THREE.CylinderGeometry(r0, r1, h, n);
const sph = (r: number) => () => new THREE.SphereGeometry(r, 8, 6);
const cone = (r: number, h: number) => () => new THREE.ConeGeometry(r, h, 10);
const H = Math.PI / 2;

const RECIPE: Record<PropKind, Part[]> = {
  fish_rack: [
    { g: box(0.08, 1.5, 0.08), c: WOOD, p: [-0.8, 0.75, 0], r: [0, 0, 0.12] },
    { g: box(0.08, 1.5, 0.08), c: WOOD, p: [0.8, 0.75, 0], r: [0, 0, -0.12] },
    { g: cyl(0.03, 0.03, 1.8, 5), c: PALE, p: [0, 1.4, 0], r: [0, 0, H] },
    ...[-0.5, -0.15, 0.2, 0.55].map((x): Part => ({ g: sph(0.12), c: 0xa8b4b8, p: [x, 1.12, 0], s: [0.45, 1.5, 0.25] })),
  ],
  woven_basket: [
    { g: cyl(0.36, 0.3, 0.42, 10), c: 0xb08850, p: [0, 0.21, 0] },
    { g: () => new THREE.TorusGeometry(0.36, 0.035, 5, 12), c: 0x8a6a3a, p: [0, 0.42, 0], r: [H, 0, 0] },
  ],
  waterside_bench: [
    { g: box(1.4, 0.07, 0.38), c: PALE, p: [0, 0.45, 0] },
    { g: box(0.08, 0.42, 0.32), c: WOOD, p: [-0.55, 0.21, 0] },
    { g: box(0.08, 0.42, 0.32), c: WOOD, p: [0.55, 0.21, 0] },
  ],
  sawhorse: [
    { g: box(1.3, 0.12, 0.14), c: PALE, p: [0, 0.8, 0] },
    ...[-0.5, 0.5].flatMap((x): Part[] => [
      { g: box(0.07, 0.9, 0.07), c: WOOD, p: [x, 0.42, 0.18], r: [0.4, 0, 0] },
      { g: box(0.07, 0.9, 0.07), c: WOOD, p: [x, 0.42, -0.18], r: [-0.4, 0, 0] },
    ]),
    { g: cyl(0.16, 0.16, 1.6, 8), c: 0x8a6a48, p: [0, 1.02, 0], r: [0, 0, H] },
  ],
  log_stack: [
    ...[-0.32, 0, 0.32].map((z): Part => ({ g: cyl(0.15, 0.15, 1.7, 8), c: 0x7d5a3a, p: [0, 0.15, z], r: [0, 0, H] })),
    ...[-0.16, 0.16].map((z): Part => ({ g: cyl(0.15, 0.15, 1.7, 8), c: 0x8a6440, p: [0, 0.42, z], r: [0, 0, H] })),
    { g: cyl(0.15, 0.15, 1.7, 8), c: 0x7d5a3a, p: [0, 0.68, 0], r: [0, 0, H] },
  ],
  resin_pot: [
    { g: cyl(0.16, 0.12, 0.28, 8), c: 0x9a5a3a, p: [0, 0.14, 0] },
    { g: cyl(0.13, 0.13, 0.02, 8), c: 0xd09030, p: [0, 0.27, 0] },
    { g: box(0.05, 0.9, 0.05), c: WOOD, p: [0.25, 0.45, 0] },
  ],
  wooden_waymarker: [
    { g: cyl(0.07, 0.09, 1.6, 6), c: WOOD, p: [0, 0.8, 0] },
    { g: box(0.7, 0.24, 0.05), c: PALE, p: [0.22, 1.35, 0], r: [0, 0, -0.08] },
  ],
  haystack: [
    { g: cyl(1.0, 1.1, 1.0, 12), c: STRAW, p: [0, 0.5, 0] },
    { g: cone(1.0, 0.9), c: 0xe0c070, p: [0, 1.45, 0] },
  ],
  fence: [
    ...[-1.6, 0, 1.6].map((x): Part => ({ g: cyl(0.06, 0.07, 1.2, 6), c: WOOD, p: [x, 0.6, 0] })),
    { g: box(3.3, 0.07, 0.05), c: PALE, p: [0, 0.5, 0] },
    { g: box(3.3, 0.07, 0.05), c: PALE, p: [0, 0.95, 0] },
  ],
  water_trough: [
    { g: box(1.6, 0.45, 0.55), c: WOOD, p: [0, 0.225, 0] },
    { g: box(1.45, 0.02, 0.42), c: WATER, p: [0, 0.4, 0] },
  ],
  ore_cart: [
    { g: box(1.0, 0.5, 0.65), c: 0x5a4a3a, p: [0, 0.55, 0] },
    ...[-0.35, 0.35].flatMap((x): Part[] => [-0.36, 0.36].map((z): Part => ({ g: cyl(0.2, 0.2, 0.06, 10), c: IRON, p: [x, 0.2, z], r: [H, 0, 0] }))),
    ...[[-0.2, 0.1], [0.15, -0.1], [0.05, 0.15]].map(([x, z]): Part => ({ g: sph(0.18), c: 0x55524e, p: [x!, 0.85, z!], s: [1, 0.7, 1] })),
  ],
  trail_cairn: [
    { g: sph(0.42), c: STONE, p: [0, 0.22, 0], s: [1, 0.55, 1] },
    { g: sph(0.32), c: 0x9a9a92, p: [0.03, 0.55, 0], s: [1, 0.6, 1] },
    { g: sph(0.22), c: STONE, p: [-0.02, 0.8, 0.02], s: [1, 0.65, 1] },
    { g: sph(0.13), c: 0xa4a49c, p: [0, 0.99, 0], s: [1, 0.7, 1] },
  ],
  rope_rail: [
    ...[-1.8, 0, 1.8].map((x): Part => ({ g: cyl(0.06, 0.07, 1.1, 6), c: WOOD, p: [x, 0.55, 0] })),
    { g: cyl(0.025, 0.025, 3.6, 5), c: ROPE, p: [0, 0.95, 0], r: [0, 0, H] },
  ],
  buoy: [
    { g: sph(0.45), c: 0xc8402a, p: [0, 0.4, 0], s: [1, 0.9, 1] },
    { g: cyl(0.46, 0.46, 0.14, 12), c: 0xf0ece0, p: [0, 0.42, 0] },
    { g: cone(0.12, 0.5), c: IRON, p: [0, 0.98, 0] },
  ],
  drying_net: [
    { g: cyl(0.05, 0.06, 1.7, 6), c: WOOD, p: [-1.1, 0.85, 0] },
    { g: cyl(0.05, 0.06, 1.7, 6), c: WOOD, p: [1.1, 0.85, 0] },
    { g: box(2.1, 1.1, 0.02), c: 0x4a5a52, p: [0, 1.0, 0] },
  ],
  boat_cradle: [
    { g: box(0.1, 0.5, 0.9), c: WOOD, p: [-0.7, 0.25, 0] },
    { g: box(0.1, 0.5, 0.9), c: WOOD, p: [0.7, 0.25, 0] },
    { g: () => new THREE.CylinderGeometry(0.45, 0.45, 2.4, 10, 1, true, 0, Math.PI), c: 0x6a4a30, p: [0, 0.55, 0], r: [0, 0, H] },
  ],
};

function propGeometry(p: RegionProp): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const place = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.yaw, 0)), new THREE.Vector3(1, 1, 1));
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  for (const part of RECIPE[p.kind]) {
    let g = part.g();
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    m.compose(new THREE.Vector3(...part.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(part.r ?? [0, 0, 0]))), new THREE.Vector3(...(part.s ?? [1, 1, 1])));
    g.applyMatrix4(m);
    g.applyMatrix4(place);
    col.setHex(part.c);
    const n = g.attributes.position!.count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      c[i * 3] = col.r;
      c[i * 3 + 1] = col.g;
      c[i * 3 + 2] = col.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    out.push(g);
  }
  return out;
}

export class RegionPropsView {
  readonly group = new THREE.Group();
  readonly stats: { props: number; meshes: number; visible: number; byKind: Record<string, number>; spots: { kind: string; x: number; z: number }[] } = {
    props: 0,
    meshes: 0,
    visible: 0,
    byKind: {},
    spots: [],
  };
  private sig = '';
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  private tmp = new THREE.Vector3();

  update(game: Game, cam: THREE.Vector3): void {
    const st = game.state;
    const c = findsOn(st) ? roadsideCtx(game) : null;
    // rebuilt when the world or what the props keep clear of changes (stables, rails, builds)
    const sig = c ? `${st.seed}|${st.mapId}|${(st.builds ?? []).length}|${st.villages.length}|${st.terrainDelta?.rev ?? 0}` : 'none'; // W13: rev = an earthwork moved the ground
    if (sig !== this.sig) {
      this.sig = sig;
      for (const ch of [...this.group.children]) {
        (ch as THREE.Mesh).geometry?.dispose();
        this.group.remove(ch);
      }
      const props = c ? propsGrounded(st, c) : []; // W13: standing on the live ground
      const byCluster = new Map<string, RegionProp[]>();
      for (const p of props) byCluster.set(p.at, [...(byCluster.get(p.at) ?? []), p]);
      for (const [at, list] of byCluster) {
        const geo = mergeGeometries(list.flatMap(propGeometry), false);
        if (!geo) continue;
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, this.mat);
        mesh.name = `region-props:${at}`;
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
      this.stats.props = props.length;
      this.stats.meshes = this.group.children.length;
      this.stats.byKind = {};
      for (const p of props) this.stats.byKind[p.kind] = (this.stats.byKind[p.kind] ?? 0) + 1;
      this.stats.spots = props.map((p) => ({ kind: p.kind, x: p.x, z: p.z }));
    }
    let visible = 0;
    for (const ch of this.group.children) {
      const s = (ch as THREE.Mesh).geometry.boundingSphere!;
      ch.visible = this.tmp.copy(s.center).distanceTo(cam) - s.radius < VIEW_M;
      if (ch.visible) visible++;
    }
    this.stats.visible = visible;
  }
}
