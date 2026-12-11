import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CharacterRig } from './character';

/**
 * HERO v2 (H10 contract, data/hero-v2/rig-contract.json): a character authored in Blender and exported as GLB is mounted on the adult
 * hero and DRIVEN BY THE GAME'S OWN JOINTS. Poser, Grounding (foot IK), the gear sockets and the held tool keep working unchanged: every
 * frame the rotation of each old joint (identity at rest, parent-frame Euler) is copied onto the matching bone of the new skeleton:
 *   boneLocal = restLocal * (R^-1 * e * R)      e = old joint rotation, R = the bone's rest rotation in the model frame
 * (a bone exported from Blender has a non-identity rest rotation, e is expressed in the game's identity-rest frame).
 *
 * Opt-in: `?herov2=<name>` loads assets/hero-v2/<name>.glb ([a-z0-9-] only). No flag = nothing is loaded and nothing changes.
 * The old hero meshes are hidden (not removed) while it is mounted and restored when it is released.
 */
const BONES: { bone: string; joint: (r: Joints) => THREE.Object3D | undefined }[] = [
  { bone: 'H_torso', joint: (r) => r.torso },
  { bone: 'H_head', joint: (r) => r.head },
  { bone: 'H_armL_shoulder', joint: (r) => r.armLs },
  { bone: 'H_armL_elbow', joint: (r) => r.armLe },
  { bone: 'H_armR_shoulder', joint: (r) => r.armRs },
  { bone: 'H_armR_elbow', joint: (r) => r.armRe },
  { bone: 'H_legL_hip', joint: (r) => r.legLh },
  { bone: 'H_legL_knee', joint: (r) => r.legLk },
  { bone: 'H_legL_foot', joint: (r) => r.legLf },
  { bone: 'H_legR_hip', joint: (r) => r.legRh },
  { bone: 'H_legR_knee', joint: (r) => r.legRk },
  { bone: 'H_legR_foot', joint: (r) => r.legRf },
];

interface Joints {
  body: THREE.Object3D;
  torso?: THREE.Object3D; head?: THREE.Object3D;
  armLs?: THREE.Object3D; armLe?: THREE.Object3D; armRs?: THREE.Object3D; armRe?: THREE.Object3D;
  legLh?: THREE.Object3D; legLk?: THREE.Object3D; legLf?: THREE.Object3D; legRh?: THREE.Object3D; legRk?: THREE.Object3D; legRf?: THREE.Object3D;
}

export const heroV2Stats = { requested: 0, mounted: 0, active: 0, bones: 0, meshes: 0, vertices: 0, hiddenOld: 0, frames: 0, maxBoneDeg: 0, ms: 0, url: '', error: '' };
if (typeof window !== 'undefined') (window as unknown as { __tfHeroV2?: unknown }).__tfHeroV2 = heroV2Stats;

interface V2 {
  state: 'loading' | 'active' | 'failed' | 'released';
  model?: THREE.Object3D;
  links: { bone: THREE.Object3D; joint: THREE.Object3D; restLocal: THREE.Quaternion; restInv: THREE.Quaternion; rest: THREE.Quaternion }[];
  hidden: THREE.Object3D[];
}

/** `?herov2=name` -> `name`, or null. */
export function heroV2Name(search: string): string | null {
  const v = new URLSearchParams(search).get('herov2');
  return v && /^[a-z0-9-]{1,48}$/.test(v) ? v : null;
}

function joints(root: THREE.Object3D): Joints | null {
  const body = root.getObjectByName('hero-body');
  const par = (n: string) => root.getObjectByName(n)?.parent ?? undefined;
  const torso = par('gear-vest');
  const head = par('gear-hat');
  if (!body || !torso || !head) return null;
  const armLe = par('gear-glove-l'), armRe = par('gear-glove-r');
  const legLf = par('gear-boot-l'), legRf = par('gear-boot-r');
  return {
    body, torso, head,
    armLe, armLs: armLe?.parent ?? undefined, armRe, armRs: armRe?.parent ?? undefined,
    legLf, legLk: legLf?.parent ?? undefined, legLh: legLf?.parent?.parent ?? undefined,
    legRf, legRk: legRf?.parent ?? undefined, legRh: legRf?.parent?.parent ?? undefined,
  };
}

const loader = new GLTFLoader();
const assetUrl = (name: string) => `${(import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}assets/hero-v2/${name}.glb`;

function release(rig: CharacterRig, v: V2): void {
  if (v.state === 'active') heroV2Stats.active--;
  v.state = 'released';
  if (v.model) {
    v.model.removeFromParent();
    v.model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) { m.geometry.dispose(); const mat = m.material as THREE.Material | THREE.Material[]; (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose()); }
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).skeleton.dispose();
    });
  }
  for (const o of v.hidden) o.visible = true;
  v.hidden.length = 0;
  void rig;
}

async function mount(rig: CharacterRig, v: V2, name: string): Promise<void> {
  const t0 = performance.now();
  const j = joints(rig.root);
  if (!j) throw new Error('not an adult hero rig (no hero-body / gear sockets)');
  const gltf = await loader.loadAsync(assetUrl(name));
  if (v.state === 'released') { gltf.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); return; }
  const model = gltf.scene;
  model.name = 'hero-v2';
  j.body.add(model);
  model.updateMatrixWorld(true);
  const modelInv = new THREE.Quaternion().copy(model.getWorldQuaternion(new THREE.Quaternion())).invert();
  const tmp = new THREE.Quaternion();
  for (const { bone, joint } of BONES) {
    const b = model.getObjectByName(bone);
    const jo = joint(j);
    if (!b || !jo) throw new Error(`contract bone ${bone} ${b ? 'has no matching game joint' : 'is missing in the GLB'}`);
    const rest = new THREE.Quaternion().multiplyQuaternions(modelInv, b.getWorldQuaternion(tmp));
    v.links.push({ bone: b, joint: jo, restLocal: b.quaternion.clone(), rest, restInv: rest.clone().invert() });
  }
  let meshes = 0, verts = 0;
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    o.userData.noRigBatch = true;
    if (m.isMesh) { meshes++; verts += m.geometry.getAttribute('position').count; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
  });
  // hide the old art of the adult hero (meshes directly under the joints and the hair group); sockets, gear and the held tool stay
  const hide = (o: THREE.Object3D) => { if (o.visible) { o.visible = false; v.hidden.push(o); } };
  for (const jo of new Set([j.torso, j.head, j.armLs, j.armLe, j.armRs, j.armRe, j.legLh, j.legLk, j.legLf, j.legRh, j.legRk, j.legRf])) {
    if (!jo) continue;
    for (const c of jo.children) if ((c as THREE.Mesh).isMesh && !c.name.startsWith('art-')) hide(c);
  }
  const hair = rig.root.getObjectByName('hero-hair');
  if (hair) hide(hair);
  v.model = model;
  v.state = 'active';
  heroV2Stats.mounted++;
  heroV2Stats.active++;
  heroV2Stats.bones = v.links.length;
  heroV2Stats.meshes = meshes;
  heroV2Stats.vertices = verts;
  heroV2Stats.hiddenOld = v.hidden.length;
  heroV2Stats.ms = Math.round((performance.now() - t0) * 10) / 10;
}

const q = new THREE.Quaternion();
const e = new THREE.Quaternion();
function drive(v: V2): void {
  let maxDeg = 0;
  for (const l of v.links) {
    e.copy(l.joint.quaternion);
    q.copy(l.restInv).multiply(e).multiply(l.rest); // R^-1 * e * R
    l.bone.quaternion.copy(l.restLocal).multiply(q);
    const deg = 2 * Math.acos(Math.min(1, Math.abs(e.w))) * (180 / Math.PI);
    if (deg > maxDeg) maxDeg = deg;
  }
  heroV2Stats.frames++;
  if (maxDeg > heroV2Stats.maxBoneDeg) heroV2Stats.maxBoneDeg = maxDeg;
}

/** Called once per frame after the hero's own pose update (next to syncHeroArt). Mounts on first call when the flag is present. */
export function syncHeroV2(rig: CharacterRig): void {
  if (typeof location === 'undefined') return;
  const name = heroV2Name(location.search);
  const ud = rig.root.userData as { heroV2?: V2 };
  let v = ud.heroV2;
  if (!name || rig.root.name !== 'char-hero-adult') {
    if (v) { release(rig, v); delete ud.heroV2; }
    return;
  }
  if (!v) {
    v = { state: 'loading', links: [], hidden: [] };
    ud.heroV2 = v;
    heroV2Stats.requested++;
    heroV2Stats.url = assetUrl(name);
    mount(rig, v, name).catch((error: unknown) => { v!.state = 'failed'; heroV2Stats.error = String(error); });
    return;
  }
  if (v.state === 'active') drive(v);
}
