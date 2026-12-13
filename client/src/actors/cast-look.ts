/**
 * Default visible father and Adam. A CC0 MakeHuman body with frontier clothes,
 * driven by the rig the game already animates. `?castlook=0` leaves the old meshes.
 * An explicit `?herov2=` review URL is left to hero-glb-live.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import type { CharacterRig } from './character.ts';
import { castLookOn, castTier, gazeYaw, talkOpen, visemeOf, type CastTier } from './cast-look-model.ts';
import { questWho } from './npc-speaker.ts';

export { castLookOn };

type JointKey = 'torso' | 'head' | 'armLs' | 'armLe' | 'armRs' | 'armRe' | 'legLh' | 'legLk' | 'legLf' | 'legRh' | 'legRk' | 'legRf';

const SPEC: { joint: JointKey; place: string; bones: { name: string; frac: number }[] }[] = [
  { joint: 'torso', place: 'spine_01', bones: [{ name: 'spine_01', frac: 0.4 }, { name: 'spine_02', frac: 0.3 }, { name: 'spine_03', frac: 0.3 }] },
  { joint: 'head', place: 'neck_01', bones: [{ name: 'neck_01', frac: 0.35 }, { name: 'head', frac: 0.65 }] },
  { joint: 'armLs', place: 'upperarm_l', bones: [{ name: 'upperarm_l', frac: 1 }] },
  { joint: 'armLe', place: 'lowerarm_l', bones: [{ name: 'lowerarm_l', frac: 1 }] },
  { joint: 'armRs', place: 'upperarm_r', bones: [{ name: 'upperarm_r', frac: 1 }] },
  { joint: 'armRe', place: 'lowerarm_r', bones: [{ name: 'lowerarm_r', frac: 1 }] },
  { joint: 'legLh', place: 'thigh_l', bones: [{ name: 'thigh_l', frac: 1 }] },
  { joint: 'legLk', place: 'calf_l', bones: [{ name: 'calf_l', frac: 1 }] },
  { joint: 'legLf', place: 'foot_l', bones: [{ name: 'foot_l', frac: 1 }] },
  { joint: 'legRh', place: 'thigh_r', bones: [{ name: 'thigh_r', frac: 1 }] },
  { joint: 'legRk', place: 'calf_r', bones: [{ name: 'calf_r', frac: 1 }] },
  { joint: 'legRf', place: 'foot_r', bones: [{ name: 'foot_r', frac: 1 }] },
];

const HANDS: { name: string; side: 'l' | 'r' }[] = [
  { name: 'hero-held-tool', side: 'r' },
  { name: 'adam-held-tool', side: 'r' },
  { name: 'offhand', side: 'l' },
  { name: 'gear-glove-l', side: 'l' },
  { name: 'gear-glove-r', side: 'r' },
];

type Joints = { body: THREE.Object3D } & Partial<Record<JointKey, THREE.Object3D>>;

interface BoneLink {
  bone: THREE.Object3D;
  frac: number;
  restLocal: THREE.Quaternion;
  rest: THREE.Quaternion;
  restInv: THREE.Quaternion;
}
interface HandAnchor { socket: THREE.Object3D; wrist: THREE.Bone }
interface Mounted {
  model: THREE.Object3D;
  links: { bones: BoneLink[]; joint: THREE.Object3D }[];
  hands: HandAnchor[];
  tris: number;
  calls: number;
}
interface CastState {
  who: 'hero' | 'adam';
  phase: 'loading' | 'ready' | 'failed';
  tier: CastTier;
  near?: Mounted;
  mid?: Mounted;
  far?: Mounted;
  hidden: THREE.Object3D[];
  moved: { o: THREE.Object3D; p: THREE.Vector3 }[];
  torsoRest?: { joint: THREE.Object3D; y: number };
  error?: string;
}

export const castLookStats = {
  hero: 'off',
  adam: 'off',
  tier: 'near' as CastTier,
  heroTris: 0,
  adamTris: 0,
  heroCalls: 0,
  adamCalls: 0,
  error: '',
};
if (typeof window !== 'undefined') (window as unknown as { __tfCastLook?: unknown }).__tfCastLook = castLookStats;

const loader = new GLTFLoader();
const baseUrl = () => `${(import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}`;
let ktxReady = false;
function prepareTextures(renderer: THREE.WebGLRenderer): void {
  if (ktxReady) return;
  const ktx2 = new KTX2Loader().setTranscoderPath(`${baseUrl()}assets/basis/`);
  ktx2.detectSupport(renderer);
  loader.setKTX2Loader(ktx2);
  ktxReady = true;
}

function findJoints(root: THREE.Object3D): Joints | null {
  const torso = root.getObjectByName('gear-vest')?.parent ?? undefined;
  const head = root.getObjectByName('gear-hat')?.parent ?? undefined;
  const body = torso?.parent;
  const armLe = root.getObjectByName('gear-glove-l')?.parent ?? undefined;
  const armRe = root.getObjectByName('gear-glove-r')?.parent ?? undefined;
  const legLf = root.getObjectByName('gear-boot-l')?.parent ?? undefined;
  const legRf = root.getObjectByName('gear-boot-r')?.parent ?? undefined;
  if (!body || !torso || !head || !armLe || !armRe || !legLf || !legRf) return null;
  if (!armLe.parent || !armRe.parent || !legLf.parent || !legRf.parent) return null;
  return {
    body, torso, head,
    armLe, armLs: armLe.parent, armRe, armRs: armRe.parent,
    legLf, legLk: legLf.parent, legLh: legLf.parent.parent ?? undefined,
    legRf, legRk: legRf.parent, legRh: legRf.parent.parent ?? undefined,
  };
}

function countMesh(model: THREE.Object3D): { tris: number; calls: number } {
  let tris = 0, calls = 0;
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry;
    const n = g.index ? g.index.count : g.getAttribute('position').count;
    tris += Math.round(n / 3);
    calls += 1;
  });
  return { tris, calls };
}

function restInBody(bone: THREE.Object3D, body: THREE.Object3D): THREE.Quaternion {
  const rest = new THREE.Quaternion();
  let p: THREE.Object3D | null = bone;
  for (; p && p !== body; p = p.parent) rest.premultiply(p.quaternion);
  if (p !== body) throw new Error('bone outside body');
  return rest.normalize();
}

const q = new THREE.Quaternion();
const e = new THREE.Quaternion();
const ident = new THREE.Quaternion();
const wristWorld = new THREE.Vector3();
const bodyInv = new THREE.Matrix4();
const tmp = new THREE.Vector3();

const lid = { value: 0 };
const jawDelta = new THREE.Quaternion();
const jawAxis = new THREE.Vector3(1, 0, 0);
const fingerDelta = new THREE.Quaternion();
const fingerAxis = new THREE.Vector3(1, 0, 0);
const spreadAxis = new THREE.Vector3(0, 0, 1);
const gazeFrom = new THREE.Vector3();
const gazeTo = new THREE.Vector3();
const gazeUp = new THREE.Vector3(0, 1, 0);

function dressMaterial(m: THREE.MeshStandardMaterial): THREE.Material {
  const n = m.name;
  if (n.startsWith('H_Eye')) {
    const eye = new THREE.MeshPhysicalMaterial({
      map: m.map,
      color: m.color,
      roughness: 0.06,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      name: m.name,
    });
    eye.onBeforeCompile = (shader) => {
      shader.uniforms.uLid = lid;
      shader.fragmentShader = 'uniform float uLid;\n' + shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float lidBand = smoothstep(0.42, 0.62, vMapUv.y);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.07, 0.05), lidBand * uLid);`,
      );
    };
    return eye;
  }
  if (n.startsWith('H_Hair') || n.startsWith('H_Brows') || n.startsWith('H_Lashes')) {
    const cut = n.startsWith('H_HairCards') || n.startsWith('H_Brows') || n.startsWith('H_Lashes');
    const hair = new THREE.MeshPhysicalMaterial({
      map: m.map,
      color: n.startsWith('H_HairCards') ? m.color.clone().multiplyScalar(0.72) : m.color,
      roughness: cut ? 0.72 : 0.55,
      metalness: 0,
      anisotropy: cut ? 0.28 : 0.12,
      anisotropyRotation: 1.2,
      transparent: false,
      alphaTest: cut ? 0.22 : 0,
      alphaToCoverage: cut,
      side: THREE.DoubleSide,
      name: m.name,
    });
    return hair;
  }
  if (n.startsWith('H_Skin') || n.startsWith('H_Hands')) {
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          `float dotNL = saturate( dot( geometryNormal, directLight.direction ) );

	vec3 irradiance = dotNL * directLight.color;`,
          `float ndlRaw = dot( geometryNormal, directLight.direction );
	float dotNL = saturate( ( ndlRaw + 0.55 ) / 1.55 );
	vec3 irradiance = dotNL * directLight.color;
	float scatter = saturate( ( -ndlRaw + 0.15 ) / 1.1 );
	irradiance += scatter * directLight.color * vec3( 0.45, 0.12, 0.06 );`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           #ifdef USE_NORMALMAP
             roughnessFactor = clamp(texture2D(normalMap, vNormalMapUv).a, 0.28, 0.9);
           #endif`,
        );
    };
    return m;
  }
  if (/^H_(Shirt|Vest|Trousers|Boots|Hat|Belt|Sole)/.test(n) && m.map) {
    const base = m.color.clone();
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uCloth = { value: base };
      shader.fragmentShader = 'uniform vec3 uCloth;\n' + shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float fade = smoothstep(0.012, 0.07, fwidth(vMapUv.x));
         float edge = min(fract(vMapUv.x), 1.0 - fract(vMapUv.x));
         float backSeam = 1.0 - smoothstep(0.0, 0.02, edge);
         float frontSeam = 1.0 - smoothstep(0.0, 0.015, abs(fract(vMapUv.x) - 0.5));
         float seam = max(backSeam, frontSeam) * (1.0 - fade);
         diffuseColor.rgb = mix(diffuseColor.rgb, uCloth, fade);
         diffuseColor.rgb *= 1.0 - 0.38 * seam;`,
      );
    };
  }
  return m;
}

function poseHands(model: THREE.Object3D): void {
  // A relaxed open hand, turned out from the vest. Local +X bends the finger; local Z spreads it.
  const spread: Record<string, number> = { index: 0.2, middle: 0.02, ring: -0.14, pinky: -0.28, thumb: 0.42 };
  for (const side of ['l', 'r']) {
    const sign = side === 'l' ? 1 : -1;
    const hand = model.getObjectByName(`hand_${side}`) as THREE.Bone | undefined;
    if (hand?.isBone) {
      fingerDelta.setFromAxisAngle(spreadAxis, 0.42 * sign);
      hand.quaternion.multiply(fingerDelta);
    }
    for (const name of Object.keys(spread)) {
      for (let i = 1; i <= 3; i++) {
        const bone = model.getObjectByName(`${name}_0${i}_${side}`) as THREE.Bone | undefined;
        if (!bone?.isBone) continue;
        const curl = name === 'thumb' ? 0.1 : 0.04 + i * 0.03;
        fingerDelta.setFromAxisAngle(fingerAxis, curl);
        bone.quaternion.multiply(fingerDelta);
        if (i === 1) {
          fingerDelta.setFromAxisAngle(spreadAxis, spread[name] * sign);
          bone.quaternion.multiply(fingerDelta);
        }
      }
    }
  }
}

function upgradePeopleMaterials(model: THREE.Object3D): void {
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = list.map((mat) => mat instanceof THREE.MeshStandardMaterial ? dressMaterial(mat) : mat);
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });
}

function spokenLine(): string {
  if (typeof document !== 'undefined') {
    const el = document.querySelector('.story-subs');
    const text = el?.textContent?.trim();
    if (text) return text;
  }
  const key = (window as unknown as { __tf?: { state?: { dialog?: { lineKey?: string } } } }).__tf?.state?.dialog?.lineKey;
  return typeof key === 'string' ? key : '';
}

function lifeOn(model: THREE.Object3D, now: number, who: 'hero' | 'adam'): void {
  const speaker = questWho();
  const dialogOn = typeof window !== 'undefined' && !!(window as unknown as { __tf?: { state?: { dialog?: unknown } } }).__tf?.state?.dialog;
  const speaking = speaker === who;
  const listening = !speaking && dialogOn;
  const period = speaking ? 2200 : 4200;
  const blink = (now % period) / 1000;
  const shut = blink > period / 1000 - 0.28 && blink < period / 1000 - 0.04
    ? Math.sin((blink - (period / 1000 - 0.28)) / 0.24 * Math.PI) : 0;
  lid.value = shut;
  const vis = speaking ? visemeOf(spokenLine(), now) : { jaw: talkOpen(speaking, listening, now), brow: 0 };
  const jaw = model.getObjectByName('jaw');
  if (jaw) {
    const rest = (jaw.userData.restQ ?? (jaw.userData.restQ = jaw.quaternion.clone())) as THREE.Quaternion;
    jawDelta.setFromAxisAngle(jawAxis, vis.jaw);
    jaw.quaternion.copy(rest).multiply(jawDelta);
  }
  for (const side of ['l', 'r']) {
    const brow = model.getObjectByName(`brow_${side}`);
    if (!brow) continue;
    const rest = (brow.userData.restQ ?? (brow.userData.restQ = brow.quaternion.clone())) as THREE.Quaternion;
    jawDelta.setFromAxisAngle(fingerAxis, vis.brow);
    brow.quaternion.copy(rest).multiply(jawDelta);
  }
  let yaw = 0;
  if (speaking || listening) {
    let root: THREE.Object3D | null = model;
    while (root.parent) root = root.parent;
    const other = root.getObjectByName(who === 'hero' ? 'cast-adam' : 'cast-hero');
    const theirHead = other?.getObjectByName('head');
    const myHead = model.getObjectByName('head');
    if (theirHead && myHead) {
      myHead.getWorldPosition(gazeFrom);
      theirHead.getWorldPosition(gazeTo);
      gazeTo.sub(gazeFrom);
      const e = myHead.matrixWorld.elements;
      yaw = gazeYaw(e[8], e[10], gazeTo.x, gazeTo.z);
    }
  }
  for (const name of ['eye_l', 'eye_r']) {
    const eye = model.getObjectByName(name);
    if (!eye) continue;
    const rest = (eye.userData.restQ ?? (eye.userData.restQ = eye.quaternion.clone())) as THREE.Quaternion;
    jawDelta.setFromAxisAngle(gazeUp, yaw);
    eye.quaternion.copy(rest).multiply(jawDelta);
  }
}

function wire(model: THREE.Object3D, j: Joints, who: 'hero' | 'adam'): Mounted {
  model.name = who === 'hero' ? 'cast-hero' : 'cast-adam';
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    o.userData.noRigBatch = true;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
  });
  j.body.add(model);
  if (who === 'adam') {
    model.scale.setScalar(1);
    model.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(model);
    const h = box.max.y - box.min.y;
    if (h > 0.2 && h < 3) model.scale.setScalar(0.95 / h);
  }
  j.body.updateWorldMatrix(true, true);
  const links: Mounted['links'] = [];
  for (const s of SPEC) {
    const jo = j[s.joint];
    if (!jo) throw new Error(`joint ${s.joint}`);
    const bones = s.bones.map(({ name, frac }) => {
      const bone = model.getObjectByName(name);
      if (!bone || !(bone as THREE.Bone).isBone) throw new Error(`bone ${name}`);
      const rest = restInBody(bone, j.body);
      return { bone, frac, restLocal: bone.quaternion.clone(), rest, restInv: rest.clone().invert() };
    });
    links.push({ bones, joint: jo });
  }
  const hands: HandAnchor[] = [];
  for (const hs of HANDS) {
    const sock = j.body.parent?.getObjectByName(hs.name) ?? j.body.getObjectByName(hs.name);
    const parent = hs.side === 'l' ? j.armLe : j.armRe;
    const hand = model.getObjectByName(`hand_${hs.side}`) as THREE.Bone | undefined;
    if (!sock || !parent || sock.parent !== parent || !hand?.isBone) continue;
    hands.push({ socket: sock, wrist: hand });
  }
  upgradePeopleMaterials(model);
  poseHands(model);
  const counted = countMesh(model);
  return { model, links, hands, ...counted };
}

function adopt(rig: CharacterRig, st: CastState, mounted: Mounted, j: Joints): void {
  if (st.moved.length) return;
  j.body.updateWorldMatrix(true, true);
  bodyInv.copy(j.body.matrixWorld).invert();
  const place = new Map<THREE.Object3D, THREE.Vector3>();
  for (const s of SPEC) {
    const bone = mounted.model.getObjectByName(s.place);
    const jo = j[s.joint];
    if (!bone || !jo) throw new Error(`place ${s.place}`);
    place.set(jo, tmp.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(bodyInv).clone());
  }
  for (const [jo, p] of place) {
    const parentPos = jo.parent && place.has(jo.parent) ? place.get(jo.parent)! : new THREE.Vector3();
    st.moved.push({ o: jo, p: jo.position.clone() });
    const local = p.clone().sub(parentPos);
    if (jo === j.torso && rig.poser) {
      st.torsoRest = { joint: jo, y: rig.poser.setTorsoRestY(local.y) };
      jo.position.x = local.x;
      jo.position.z = local.z;
    } else jo.position.copy(local);
  }
}

function hideOld(root: THREE.Object3D, st: CastState): void {
  const hide = (o: THREE.Object3D) => {
    if (!o.visible && o.userData.castHidden) return;
    o.visible = false;
    o.userData.castHidden = true;
    o.userData.noRigBatch = true;
    st.hidden.push(o);
  };
  const joints = findJoints(root);
  if (!joints) return;
  const pivots = new Set(Object.values(joints));
  for (const jo of pivots) {
    if (!jo) continue;
    for (const c of jo.children) if ((c as THREE.Mesh).isMesh && !c.name.startsWith('cast-')) hide(c);
  }
  for (const c of root.children) if ((c as THREE.Mesh).isMesh) hide(c);
  const hair = root.getObjectByName('hero-hair');
  if (hair) hide(hair);
  // The painted portrait is a transparent card (and a second card on the head). setVisibleBody
  // turns the billboard back on every frame, which is the giant see-through face.
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    let p: THREE.Object3D | null = o;
    while (p) {
      if (p.name.startsWith('cast-')) return;
      p = p.parent;
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (mats.some((m) => m && (m as THREE.Material).transparent && (m as THREE.MeshStandardMaterial).map)) hide(mesh);
  });
}

function mountsOf(st: CastState): Mounted[] {
  return [st.near, st.mid, st.far].filter((m): m is Mounted => !!m);
}

function shownOf(st: CastState): Mounted | undefined {
  const pick = st.tier === 'far' ? st.far : st.tier === 'mid' ? st.mid : st.near;
  return pick ?? st.near ?? st.mid ?? st.far;
}

function drive(st: CastState): void {
  const shown = shownOf(st);
  for (const mounted of mountsOf(st)) {
    if (!mounted) continue;
    for (const l of mounted.links) {
      for (const b of l.bones) {
        e.copy(ident).slerp(l.joint.quaternion, b.frac);
        q.copy(b.restInv).multiply(e).multiply(b.rest);
        b.bone.quaternion.copy(b.restLocal).multiply(q);
      }
    }
  }
  if (shown) {
    for (const { socket, wrist } of shown.hands) {
      if (!socket.parent) continue;
      wrist.getWorldPosition(wristWorld);
      socket.parent.worldToLocal(wristWorld);
      socket.position.copy(wristWorld);
    }
  }
  for (const mounted of mountsOf(st)) mounted.model.visible = mounted === shown;
  if (shown) lifeOn(shown.model, performance.now(), st.who);
}

function plant(model: THREE.Object3D): void {
  model.updateWorldMatrix(true, true);
  const foot = model.getObjectByName('foot_l');
  if (!foot) return;
  const footWorld = new THREE.Vector3();
  foot.getWorldPosition(footWorld);
  let minY = Infinity;
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry?.getAttribute('position')) return;
    m.updateWorldMatrix(true, false);
    const pos = m.geometry.getAttribute('position');
    const v = new THREE.Vector3();
    const step = Math.max(1, Math.floor(pos.count / 400));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i);
      m.localToWorld(v);
      if (v.y < minY) minY = v.y;
    }
  });
  if (!Number.isFinite(minY)) return;
  const lift = footWorld.y - 0.02 - minY;
  const parentScale = new THREE.Vector3(1, 1, 1);
  model.parent?.getWorldScale(parentScale);
  const local = lift / (Math.abs(parentScale.y) > 1e-4 ? parentScale.y : 1);
  if (Number.isFinite(local) && Math.abs(local) < 0.2) model.position.y += local;
}

function disposeModel(model: THREE.Object3D): void {
  model.removeFromParent();
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) mat.dispose();
    const skin = m as THREE.SkinnedMesh;
    if (skin.isSkinnedMesh) skin.skeleton?.dispose();
  });
}

export function releaseCastLook(rig: CharacterRig): void {
  const ud = rig.root.userData as { castLook?: CastState };
  const st = ud.castLook;
  if (!st) return;
  delete ud.castLook;
  for (const mounted of mountsOf(st)) disposeModel(mounted.model);
  for (const o of st.hidden) {
    o.visible = true;
    delete o.userData.castHidden;
  }
  for (const m of st.moved) m.o.position.copy(m.p);
  if (st.torsoRest) rig.poser?.setTorsoRestY(st.torsoRest.y);
}

async function loadTier(who: 'hero' | 'adam', tier: CastTier, j: Joints): Promise<Mounted> {
  const gltf = await loader.loadAsync(`${baseUrl()}assets/cast/${who}-${tier}.glb`);
  return wire(gltf.scene, j, who);
}

function publish(hero: CastState | undefined, adam: CastState | undefined): void {
  const h = hero?.phase === 'ready' ? shownOf(hero) : undefined;
  const a = adam?.phase === 'ready' ? shownOf(adam) : undefined;
  castLookStats.hero = hero ? hero.phase : 'off';
  castLookStats.adam = adam ? adam.phase : 'off';
  castLookStats.tier = hero?.tier ?? adam?.tier ?? 'near';
  castLookStats.heroTris = h?.tris ?? 0;
  castLookStats.adamTris = a?.tris ?? 0;
  castLookStats.heroCalls = h?.calls ?? 0;
  castLookStats.adamCalls = a?.calls ?? 0;
  castLookStats.error = hero?.error || adam?.error || '';
}

/** Once a frame, after the rigs have posed. Safe to call when the look is off. */
export function syncCastLook(hero: CharacterRig, adam: CharacterRig, camera: THREE.Camera | null, low: boolean, renderer?: THREE.WebGLRenderer): void {
  const search = typeof location === 'undefined' ? '' : location.search;
  if (!castLookOn(search)) {
    releaseCastLook(hero);
    releaseCastLook(adam);
    castLookStats.hero = 'off';
    castLookStats.adam = 'off';
    return;
  }
  if (renderer) prepareTextures(renderer);
  ensure(hero, 'hero');
  ensure(adam, 'adam');
  const hs = (hero.root.userData as { castLook?: CastState }).castLook;
  const as = (adam.root.userData as { castLook?: CastState }).castLook;
  for (const [rig, st] of [[hero, hs], [adam, as]] as const) {
    if (!st || st.phase !== 'ready') continue;
    const dist = camera ? camera.position.distanceTo(rig.root.position) : 4;
    st.tier = castTier(dist, st.tier, low);
    try { drive(st); } catch (err) { st.error = String(err); castLookStats.error = st.error; }
  }
  publish(hs, as);
}

function ensure(rig: CharacterRig, who: 'hero' | 'adam'): void {
  const ud = rig.root.userData as { castLook?: CastState };
  if (ud.castLook) return;
  const j = findJoints(rig.root);
  if (!j) return;
  const st: CastState = { who, phase: 'loading', tier: 'near', hidden: [], moved: [] };
  ud.castLook = st;
  Promise.all([
    loadTier(who, 'near', j),
    loadTier(who, 'mid', j).catch(() => undefined),
    loadTier(who, 'far', j).catch(() => undefined),
  ]).then(([near, mid, far]) => {
    if ((rig.root.userData as { castLook?: CastState }).castLook !== st) {
      disposeModel(near.model);
      if (mid) disposeModel(mid.model);
      if (far) disposeModel(far.model);
      return;
    }
    st.near = near;
    st.mid = mid;
    st.far = far;
    adopt(rig, st, near, j);
    hideOld(rig.root, st);
    drive(st);
    plant(near.model);
    if (mid) mid.model.position.y = near.model.position.y;
    if (far) far.model.position.y = near.model.position.y;
    st.phase = 'ready';
    if (who === 'hero') castLookStats.hero = 'ready';
    else castLookStats.adam = 'ready';
  }).catch((err: unknown) => {
    st.phase = 'failed';
    st.error = String(err);
    castLookStats.error = st.error;
    if (st.near) disposeModel(st.near.model);
    for (const o of st.hidden) {
      o.visible = true;
      delete o.userData.castHidden;
    }
  });
}
