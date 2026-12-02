import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { signposts, type GameState } from '@shared/index.ts';

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });

/** Silhouette drawn only where a tree or rock hides the post, so the boards stay readable. */
const ghostMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.6,
  depthFunc: THREE.GreaterDepth,
  depthWrite: false,
});

function part(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = g.attributes.position!.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g.index ? g.toNonIndexed() : g;
}

/** One post with up to three arrow boards pointing at the other signposts (single merged mesh). */
function buildPost(yaws: number[]): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const post = new THREE.CylinderGeometry(0.1, 0.14, 2.8, 7);
  post.translate(0, 1.4, 0);
  parts.push(part(post, '#6b4a2a'));
  const cap = new THREE.ConeGeometry(0.2, 0.25, 7);
  cap.translate(0, 2.92, 0);
  parts.push(part(cap, '#4c3520'));
  const boards = ['#d9b36b', '#c99a55', '#e0c07f'];
  yaws.slice(0, 3).forEach((yaw, i) => {
    const board = new THREE.BoxGeometry(0.16, 0.34, 1.25);
    board.translate(0, 0, 0.78);
    const tip = new THREE.ConeGeometry(0.26, 0.34, 3);
    tip.rotateX(Math.PI / 2);
    tip.rotateZ(Math.PI / 2);
    tip.translate(0, 0, 1.55);
    const g = mergeGeometries([part(board, boards[i]!), part(tip, boards[i]!)])!;
    g.translate(0, 0, 0);
    g.rotateY(yaw);
    g.translate(0, 2.35 - i * 0.48, 0);
    parts.push(g);
  });
  const merged = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;
  const mesh = new THREE.Mesh(merged, mat);
  mesh.castShadow = true;
  const ghost = new THREE.Mesh(merged, ghostMat);
  ghost.name = 'signpost-ghost';
  ghost.renderOrder = 20;
  mesh.add(ghost);
  return mesh;
}

export class SignpostLayer {
  readonly group = new THREE.Group();
  private key = '';

  update(state: GameState, heightAt: (x: number, z: number) => number): void {
    const posts = signposts(state);
    const key = posts.map((s) => `${s.id}:${Math.round(s.x)}:${Math.round(s.z)}`).join('|');
    if (key === this.key) return;
    this.key = key;
    for (const c of [...this.group.children]) {
      (c as THREE.Mesh).geometry.dispose();
      this.group.remove(c);
    }
    for (const s of posts) {
      const others = posts
        .filter((o) => o.id !== s.id)
        .sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))
        .map((o) => Math.atan2(o.x - s.x, o.z - s.z));
      const m = buildPost(others);
      m.position.set(s.x, heightAt(s.x, s.z), s.z);
      m.name = `signpost:${s.id}`;
      this.group.add(m);
    }
  }
}
