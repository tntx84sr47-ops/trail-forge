/**
 * Realistic villagers: MakeHuman game_engine meshes (the hero skeleton) playing CMU mocap.
 * people-motion.ts owns the crossfade and the look-at. Three distances:
 *   under 12 m  — lod0, skinned, the full mesh
 *   12–26 m     — lod1, skinned and animated (not a frozen statue)
 *   past 26 m   — one instanced crowd mesh
 * ?npchuman=0 keeps the primitive villager. Hero and horse meshes are not touched.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { NpcState } from '@shared/index.ts';
import { BLEND_SEC, PeopleBlend, peopleLook } from './people-motion';
import { NPC_CROWD_M, NPC_CROWD_MAX, NPC_MID_M, NPC_NEAR_M, npcHumanOn, npcProfile, npcSurfaceOn, type NpcProfile } from './npc-human-plan';
import { blinkShut, conversation, faceMood, talkNod, visibleClip, type FaceMood, type Person } from './npc-day-visual';
import { dressVillager, loadScans, type ScanMaps } from './npc-surface';
import { villagerClipIn, villagerScene } from './npc-style';

export { NPC_CROWD_M, NPC_CROWD_MAX, NPC_MID_M, NPC_NEAR_M, npcHumanOn, npcProfile, npcSurfaceOn };

export const npcHumanStats = { loading: 0, ready: 0, lod0: 0, lod1: 0, crowd: 0, error: '', hidden: 0 };
if (typeof window !== 'undefined') (window as unknown as { __tfNpcHuman?: typeof npcHumanStats }).__tfNpcHuman = npcHumanStats;

const loader = new GLTFLoader();
const base = () => `${(import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}`;
const cache = new Map<string, Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF | null>>();

function load(url: string) {
  let p = cache.get(url);
  if (!p) {
    npcHumanStats.loading++;
    p = loader.loadAsync(url).then((g) => {
      npcHumanStats.ready++;
      return g;
    }).catch((e: unknown) => {
      npcHumanStats.error = String(e);
      return null;
    });
    cache.set(url, p);
  }
  return p;
}

let scansP: Promise<ScanMaps | null> | null = null;
function scans() {
  if (!scansP) {
    scansP = loadScans(`${base()}assets/npc/`).catch((e: unknown) => {
      npcHumanStats.error = String(e);
      return null;
    });
  }
  return scansP;
}

type Cast = {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  current: string;
  blend: PeopleBlend;
  head?: THREE.Object3D;
  neck?: THREE.Object3D;
  prevYaw: number;
  lid: { value: number };
  t: number;
};

const castOf = new WeakMap<THREE.Object3D, Cast>();

function hidePrimitive(group: THREE.Object3D) {
  const batch = group.userData.rigBatch as { meshes?: THREE.Object3D[] } | undefined;
  for (const m of batch?.meshes ?? []) m.visible = false;
  const hips = group.userData.hips as THREE.Object3D | undefined;
  if (hips) hips.visible = false;
  // The batched body is parented somewhere under the villager and draws in front of the scan.
  let hidden = 0;
  group.traverse((o) => {
    if (o === group) return;
    let p: THREE.Object3D | null = o;
    while (p && p !== group) {
      if (p.name === 'npc-human') return;
      p = p.parent;
    }
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.name === 'npc-seat') return;
    // Layer 30 is the rig-batch hidden layer: no camera draws it, even if a later pass sets visible.
    mesh.layers.set(30);
    mesh.visible = false;
    hidden++;
  });
  npcHumanStats.hidden += hidden;
}

async function mount(group: THREE.Object3D, profile: NpcProfile, lod: 0 | 1, id: string) {
  const url = `${base()}assets/npc/${profile}-lod${lod}.glb`;
  const gltf = await load(url);
  const maps = await scans();
  // A lod change can start a second load. Only the one still wanted may attach.
  if (!gltf || group.userData.npcHumanPending !== undefined && group.userData.npcHumanPending !== lod) return;
  if (group.userData.npcHumanLod === lod && group.userData.npcHumanModel) return;
  const drop: THREE.Object3D[] = [];
  group.children.forEach((c) => { if (c.name === 'npc-human') drop.push(c); });
  for (const prev of drop) group.remove(prev);
  castOf.delete(group);
  const model = cloneSkinned(gltf.scene);
  model.name = 'npc-human';
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.castShadow = true; m.frustumCulled = true; }
  });
  group.add(model);
  const lid = { value: 0 };
  const search = typeof location === 'undefined' ? '' : location.search;
  if (maps && npcSurfaceOn(search)) dressVillager(model, profile, id, maps, lid);
  const mixer = new THREE.AnimationMixer(model);
  const actions: Record<string, THREE.AnimationAction> = {};
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  const head = model.getObjectByName('head');
  const neck = model.getObjectByName('neck_01');
  castOf.set(group, { root: model, mixer, actions, current: '', blend: new PeopleBlend(), head, neck, prevYaw: group.rotation.y, lid, t: 0 });
  group.userData.npcHumanModel = model;
  group.userData.npcHumanLod = lod;
  hidePrimitive(group);
}

function clipFor(anim: string, turn: boolean): string {
  if (anim === 'run') return 'run';
  if (anim === 'walk') return 'walk';
  if (anim === 'talk') return 'talk';
  if (anim === 'sleep') return 'idle';
  if (turn) return 'turn';
  return 'idle';
}

function drive(group: THREE.Object3D, anim: string, mood: FaceMood, lookYaw: number, dt: number) {
  const c = castOf.get(group);
  if (!c) return;
  hidePrimitive(group);
  const turn = Math.abs(Math.atan2(Math.sin(group.rotation.y - c.prevYaw), Math.cos(group.rotation.y - c.prevYaw))) > 0.35 && anim === 'idle';
  c.prevYaw = group.rotation.y;
  const name = clipFor(anim, turn);
  c.blend.step(name, dt, { breath: 0, torsoRX: 0, torsoRY: 0, torsoRZ: 0, headRX: 0, headRY: 0, sLx: 0, sRx: 0, sLz: 0, sRz: 0, eLx: 0, eRx: 0 });
  const next = c.actions[name] ?? c.actions.idle;
  if (next && c.current !== name) {
    const prev = c.actions[c.current];
    next.reset().play();
    if (prev) prev.crossFadeTo(next, BLEND_SEC, false);
    c.current = name;
  }
  c.mixer.update(dt);
  c.t += dt;
  c.lid.value = blinkShut(typeof performance === 'undefined' ? c.t * 1000 : performance.now(), mood);
  const look = peopleLook(lookYaw, 0);
  c.head?.rotateY(look.headRY);
  c.head?.rotateX(talkNod(c.t, mood));
  c.neck?.rotateY(look.torsoRY);
}

type NpcLike = Pick<NpcState, 'id' | 'x' | 'z' | 'y' | 'yaw' | 'role' | 'profession' | 'gender' | 'taskKind' | 'cargo' | 'taskTargetId'> & { anim?: string };

function dayClip(n: NpcLike): string {
  const anim = n.anim === 'walk' || n.anim === 'idle' || n.anim === 'work' || n.anim === 'build' || n.anim === 'fight' ? n.anim : 'idle';
  return villagerClipIn({ ...n, anim }, villagerScene());
}

function present(n: NpcLike, people: readonly Person[], lookOf: (id: string) => number): { clip: string; mood: FaceMood; look: number } {
  const sc = villagerScene();
  const day = dayClip(n);
  const self = people.find((p) => p.id === n.id);
  const wet = sc.weather === 'rain' || sc.weather === 'storm';
  const weather = sc.weather ?? 'clear';
  const peer = self && !wet && !sc.night ? conversation(self, people) : null;
  const clip = visibleClip(n.anim ?? 'idle', day, peer !== null, weather);
  const mood = faceMood(clip, weather, n.taskTargetId ?? '');
  return { clip, mood, look: peer ? peer.yaw : lookOf(n.id) };
}

export function syncNpcHumans(
  group: THREE.Object3D,
  full: ReadonlyMap<string, THREE.Object3D>,
  npcs: readonly NpcLike[],
  focus: { x: number; z: number } | undefined,
  dt: number,
  lookOf: (id: string) => number,
) {
  const search = typeof location === 'undefined' ? '' : location.search;
  if (!npcHumanOn(search)) return;
  const fx = focus?.x ?? 0;
  const fz = focus?.z ?? 0;
  const dist = (n: NpcLike) => Math.hypot(n.x - fx, n.z - fz);
  npcHumanStats.lod0 = 0;
  npcHumanStats.lod1 = 0;
  npcHumanStats.hidden = 0;
  const mid = group.userData.npcMid as Map<string, THREE.Object3D> | undefined ?? new Map<string, THREE.Object3D>();
  group.userData.npcMid = mid;
  const people: Person[] = npcs.map((n) => ({
    id: n.id,
    x: n.x,
    z: n.z,
    yaw: n.yaw,
    clip: (n.anim ?? 'idle') === 'idle' && dayClip(n) !== 'talk' ? 'idle' : 'busy',
  }));

  for (const n of npcs) {
    const rig = full.get(n.id);
    if (!rig) continue;
    const d = dist(n);
    const lod: 0 | 1 = d < NPC_NEAR_M ? 0 : 1;
    if (rig.userData.npcHumanPending !== lod && (rig.userData.npcHumanLod !== lod || !rig.userData.npcHumanModel)) {
      rig.userData.npcHumanPending = lod;
      void mount(rig, npcProfile(n), lod, n.id).finally(() => { if (rig.userData.npcHumanPending === lod) rig.userData.npcHumanPending = undefined; });
    }
    const shown = present(n, people, lookOf);
    drive(rig, shown.clip, shown.mood, shown.look, dt);
    if (lod === 0) npcHumanStats.lod0++;
    else npcHumanStats.lod1++;
  }

  // 12–26 m and not already a full rig: an animated lod1, instead of the frozen far mesh.
  const want = npcs
    .filter((n) => !full.has(n.id))
    .map((n) => ({ n, d: dist(n) }))
    .filter((x) => x.d >= NPC_NEAR_M && x.d <= NPC_MID_M)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  const keep = new Set(want.map((x) => x.n.id));
  for (const [id, obj] of mid) {
    if (keep.has(id)) continue;
    group.remove(obj);
    castOf.delete(obj);
    mid.delete(id);
  }
  for (const { n } of want) {
    let obj = mid.get(n.id);
    if (!obj) {
      obj = new THREE.Group();
      obj.name = 'npc-mid-human';
      obj.userData.npcId = n.id;
      mid.set(n.id, obj);
      group.add(obj);
      void mount(obj, npcProfile(n), 1, n.id);
    }
    obj.position.set(n.x, n.y, n.z);
    obj.rotation.y = n.yaw;
    const shown = present(n, people, lookOf);
    drive(obj, shown.clip, shown.mood, shown.look, dt);
    npcHumanStats.lod1++;
  }

  // Past 26 m: one instanced mesh. Hide the frozen far meshes those people would have been.
  const farIds = new Set<string>();
  const crowdNpcs = npcs
    .filter((n) => !full.has(n.id) && !keep.has(n.id))
    .map((n) => ({ n, d: dist(n) }))
    .filter((x) => x.d > NPC_MID_M && x.d < NPC_CROWD_M)
    .sort((a, b) => a.d - b.d)
    .slice(0, NPC_CROWD_MAX);
  for (const x of crowdNpcs) farIds.add(x.n.id);
  for (const id of keep) farIds.add(id);
  group.traverse((o) => {
    if (o.name === 'npc-far' && farIds.has(o.userData.npcId as string)) o.visible = false;
  });
  void syncCrowd(group, crowdNpcs.map((x) => x.n));
  // Only a villager that already has the scan. Animals in this group keep their batch.
  group.traverse((o) => {
    if (o.name !== 'rig-batch') return;
    if (!o.parent?.getObjectByName('npc-human')) return;
    o.visible = false;
    (o as THREE.Mesh).layers.set(30);
  });
}

async function syncCrowd(group: THREE.Object3D, npcs: NpcLike[]) {
  const gltf = await load(`${base()}assets/npc/crowd.glb`);
  if (!gltf) return;
  let inst = group.userData.npcCrowd as THREE.InstancedMesh | undefined;
  if (!inst) {
    let src: THREE.Mesh | null = null;
    gltf.scene.traverse((o) => { if (!src && (o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
    if (!src) return;
    const mat = (src.material as THREE.Material).clone();
    inst = new THREE.InstancedMesh(src.geometry, mat, NPC_CROWD_MAX);
    inst.name = 'npc-crowd';
    inst.count = 0;
    inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NPC_CROWD_MAX * 3), 3);
    group.add(inst);
    group.userData.npcCrowd = inst;
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const color = new THREE.Color();
  inst.count = npcs.length;
  npcs.forEach((n, i) => {
    p.set(n.x, n.y, n.z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), n.yaw);
    const sc = n.role === 'child' || n.profession === 'child' ? 0.72 : n.role === 'elder' || n.profession === 'elder' ? 0.96 : 1;
    s.setScalar(sc);
    m.compose(p, q, s);
    inst!.setMatrixAt(i, m);
    color.set(n.gender === 'f' ? '#6a5344' : '#4a3428');
    inst!.setColorAt(i, color);
  });
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  npcHumanStats.crowd = npcs.length;
}
