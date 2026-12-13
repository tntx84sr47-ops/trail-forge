import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CharacterRig } from './character';
import { LifeFrameLayer, type LifePosePort, type LifeSignals, neutralLife } from './hero-v2-life.ts';

/**
 * HERO v2 (H10 contract, data/hero-v2/rig-contract.json): a character authored in Blender and exported as GLB is mounted on the adult
 * hero and DRIVEN BY THE GAME'S OWN JOINTS. Poser, Grounding (foot IK), the gear sockets and the held tool keep working unchanged: every
 * frame the rotation of each old joint (identity at rest, parent-frame Euler) is copied onto the matching bone(s) of the new skeleton:
 *   boneLocal = restLocal * (R^-1 * e * R)      e = old joint rotation (a fraction of it for chains), R = the bone's rest rotation in the model frame
 * (a bone exported from Blender has a non-identity rest rotation, e is expressed in the game's identity-rest frame).
 *
 * Two skeletons are understood, detected by bone names:
 *  - the contract dummy (`H_*` bones, positions already equal to the old joints), and
 *  - the real character built from the CC0 MakeHuman data (`game_engine` rig: spine_01..03, neck_01, head, upperarm_l, ...): the old joints
 *    ADOPT the rest positions of the new bones (so Grounding / Poser use the real leg and arm lengths) and give them back on release.
 * Opt-in: `?herov2=<name>` loads assets/hero-v2/<name>.glb ([a-z0-9-] only). No flag = nothing is loaded and nothing changes.
 * The old hero meshes are hidden (not removed) while it is mounted and restored when it is released.
 */
type JointKey = 'torso' | 'head' | 'armLs' | 'armLe' | 'armRs' | 'armRe' | 'legLh' | 'legLk' | 'legLf' | 'legRh' | 'legRk' | 'legRf';
interface Spec { joint: JointKey; bones: { name: string; frac: number }[]; place?: string }

const SPEC_DUMMY: Spec[] = [
  { joint: 'torso', bones: [{ name: 'H_torso', frac: 1 }] },
  { joint: 'head', bones: [{ name: 'H_head', frac: 1 }] },
  { joint: 'armLs', bones: [{ name: 'H_armL_shoulder', frac: 1 }] }, { joint: 'armLe', bones: [{ name: 'H_armL_elbow', frac: 1 }] },
  { joint: 'armRs', bones: [{ name: 'H_armR_shoulder', frac: 1 }] }, { joint: 'armRe', bones: [{ name: 'H_armR_elbow', frac: 1 }] },
  { joint: 'legLh', bones: [{ name: 'H_legL_hip', frac: 1 }] }, { joint: 'legLk', bones: [{ name: 'H_legL_knee', frac: 1 }] }, { joint: 'legLf', bones: [{ name: 'H_legL_foot', frac: 1 }] },
  { joint: 'legRh', bones: [{ name: 'H_legR_hip', frac: 1 }] }, { joint: 'legRk', bones: [{ name: 'H_legR_knee', frac: 1 }] }, { joint: 'legRf', bones: [{ name: 'H_legR_foot', frac: 1 }] },
];
/** MakeHuman `game_engine` rig: the torso bend is shared by the three spine bones, the head turn by neck and head. */
const SPEC_MH: Spec[] = [
  { joint: 'torso', place: 'spine_01', bones: [{ name: 'spine_01', frac: 0.4 }, { name: 'spine_02', frac: 0.3 }, { name: 'spine_03', frac: 0.3 }] },
  { joint: 'head', place: 'neck_01', bones: [{ name: 'neck_01', frac: 0.35 }, { name: 'head', frac: 0.65 }] },
  { joint: 'armLs', place: 'upperarm_l', bones: [{ name: 'upperarm_l', frac: 1 }] }, { joint: 'armLe', place: 'lowerarm_l', bones: [{ name: 'lowerarm_l', frac: 1 }] },
  { joint: 'armRs', place: 'upperarm_r', bones: [{ name: 'upperarm_r', frac: 1 }] }, { joint: 'armRe', place: 'lowerarm_r', bones: [{ name: 'lowerarm_r', frac: 1 }] },
  { joint: 'legLh', place: 'thigh_l', bones: [{ name: 'thigh_l', frac: 1 }] }, { joint: 'legLk', place: 'calf_l', bones: [{ name: 'calf_l', frac: 1 }] }, { joint: 'legLf', place: 'foot_l', bones: [{ name: 'foot_l', frac: 1 }] },
  { joint: 'legRh', place: 'thigh_r', bones: [{ name: 'thigh_r', frac: 1 }] }, { joint: 'legRk', place: 'calf_r', bones: [{ name: 'calf_r', frac: 1 }] }, { joint: 'legRf', place: 'foot_r', bones: [{ name: 'foot_r', frac: 1 }] },
];
/** hand-held sockets hang under the elbow joints: they follow the wrist of the new arm */
const HAND_SOCKETS: { name: string; side: 'l' | 'r' }[] = [
  { name: 'offhand', side: 'l' }, { name: 'gear-glove-l', side: 'l' }, { name: 'hero-held-tool', side: 'r' }, { name: 'gear-glove-r', side: 'r' },
];

/** Baked clothes / hair give way to what the player actually WEARS: a worn item on a gear socket hides the baked part it replaces (a vest goes over the baked shirt, so the shirt stays). */
const GEAR_HIDES: { socket: string; materials: string[] }[] = [
  { socket: 'gear-hat', materials: ['H_Hair', 'H_HairCards'] },
  // H15 LOD material merges: trousers→H_Cloth, boots+sole→H_Footwear (same hide rules).
  { socket: 'gear-pants', materials: ['H_Trousers', 'H_Cloth'] },
  { socket: 'gear-boot-l', materials: ['H_Boots', 'H_Sole', 'H_Footwear'] },
  { socket: 'gear-boot-r', materials: ['H_Boots', 'H_Sole', 'H_Footwear'] },
];

type Joints = { body: THREE.Object3D } & Partial<Record<JointKey, THREE.Object3D>>;

export type H12Action = 'gather' | 'craft' | 'carry' | 'mount';

export const heroV2Stats = {
  requested: 0, mounted: 0, active: 0, skeleton: '', bones: 0, meshes: 0, vertices: 0, hiddenOld: 0, frames: 0, maxBoneDeg: 0, ms: 0, url: '', error: '', heightM: 0, handAnchors: 0, soleLiftMm: 0,
  // H13 life layer (idle performance signals; presentation-only)
  life: 0, lifeIdle: 0, lifeBreath: 0, lifeBlink: 0, lifeYaw: 0,
  // H12 same-asset action clip playback (opt-out: ?h12play=0)
  h12Ready: 0, h12Clip: '' as string, h12Playing: 0, h12Frames: 0,
  /** QA: current mixer time / clip duration (seconds). */
  h12Time: 0, h12Duration: 0,
  /** QA/e2e override: 'gather'|'craft'|'carry'|'mount' — sticky until cleared. */
  forceH12: '' as string,
};
if (typeof window !== 'undefined') (window as unknown as { __tfHeroV2?: unknown }).__tfHeroV2 = heroV2Stats;

interface Link { bones: { bone: THREE.Object3D; frac: number; restLocal: THREE.Quaternion; rest: THREE.Quaternion; restInv: THREE.Quaternion }[]; joint: THREE.Object3D }
interface HandAnchor { socket: THREE.Object3D; wrist: THREE.Bone; offset: THREE.Vector3 }
interface V2 {
  state: 'loading' | 'active' | 'failed' | 'released';
  name?: string;
  model?: THREE.Object3D;
  links: Link[];
  hidden: THREE.Object3D[];
  moved: { o: THREE.Object3D; p: THREE.Vector3 }[];
  handAnchors: HandAnchor[];
  torsoRest?: { joint: THREE.Object3D; y: number };
  gear?: { mesh: THREE.Mesh; socks: THREE.Object3D[] }[];
  gearAt?: number;
  life?: LifeFrameLayer;
  lastLife?: LifeSignals;
  /** H12: AnimationMixer on the mounted model; clips are same-asset bone tracks. */
  h12?: {
    mixer: THREE.AnimationMixer;
    clips: Partial<Record<H12Action, THREE.AnimationClip>>;
    action: THREE.AnimationAction | null;
    current: H12Action | null;
    loading: boolean;
  };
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
const baseUrl = () => `${(import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}`;
const assetUrl = (name: string) => `${baseUrl()}assets/hero-v2/${name}.glb`;
const h12ClipUrl = (base: string, action: H12Action) => `${baseUrl()}assets/hero-v2/actions/${base}-${action}-h12.glb`;

/** Starter family (incl. LOD tiers) shares one set of H12 same-asset clips. */
function starterClipBase(name: string): string | null {
  const m = name.match(/^(hero-g1-father-a-starter)(?:-(?:high|medium|low))?$/);
  return m ? m[1] : null;
}

function h12PlayEnabled(search: string): boolean {
  const v = new URLSearchParams(search).get('h12play');
  return v !== '0' && v !== 'off' && v !== 'false';
}

/** Drop Root tracks — game owns character root placement. */
function stripRootTracks(clip: THREE.AnimationClip): THREE.AnimationClip {
  const tracks = clip.tracks.filter((t) => !/^Root\./i.test(t.name));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

function resolveH12Action(anim: string): H12Action | null {
  const forced = heroV2Stats.forceH12;
  if (forced === 'gather' || forced === 'craft' || forced === 'carry' || forced === 'mount') return forced;
  const st = (typeof window !== 'undefined'
    ? (window as unknown as { __tf?: { state?: {
      horses?: { mounted?: boolean }[];
      companion?: { carried?: boolean };
      craftQueue?: unknown[];
      player?: { work?: { kind?: string } | null };
    } } }).__tf?.state
    : undefined);
  if (!st) return null;
  if (st.horses?.some((h) => h.mounted)) return 'mount';
  if (st.companion?.carried) return 'carry';
  if ((st.craftQueue?.length ?? 0) > 0) return 'craft';
  // Any active gather/work session — anim name flickers across chop/swing/use_tool.
  if (st.player?.work) return 'gather';
  void anim;
  return null;
}

async function loadH12Clips(v: V2, model: THREE.Object3D, base: string): Promise<void> {
  const mixer = new THREE.AnimationMixer(model);
  const clips: Partial<Record<H12Action, THREE.AnimationClip>> = {};
  v.h12 = { mixer, clips, action: null, current: null, loading: true };
  const actions: H12Action[] = ['gather', 'craft', 'carry', 'mount'];
  await Promise.all(actions.map(async (action) => {
    try {
      const gltf = await loader.loadAsync(h12ClipUrl(base, action));
      const src = gltf.animations[0];
      if (src) clips[action] = stripRootTracks(src);
      // discard mesh payload — we only needed the AnimationClip
      gltf.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          const mat = m.material as THREE.Material | THREE.Material[];
          (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose());
        }
      });
    } catch {
      /* clip missing for this action — leave unset */
    }
  }));
  if (v.state === 'released') return;
  v.h12.loading = false;
  heroV2Stats.h12Ready = Object.keys(clips).length;
}

/** H13: bone-only LifePosePort — no guessed morph names; blink/speech omitted until H05 morphs exist. */
function makeLifePort(model: THREE.Object3D): LifePosePort | null {
  const head = model.getObjectByName('head') as THREE.Bone | undefined;
  const spine = model.getObjectByName('spine_03') as THREE.Bone | undefined;
  const spine1 = model.getObjectByName('spine_01') as THREE.Bone | undefined;
  if (!head?.isBone || !spine?.isBone || !spine1?.isBone) return null;
  const eul = new THREE.Euler(0, 0, 0, 'YXZ');
  const q = new THREE.Quaternion();
  return {
    capture() {
      const h = head.quaternion.clone();
      const s = spine.quaternion.clone();
      const s1 = spine1.quaternion.clone();
      return () => {
        head.quaternion.copy(h);
        spine.quaternion.copy(s);
        spine1.quaternion.copy(s1);
      };
    },
    apply(signals) {
      eul.set(signals.pitch * 0.2, signals.yaw, 0);
      head.quaternion.multiply(q.setFromEuler(eul));
      eul.set(signals.breath * 0.025, 0, 0);
      spine.quaternion.multiply(q.setFromEuler(eul));
      eul.set(0, signals.idleShift * 0.02, 0);
      spine1.quaternion.multiply(q.setFromEuler(eul));
    },
  };
}

function release(rig: CharacterRig, v: V2): void {
  if (v.state === 'released') return;
  if (v.state === 'active') heroV2Stats.active--;
  v.state = 'released';
  v.life?.dispose();
  v.life = undefined;
  v.lastLife = undefined;
  if (v.h12) {
    v.h12.action?.stop();
    v.h12.mixer.stopAllAction();
    v.h12 = undefined;
  }
  heroV2Stats.h12Ready = 0;
  heroV2Stats.h12Clip = '';
  heroV2Stats.h12Playing = 0;
  if (v.model) {
    v.model.removeFromParent();
    v.model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) { m.geometry.dispose(); const mat = m.material as THREE.Material | THREE.Material[]; (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose()); }
      if (m.isSkinnedMesh) m.skeleton.dispose();
    });
  }
  for (const o of v.hidden) o.visible = true;
  v.hidden.length = 0;
  for (const m of v.moved) {
    if (m.o === v.torsoRest?.joint) {
      m.o.position.x = m.p.x;
      m.o.position.z = m.p.z;
    } else m.o.position.copy(m.p);
  }
  if (v.torsoRest) rig.poser?.setTorsoRestY(v.torsoRest.y);
  v.torsoRest = undefined;
  v.moved.length = 0;
  v.links.length = 0;
  v.handAnchors.length = 0;
  v.gear = undefined;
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
  j.body.updateWorldMatrix(true, true);
  const mh = !!model.getObjectByName('spine_01');
  const spec = mh ? SPEC_MH : SPEC_DUMMY;
  heroV2Stats.skeleton = mh ? 'makehuman-game-engine' : 'contract-dummy';
  // Compose local rest rotations without decomposing nonuniform world scale (H10 selective).
  const restInBody = (b: THREE.Object3D) => {
    const rest = new THREE.Quaternion();
    let p: THREE.Object3D | null = b;
    for (; p && p !== j.body; p = p.parent) rest.premultiply(p.quaternion);
    if (p !== j.body) throw new Error('bone outside hero body');
    return rest.normalize();
  };
  const bodyInv = new THREE.Matrix4().copy(j.body.matrixWorld).invert();
  const restPos = (b: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(bodyInv); // hero-body local
  for (const s of spec) {
    const jo = j[s.joint];
    if (!jo) throw new Error(`game joint ${s.joint} is missing`);
    const bones = s.bones.map(({ name: bn, frac }) => {
      const b = model.getObjectByName(bn);
      if (!b || !(b as THREE.Bone).isBone) throw new Error(`bone ${bn} is missing in the GLB`);
      const rest = restInBody(b);
      return { bone: b, frac, restLocal: b.quaternion.clone(), rest, restInv: rest.clone().invert() };
    });
    v.links.push({ bones, joint: jo });
  }
  if (mh) {
    // the old joints adopt the new bones' rest positions (offsets relative to their old parent joint, identity rotations at rest)
    const place = new Map<THREE.Object3D, THREE.Vector3>();
    for (const s of spec) {
      const placeBone = model.getObjectByName(s.place!);
      if (!placeBone) throw new Error(`place bone ${s.place} is missing in the GLB`);
      place.set(j[s.joint]!, restPos(placeBone));
    }
    for (const [jo, p] of place) {
      const parentPos = jo.parent && place.has(jo.parent) ? place.get(jo.parent)! : new THREE.Vector3();
      v.moved.push({ o: jo, p: jo.position.clone() });
      const local = p.clone().sub(parentPos);
      if (jo === j.torso && rig.poser) {
        v.torsoRest = { joint: jo, y: rig.poser.setTorsoRestY(local.y) };
        jo.position.x = local.x;
        jo.position.z = local.z;
      } else jo.position.copy(local);
    }
    for (const hs of HAND_SOCKETS) {
      const sock = rig.root.getObjectByName(hs.name);
      const parent = hs.side === 'l' ? j.armLe : j.armRe;
      const hand = model.getObjectByName(`hand_${hs.side}`) as THREE.Bone | undefined;
      if (!sock || !parent || sock.parent !== parent || !hand?.isBone) continue;
      v.moved.push({ o: sock, p: sock.position.clone() });
      // Follow the live MH wrist each frame (H10 handAnchors); keep L/R mapping from main.
      const offset = new THREE.Vector3(sock.position.x, -0.02, sock.position.z)
        .applyQuaternion(restInBody(hand).invert());
      v.handAnchors.push({ socket: sock, wrist: hand, offset });
    }
    const box = new THREE.Box3().setFromObject(model);
    heroV2Stats.heightM = Math.round((box.max.y - box.min.y) * 1000) / 1000;
  }
  let meshes = 0, verts = 0;
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    o.userData.noRigBatch = true;
    if (m.isMesh) { meshes++; verts += m.geometry.getAttribute('position').count; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
  });
  // hide the old art of the adult hero (meshes directly under the joints and the hair group); sockets, gear and the held tool stay
  const hide = (o: THREE.Object3D) => { if (o.visible) { o.visible = false; v.hidden.push(o); } };
  for (const jo of new Set(Object.entries(j).filter(([k]) => k !== 'body').map(([, o]) => o as THREE.Object3D))) {
    for (const c of jo.children) if ((c as THREE.Mesh).isMesh && !c.name.startsWith('art-')) hide(c);
  }
  const hair = rig.root.getObjectByName('hero-hair');
  if (hair) hide(hair);
  const byMesh = new Map<THREE.Mesh, THREE.Object3D[]>();
  for (const g of GEAR_HIDES) {
    const sock = rig.root.getObjectByName(g.socket);
    if (!sock) continue;
    model.traverse((o) => { const m = o as THREE.Mesh; const mat = m.material as THREE.Material | undefined; if (m.isMesh && mat && g.materials.includes(mat.name)) byMesh.set(m, [...(byMesh.get(m) ?? []), sock]); });
  }
  v.gear = [...byMesh].map(([mesh, socks]) => ({ mesh, socks }));
  v.model = model;
  v.name = name;
  if (mh) {
    const port = makeLifePort(model);
    if (port) {
      v.life = new LifeFrameLayer((name.length * 2654435761) >>> 0, port);
      heroV2Stats.life = 1;
    }
    const clipBase = starterClipBase(name);
    if (clipBase && h12PlayEnabled(typeof location !== 'undefined' ? location.search : '')) {
      void loadH12Clips(v, model, clipBase).catch((error: unknown) => {
        heroV2Stats.error = heroV2Stats.error || `h12:${String(error)}`;
      });
    }
  }
  drive(v); // first visible frame is posed, not bind-pose
  // H11: after first posed frame, lift so mesh soles meet the ground under the ankle.
  // Whole-model translate cannot change sole↔foot gap (skinned); use ankle height (~80 mm) as the
  // expected foot_l clearance so soles land near terrain instead of sinking ~cm.
  if (mh && model) {
    model.updateWorldMatrix(true, true);
    const foot = model.getObjectByName('foot_l') as THREE.Bone | undefined;
    if (foot?.isBone) {
      const footWorld = new THREE.Vector3();
      foot.getWorldPosition(footWorld);
      let minY = Infinity;
      model.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || !m.geometry?.getAttribute('position')) return;
        m.updateWorldMatrix(true, false);
        const pos = m.geometry.getAttribute('position');
        const v3 = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
          v3.fromBufferAttribute(pos, i);
          m.localToWorld(v3);
          if (v3.y < minY) minY = v3.y;
        }
      });
      if (Number.isFinite(minY)) {
        const ankleM = 0.08; // boot ankle ≈ 80 mm above sole (idle plant)
        const lift = footWorld.y - ankleM - minY;
        if (Number.isFinite(lift) && Math.abs(lift) < 0.08) {
          model.position.y += lift;
          heroV2Stats.soleLiftMm = Math.round(lift * 1000);
        }
      }
    }
  }
  v.state = 'active';
  heroV2Stats.mounted++;
  heroV2Stats.active++;
  heroV2Stats.bones = v.links.reduce((n, l) => n + l.bones.length, 0);
  heroV2Stats.meshes = meshes;
  heroV2Stats.vertices = verts;
  heroV2Stats.hiddenOld = v.hidden.length;
  heroV2Stats.handAnchors = v.handAnchors.length;
  heroV2Stats.ms = Math.round((performance.now() - t0) * 10) / 10;
}

const q = new THREE.Quaternion();
const e = new THREE.Quaternion();
const ident = new THREE.Quaternion();
const wristWorld = new THREE.Vector3();

/** Fallback wrist-local palm point if finger bones are missing. */
const H12_PALM_GRIP = new THREE.Vector3(0.008, -0.11, 0.028);
const _gripA = new THREE.Vector3();
const _gripB = new THREE.Vector3();
const _gripC = new THREE.Vector3();
const _qHand = new THREE.Quaternion();
const _qParent = new THREE.Quaternion();
/** MH hand → tool: handle runs along -Y in tool space; mild pitch so chop reads upright. */
const _qToolCorr = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0, 'XYZ'));

/**
 * World point inside the right-hand curl (middle proximal ↔ thumb), then
 * pulled toward hand_r so the handle seats in the palm instead of floating
 * in front of the fingers.
 */
function rightPalmContact(model: THREE.Object3D | undefined): THREE.Vector3 | null {
  if (!model) return null;
  const mid = model.getObjectByName('middle_01_r');
  const tipM = model.getObjectByName('middle_03_r') ?? model.getObjectByName('middle_02_r');
  const tipI = model.getObjectByName('index_03_r') ?? model.getObjectByName('index_02_r');
  const th = model.getObjectByName('thumb_01_r') ?? model.getObjectByName('thumb_02_r');
  if (!mid || !th) return null;
  mid.getWorldPosition(_gripA);
  th.getWorldPosition(_gripB);
  // Bias toward middle proximal (finger curl) so the handle seats inside the fist.
  wristWorld.copy(_gripA).lerp(_gripB, 0.12);
  const hand = model.getObjectByName('hand_r');
  if (hand) {
    // Palm seat, then mid/tip nudge so distal tips close residual tip air.
    hand.getWorldPosition(_gripC);
    wristWorld.lerp(_gripC, 0.36);
    wristWorld.lerp(_gripA, 0.25);
    if (tipM) {
      tipM.getWorldPosition(_gripC);
      if (tipI) {
        tipI.getWorldPosition(_gripA);
        // Dual-tip average — index bias for residual tip air after palm seat
        _gripC.lerp(_gripA, 0.65);
      }
      // Soft pull toward curled tips — closes gather tip cm without yanking off palm.
      wristWorld.lerp(_gripC, 0.82);
      // Mild palm recovery so hand_r gap does not float while tips stay tight.
      hand.getWorldPosition(_gripA);
      wristWorld.lerp(_gripA, 0.09);
    }
  }
  return wristWorld;
}

function driveSockets(v: V2): void {
  const grip = v.h12?.current === 'gather' || v.h12?.current === 'craft';
  for (const { socket, wrist, offset } of v.handAnchors) {
    if (!socket.parent) continue;
    if (grip && socket.name === 'hero-held-tool') {
      const contact = rightPalmContact(v.model);
      if (contact) {
        socket.parent.worldToLocal(contact);
        socket.position.copy(contact);
        // Socket lives under the old elbow — sync orientation to MH hand_r so the
        // handle follows the fist instead of resting at identity under armRe.
        const hand = v.model?.getObjectByName('hand_r');
        if (hand) {
          hand.getWorldQuaternion(_qHand);
          socket.parent.getWorldQuaternion(_qParent);
          socket.quaternion.copy(_qParent).invert().multiply(_qHand).multiply(_qToolCorr);
        }
        continue;
      }
      wristWorld.copy(H12_PALM_GRIP);
    } else {
      wristWorld.copy(offset);
    }
    wrist.localToWorld(wristWorld);
    socket.parent.worldToLocal(wristWorld);
    socket.position.copy(wristWorld);
  }
  const now = performance.now();
  if (v.gear && now - (v.gearAt ?? 0) > 200) {  // 5 Hz is plenty for equip / unequip
    v.gearAt = now;
    for (const g of v.gear) g.mesh.visible = !g.socks.some((sk) => sk.children.some((c) => c.visible));
  }
}

function driveBones(v: V2): number {
  let maxDeg = 0;
  for (const l of v.links) {
    for (const b of l.bones) {
      e.copy(ident).slerp(l.joint.quaternion, b.frac);
      q.copy(b.restInv).multiply(e).multiply(b.rest); // R^-1 * e * R
      b.bone.quaternion.copy(b.restLocal).multiply(q);
    }
    const w = Math.min(1, Math.abs(l.joint.quaternion.w));
    const deg = 2 * Math.acos(w) * (180 / Math.PI);
    if (deg > maxDeg) maxDeg = deg;
  }
  return maxDeg;
}

function drive(v: V2): void {
  const maxDeg = driveBones(v);
  driveSockets(v);
  heroV2Stats.frames++;
  if (maxDeg > heroV2Stats.maxBoneDeg) heroV2Stats.maxBoneDeg = maxDeg;
}

function stopH12(v: V2): void {
  if (!v.h12) return;
  v.h12.mixer.stopAllAction();
  v.h12.action = null;
  v.h12.current = null;
  heroV2Stats.h12Clip = '';
  heroV2Stats.h12Playing = 0;
  heroV2Stats.h12Time = 0;
  heroV2Stats.h12Duration = 0;
}

function playH12(v: V2, action: H12Action, dt: number): boolean {
  const h = v.h12;
  if (!h || h.loading) return false;
  const clip = h.clips[action];
  if (!clip) return false;
  if (h.current !== action) {
    h.action?.fadeOut(0.1);
    const next = h.mixer.clipAction(clip);
    // Mount includes an approach; hold the last seated pose while mounted.
    const holdSeated = action === 'mount';
    next.clampWhenFinished = holdSeated;
    next.reset().setLoop(holdSeated ? THREE.LoopOnce : THREE.LoopRepeat, holdSeated ? 1 : Infinity).fadeIn(0.12).play();
    h.action = next;
    h.current = action;
    heroV2Stats.h12Clip = action;
  }
  h.mixer.update(dt);
  driveSockets(v);
  heroV2Stats.frames++;
  heroV2Stats.h12Playing = 1;
  heroV2Stats.h12Frames++;
  heroV2Stats.h12Time = Math.round((h.action?.time ?? 0) * 1000) / 1000;
  heroV2Stats.h12Duration = Math.round((clip.duration || 0) * 1000) / 1000;
  return true;
}

/** Called once per frame after the hero's own pose update (next to syncHeroArt). Mounts on first call when the flag is present. */
export function syncHeroV2(rig: CharacterRig, dt = 1 / 60): void {
  if (typeof location === 'undefined') return;
  const name = heroV2Name(location.search);
  const ud = rig.root.userData as { heroV2?: V2 };
  let v = ud.heroV2;
  if (!name || rig.root.name !== 'char-hero-adult') {
    if (v) { release(rig, v); delete ud.heroV2; heroV2Stats.life = 0; }
    return;
  }
  if (v && v.name && v.name !== name && v.state !== 'loading') {
    release(rig, v);
    delete ud.heroV2;
    v = undefined;
  }
  if (!v) {
    v = { state: 'loading', links: [], hidden: [], moved: [], handAnchors: [], name };
    ud.heroV2 = v;
    heroV2Stats.requested++;
    heroV2Stats.url = assetUrl(name);
    heroV2Stats.error = '';
    mount(rig, v, name).catch((error: unknown) => { v!.state = 'failed'; heroV2Stats.error = String(error); });
    return;
  }
  if (v.state === 'active') {
    const poser = rig.poser as { anim?: string; speed?: number } | undefined;
    const anim = poser?.anim ?? 'idle';
    const speed = poser?.speed ?? 0;
    const want = h12PlayEnabled(location.search) ? resolveH12Action(anim) : null;
    const playing = want ? playH12(v, want, dt) : false;
    if (!playing) {
      if (v.h12?.current) stopH12(v);
      const idle = anim === 'idle' && speed < 0.35;
      v.life?.beforePose();
      drive(v);
      if (v.life) {
        const sig = v.life.afterPose({ dt, idle });
        v.lastLife = sig;
        if (idle) heroV2Stats.lifeIdle++;
        heroV2Stats.lifeBreath = Math.round(sig.breath * 1000) / 1000;
        heroV2Stats.lifeBlink = Math.round(sig.blink * 1000) / 1000;
        heroV2Stats.lifeYaw = Math.round(sig.yaw * 1000) / 1000;
      } else {
        v.lastLife = neutralLife();
      }
    } else {
      // Action clip owns bones; keep life neutral (no idle offsets on work poses).
      v.lastLife = neutralLife();
      heroV2Stats.lifeBreath = 0;
      heroV2Stats.lifeBlink = 0;
      heroV2Stats.lifeYaw = 0;
    }
  }
}
