import type { Material, Mesh, Object3D, Vector3 } from 'three';

// Visual-only family camera relief. Keep authored opacity, depth, cutouts and
// shared materials intact; temporary material variants belong to this root only.
type Copy = { material: Material; refs: number };
type Binding = { original: Material | Material[]; faded: Material | Material[]; sources: Set<Material> };
type FadeState = { meshes: Map<Mesh, Binding>; copies: Map<Material, Copy>; onRemoved: () => void };
const active = new WeakMap<Object3D, FadeState>();

function release(mesh: Mesh, binding: Binding, state: FadeState) {
  if (mesh.material === binding.faded) mesh.material = binding.original;
  for (const source of binding.sources) {
    const copy = state.copies.get(source);
    if (copy && --copy.refs === 0) {
      copy.material.dispose();
      state.copies.delete(source);
    }
  }
}

/** Also invoked automatically when an active companion/hero root is removed. */
export function clearActorCameraFade(root: Object3D) {
  const state = active.get(root);
  if (!state) return;
  root.removeEventListener('removed', state.onRemoved);
  for (const [mesh, binding] of state.meshes) release(mesh, binding, state);
  active.delete(root);
}

function bind(mesh: Mesh, state: FadeState): Binding {
  const original = mesh.material;
  const sources = new Set<Material>();
  const copyOne = (source: Material) => {
    let copy = state.copies.get(source);
    if (!copy) {
      const material = source.clone();
      // Three's clone omits shader extension callbacks.
      material.onBeforeCompile = source.onBeforeCompile;
      material.customProgramCacheKey = source.customProgramCacheKey;
      copy = { material, refs: 0 };
      state.copies.set(source, copy);
    }
    if (!sources.has(source)) { sources.add(source); copy.refs++; }
    return copy.material;
  };
  const faded = Array.isArray(original) ? original.map(copyOne) : copyOne(original);
  const binding = { original, faded, sources };
  mesh.material = faded;
  return binding;
}

/** Apply one final fade factor per actor per frame, rather than competing fades. */
export function setActorCameraFade(root: Object3D, factor: number) {
  if (!root.visible || !Number.isFinite(factor) || factor >= 0.99) {
    clearActorCameraFade(root);
    return;
  }
  const opacity = Math.max(0, factor);
  let state = active.get(root);
  if (!state) {
    state = { meshes: new Map(), copies: new Map(), onRemoved: () => clearActorCameraFade(root) };
    active.set(root, state);
    root.addEventListener('removed', state.onRemoved);
  }
  const current = state;
  const seen = new Set<Mesh>();
  root.traverse(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    seen.add(mesh);
    let binding = current.meshes.get(mesh);
    if (binding && mesh.material !== binding.faded) {
      release(mesh, binding, current);
      current.meshes.delete(mesh);
      binding = undefined;
    }
    if (!binding) current.meshes.set(mesh, bind(mesh, current));
  });
  for (const [mesh, binding] of current.meshes) {
    if (!seen.has(mesh)) { release(mesh, binding, current); current.meshes.delete(mesh); }
  }
  for (const [source, copy] of current.copies) {
    // Scale the cutoff with opacity so alpha-tested hair retains its silhouette.
    copy.material.opacity = source.opacity * opacity;
    copy.material.alphaTest = source.alphaTest * opacity;
    copy.material.transparent = true;
    copy.material.depthWrite = false;
  }
}

/** Existing companion corridor: 0.6m from camera, 0.4m from hero, 0.85m wide. */
export function companionCameraFactor(root: Object3D, camera: Vector3, hero: Vector3) {
  const dx = hero.x - camera.x, dy = hero.y - camera.y, dz = hero.z - camera.z;
  const length = Math.hypot(dx, dy, dz);
  if (!root.visible || !Number.isFinite(length) || length < 0.2) return 1;
  const world = root.getWorldPosition(root.position.clone());
  const x = world.x - camera.x, y = world.y - camera.y, z = world.z - camera.z;
  const along = (x * dx + y * dy + z * dz) / length;
  const t = Math.max(0, Math.min(1, along / length));
  const lateral = Math.hypot(x - dx * t, y - dy * t, z - dz * t);
  return along > 0.6 && along < length - 0.4 && lateral < 0.85 ? 0.28 : 1;
}

export function fadeCompanionForCamera(root: Object3D, camera: Vector3, hero: Vector3) {
  setActorCameraFade(root, companionCameraFactor(root, camera, hero));
}

function aimFactor(root: Object3D, camera: Vector3, direction: Vector3, otherwise: number) {
  const p = root.getWorldPosition(root.position.clone());
  const x = p.x - camera.x, y = p.y + 1 - camera.y, z = p.z - camera.z;
  const along = x * direction.x + y * direction.y + z * direction.z;
  const lateral = Math.hypot(x - direction.x * along, y - direction.y * along, z - direction.z * along);
  return along > 0 && along < 25 && lateral < 1.1 ? 0.1 : otherwise;
}

/** Family-only hook; use the existing normalized aim direction, never a second camera/pose clock.
 * When Adam is shoulder-carried he sits in the camera corridor — keep him opaque for contact reads. */
export function updateFamilyCameraFade(
  hero: Object3D,
  adam: Object3D,
  jacqueline: Object3D,
  camera: Vector3,
  aimDirection: Vector3 | null,
  opts?: { adamCarried?: boolean },
) {
  if (aimDirection) {
    setActorCameraFade(hero, aimFactor(hero, camera, aimDirection, 0.45));
    setActorCameraFade(adam, opts?.adamCarried ? 1 : aimFactor(adam, camera, aimDirection, 1));
    setActorCameraFade(jacqueline, aimFactor(jacqueline, camera, aimDirection, 1));
  } else {
    clearActorCameraFade(hero);
    const heroWorld = hero.getWorldPosition(hero.position.clone());
    if (opts?.adamCarried) clearActorCameraFade(adam);
    else fadeCompanionForCamera(adam, camera, heroWorld);
    fadeCompanionForCamera(jacqueline, camera, heroWorld);
  }
}
