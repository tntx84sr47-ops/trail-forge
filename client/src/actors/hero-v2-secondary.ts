import { springStep, secondaryTargets } from '../render/gfx/secondary-motion-data.mjs';
import { sampleHeroMotion } from './hero-motion-continuity.mjs';

/** H09 / rig-contract/1. Presentation only: H10 supplies dedicated exported
 * child bones and calls after core pose drive, before render. No gameplay
 * joints, sockets, geometry, mesh weights, or old hero state are written.
 * Bounds are authored/validated by wardrobe/groom + rig owners, NOT inferred
 * collision detection. Missing bounds fail closed to authored neutral. */
export type SecondaryRig = 'legacy-dummy-12-v1' | 'mpfb-game-engine-53-v1';
/** Explicit, reviewed non-secondary deform additions, in parent-first order.
 * These are pose inputs only; H09 never writes their transforms. */
export type SecondaryDeformSpec = { name: string; parentName: string; restScale: readonly [number,number,number] };
export type SecondaryTier = 'high' | 'mid' | 'lite';
export type SecondaryChannel = 'hairPitch' | 'hairRoll' | 'clothPitch' | 'clothRoll' | 'bagPitch' | 'bagRoll';
export type CorePose = Readonly<Record<string, readonly [number,number,number,number]>>;
export type CoreTranslations = Readonly<Record<string, readonly [number,number,number]>>;
export type SecondaryAngles = Readonly<Record<string, number>>;
export type SecondaryEnvelope = (pose: SecondaryPose, angles: SecondaryAngles) => boolean;
export type SecondaryPose = { rig?: SecondaryRig; corePose?: CorePose; coreTranslations?: CoreTranslations; dt: number; speed: number; accel: number; turn: number; wind: number; phase: number; rebase?: boolean; tier: SecondaryTier };
type Q = { x: number; y: number; z: number; w: number; set(x: number, y: number, z: number, w: number): unknown };
type Pivot = { name: string; isBone?: boolean; parent: Pivot | null; quaternion: Q; position: {x:number;y:number;z:number}; scale?: {x:number;y:number;z:number} };
type ModelNode = Pivot & { traverse(callback: (node: Pivot) => void): void };
export type SecondaryBoneSpec = Omit<SecondaryBinding, 'bone'> & { name: string };
export type SecondaryFrame = { corePose?: CorePose; coreTranslations?: CoreTranslations; x: number; z: number; yaw: number; dt: number; wind: number; phase: number; tier: SecondaryTier; rebase?: boolean };
const owners = new WeakMap<Pivot, object>();
export type SecondaryRange = readonly [number, number];
export type SecondaryBinding = { bone: Pivot; channel: SecondaryChannel; axis: readonly [number, number, number]; gain: number; range: SecondaryRange; clearance: (pose: SecondaryPose) => SecondaryRange | null };
type State = { binding: SecondaryBinding; rest: readonly [number, number, number, number]; axis: readonly [number, number, number]; x: number; v: number };
const RATE: Record<SecondaryChannel, number> = { hairPitch: 2.1, hairRoll: 2.1, clothPitch: 1.7, clothRoll: 1.7, bagPitch: 3.2, bagRoll: 3.2 };
const LIMIT: Record<SecondaryTier, number> = { high: 24, mid: 8, lite: 0 };
const CORE = new Set(['H_torso','H_head','H_armL_shoulder','H_armL_elbow','H_armR_shoulder','H_armR_elbow','H_legL_hip','H_legL_knee','H_legL_foot','H_legR_hip','H_legR_knee','H_legR_foot']);
// Exact parent graph ratified by H10 for the actual four G1 exports.
const MH_PARENTS = new Map<string,string>([
  ['Root','H_Rig'], ['pelvis','Root'], ['spine_01','pelvis'], ['spine_02','spine_01'],
  ['spine_03','spine_02'], ['neck_01','spine_03'], ['head','neck_01'],
]);
for (const side of ['l','r']) {
  for (const [name,parent] of [['clavicle','spine_03'],['upperarm','clavicle'],['lowerarm','upperarm'],['hand','lowerarm'],['thigh','pelvis'],['calf','thigh'],['foot','calf'],['ball','foot']]) {
    MH_PARENTS.set(name+'_'+side,parent==='spine_03'||parent==='pelvis'?parent:parent+'_'+side);
  }
  for (const finger of ['thumb','index','middle','ring','pinky']) {
    MH_PARENTS.set(finger+'_01_'+side,'hand_'+side);
    MH_PARENTS.set(finger+'_02_'+side,finger+'_01_'+side);
    MH_PARENTS.set(finger+'_03_'+side,finger+'_02_'+side);
  }
}
const MH_CORE = new Set(MH_PARENTS.keys());
function deformParents(rig: SecondaryRig, additions: readonly SecondaryDeformSpec[]): Map<string,string> {
  if (rig!=='mpfb-game-engine-53-v1') throw new Error('deform extensions require the MPFB rig');
  const graph=new Map(MH_PARENTS);
  for (const b of additions) {
    if (!/^[a-zA-Z0-9_]+$/.test(b.name) || b.name==='H_Rig' || /^H_sec_/.test(b.name) ||
        graph.has(b.name) || !graph.has(b.parentName) || !b.restScale || b.restScale.length!==3 ||
        !b.restScale.every(v=>Number.isFinite(v)&&v>0)) throw new Error('invalid deform extension: '+b.name);
    graph.set(b.name,b.parentName);
  }
  return graph;
}
function coreNames(rig: SecondaryRig, additions: readonly SecondaryDeformSpec[]=[]): ReadonlySet<string> {
  if (additions.length) return new Set(deformParents(rig,additions).keys());
  if (rig==='legacy-dummy-12-v1') return CORE;
  if (rig==='mpfb-game-engine-53-v1') return MH_CORE;
  throw new Error('unknown secondary rig');
}
const validRange = (r: SecondaryRange | null): r is SecondaryRange => !!r && r.length === 2 && Number.isFinite(r[0]) && Number.isFinite(r[1]) && r[0] <= 0 && r[1] >= 0;
/** Snapshot of all measured core bone local quaternions. Missing, extra or
 * non-unit data is invalid. The asset envelope must use the same coordinate
 * convention as its pose evidence. */
export function snapshotSecondaryCorePose(pose: CorePose | undefined, rig: SecondaryRig='legacy-dummy-12-v1', additions: readonly SecondaryDeformSpec[]=[]): CorePose | null {
  return snapshotPose(pose,coreNames(rig,additions));
}
function snapshotPose(pose: CorePose | undefined, names: ReadonlySet<string>): CorePose | null {
  if (!pose || Object.keys(pose).length !== names.size) return null;
  const result: Record<string, readonly [number,number,number,number]> = Object.create(null);
  for (const name of names) {
    if (!Object.hasOwn(pose,name)) return null;
    const q=pose[name];
    if (!q || q.length!==4 || !q.every(Number.isFinite) || Math.abs(Math.hypot(...q)-1)>1e-5) return null;
    result[name]=Object.freeze([q[0],q[1],q[2],q[3]] as const);
  }
  return Object.freeze(result);
}
/** Current parent-local origins in the same metre space as the fitted asset.
 * Rotations alone cannot describe the independently translated torso. */
export function snapshotSecondaryCoreTranslations(pose: CoreTranslations | undefined, rig: SecondaryRig='legacy-dummy-12-v1', additions: readonly SecondaryDeformSpec[]=[]): CoreTranslations | null {
  return snapshotTranslations(pose,coreNames(rig,additions));
}
function snapshotTranslations(pose: CoreTranslations | undefined, names: ReadonlySet<string>): CoreTranslations | null {
  if (!pose || Object.keys(pose).length !== names.size) return null;
  const result: Record<string, readonly [number,number,number]> = Object.create(null);
  for (const name of names) {
    if (!Object.hasOwn(pose,name)) return null;
    const p=pose[name];
    if (!p || p.length!==3 || !p.every(Number.isFinite)) return null;
    result[name]=Object.freeze([p[0],p[1],p[2]] as const);
  }
  return Object.freeze(result);
}
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
function dedicated(b: Pivot, core: ReadonlySet<string>): boolean {
  if (!b.isBone || !/^H_sec_[a-zA-Z0-9_]+$/.test(b.name)) return false;
  let p = b.parent;
  for (let i = 0; p && i < 32; i++, p = p.parent) {
    if (!p.isBone) return false;
    if (core.has(p.name)) return true;
    if (!/^H_sec_[a-zA-Z0-9_]+$/.test(p.name)) return false;
  }
  return false;
}
function write(s: State, angle: number): void {
  const [x,y,z,w] = s.rest, half = angle * .5;
  const sin = Math.sin(half), c = Math.cos(half);
  const a = s.axis[0]*sin, b = s.axis[1]*sin, d = s.axis[2]*sin;
  s.binding.bone.quaternion.set(w*a+x*c+y*d-z*b, w*b-x*d+y*c+z*a, w*d+x*b-y*a+z*c, w*c-x*a-y*b-z*d);
}
function neutral(s: State): void { s.x = s.v = 0; write(s, 0); }

/** Ordered bindings: most important pivots first. One writer per bone;
 * caller must not share the same dedicated bones across controller instances.
 * Local axes and angle envelopes are part of the reviewed asset, not guesses.
 * H10 must recreate on asset replacement and release before removing the GLB. */
export class HeroV2Secondary {
  private states: State[] = [];
  private tier: SecondaryTier | null = null;
  private released = false;
  private readonly envelope: SecondaryEnvelope | undefined;
  private readonly rig: SecondaryRig;
  private readonly core: ReadonlySet<string>;
  constructor(bindings: readonly SecondaryBinding[], envelope?: SecondaryEnvelope, rig: SecondaryRig='legacy-dummy-12-v1', additions: readonly SecondaryDeformSpec[]=[]) {
    this.envelope=envelope; this.rig=rig;
    const core=coreNames(rig,additions); this.core=core;
    if (bindings.length > LIMIT.high) throw new Error('secondary binding budget');
    const seen = new Set<Pivot>(), names = new Set<string>();
    for (const b of bindings) {
      const q = b.bone.quaternion, n = Math.hypot(...b.axis);
      const rest = [q.x,q.y,q.z,q.w] as const;
      if (!dedicated(b.bone,core) || owners.has(b.bone) || seen.has(b.bone) || names.has(b.bone.name) ||
          !Object.hasOwn(RATE,b.channel) || !Number.isFinite(n) || n < 1e-8 ||
          !Number.isFinite(b.gain) || Math.abs(b.gain)>2 || !validRange(b.range) ||
          b.range[0]<-.8 || b.range[1]>.8 || typeof b.clearance !== 'function' ||
          Math.abs(Math.hypot(...rest)-1)>1e-5 || !rest.every(Number.isFinite)) throw new Error('invalid secondary binding: '+b.bone.name);
      seen.add(b.bone); names.add(b.bone.name);
      const binding = { ...b, range: [b.range[0],b.range[1]] as const };
      this.states.push({ binding, rest, axis:[b.axis[0]/n,b.axis[1]/n,b.axis[2]/n], x:0,v:0 });
    }
    // Tier priority is a prefix: a moving child cannot outlive its parent
    // when tier truncation occurs. Bind every secondary ancestor first.
    const prior = new Set<Pivot>();
    for (const s of this.states) {
      const p = s.binding.bone.parent;
      if (p && !core.has(p.name) && !prior.has(p)) throw new Error('secondary parent must be bound first: '+s.binding.bone.name);
      prior.add(s.binding.bone);
    }
    for (const s of this.states) owners.set(s.binding.bone,this);
  }
  reset(): void { if (!this.released) for (const s of this.states) neutral(s); }
  update(p: SecondaryPose): void {
    if (this.released) return;
    if (!Object.hasOwn(LIMIT,p.tier) || p.rebase || ![p.dt,p.speed,p.accel,p.turn,p.wind,p.phase].every(Number.isFinite) || p.dt<=0 || p.dt>.25) { this.reset(); return; }
    const limit = LIMIT[p.tier];
    if (this.tier !== p.tier) {
      this.tier=p.tier;
      if (!limit) { this.reset(); return; }
      // Keep the spring history of the retained priority prefix. Retire only
      // the inactive suffix, without writing until the coupled verdict below.
      for (let i=limit;i<this.states.length;i++) this.states[i].x=this.states[i].v=0;
    }
    if (!limit) return;
    // Scalar limits do not establish safety of a combined chain. Require
    // the complete current pose and an asset-specific whole-vector verdict.
    const corePose=snapshotPose(p.corePose,this.core);
    const coreTranslations=snapshotTranslations(p.coreTranslations,this.core);
    if (!corePose || !coreTranslations || !this.envelope) { this.reset(); return; }
    const frame=Object.freeze({...p,rig:this.rig,corePose,coreTranslations});
    const targets = secondaryTargets(p.speed,p.accel,p.turn,p.wind,p.phase);
    const dt = Math.min(.1,p.dt);
    for (let i=0;i<Math.min(limit,this.states.length);i++) {
      const s=this.states[i], b=s.binding;
      let live: SecondaryRange | null;
      try { live=b.clearance(frame); } catch { this.reset(); return; }
      if (!validRange(live)) { this.reset(); return; }
      const lo=Math.max(b.range[0],live[0]), hi=Math.min(b.range[1],live[1]);
      const goal=clamp(targets[b.channel]*b.gain,lo,hi);
      const [x,v]=springStep(s.x,s.v,goal,RATE[b.channel],dt);
      s.x=clamp(x,lo,hi);
      s.v=(x!==s.x || (s.x<=lo && v<0) || (s.x>=hi && v>0)) ? 0 : v;
    }
    const angles: Record<string,number> = Object.create(null);
    for (const s of this.states) angles[s.binding.bone.name]=s.x;
    let accepted=false;
    try { accepted=this.envelope(frame,Object.freeze(angles))===true; } catch { /* fail closed */ }
    if (!accepted) { this.reset(); return; }
    for (const s of this.states) write(s,s.x);
  }
  release(): void { if (this.released) return; this.reset(); this.released=true; for (const s of this.states) owners.delete(s.binding.bone); this.states.length=0; }
}

/** H10 mount helper: bind only explicit names supplied by the approved asset
 * owner. Never auto-animate a bone merely because its name matches. Duplicate
 * names in the GLB are errors, and a dedicated subtree cannot contain a
 * contract joint. All validation completes before any quaternion is changed.
 * The owner must still validate the combined pose envelope across all axes. */
export function bindHeroV2Secondary(model: ModelNode, specs: readonly SecondaryBoneSpec[], envelope?: SecondaryEnvelope, rig: SecondaryRig='legacy-dummy-12-v1', additions: readonly SecondaryDeformSpec[]=[]): HeroV2Secondary {
  const core=coreNames(rig,additions);
  if (specs.length > LIMIT.high) throw new Error('secondary binding budget');
  const names = new Set(specs.map(s => s.name));
  if (names.size !== specs.length) throw new Error('duplicate secondary spec');
  const found = new Map<string, Pivot>();
  model.traverse(node => {
    if (core.has(node.name)) {
      for (let p = node.parent, i=0; p && i<64; p=p.parent,i++) {
        if (names.has(p.name)) throw new Error('secondary ancestor of core joint');
      }
    }
    if (!names.has(node.name)) return;
    if (found.has(node.name)) throw new Error('duplicate exported secondary node: '+node.name);
    found.set(node.name,node);
  });
  const bindings = specs.map(s => {
    const bone = found.get(s.name);
    if (!bone) throw new Error('missing exported secondary bone: '+s.name);
    return { ...s, bone };
  });
  return new HeroV2Secondary(bindings,envelope,rig,additions);
}

/** One clock/trajectory per mounted presentation. H10 calls after its pose
 * update with authoritative root coordinates, yaw, actual dt and existing
 * animation phase; never derives motion from already-deformed mesh vertices.
 * First frame / warp / explicit reset seeds position without false impulses. */
export class HeroV2SecondaryDriver {
  private prev: { px: number; pz: number; yaw: number; speed: number } | null = null;
  private released = false;
  private readonly controller: HeroV2Secondary;
  constructor(controller: HeroV2Secondary) { this.controller=controller; }
  update(f: SecondaryFrame): void {
    if (this.released) return;
    if (![f.x,f.z,f.yaw,f.dt,f.wind,f.phase].every(Number.isFinite) || f.dt<=0 || !Object.hasOwn(LIMIT,f.tier)) {
      this.reset(); return;
    }
    const prev=this.prev;
    const motion=prev && !f.rebase ? sampleHeroMotion(prev,f.x,f.z,f.yaw,f.dt) : null;
    const rebase=!motion || !motion.valid || motion.rebase;
    const speed=rebase ? 0 : motion.speed;
    this.prev={px:f.x,pz:f.z,yaw:f.yaw,speed};
    this.controller.update({corePose:f.corePose,coreTranslations:f.coreTranslations,dt:f.dt,speed,accel:rebase?0:motion.accel,turn:rebase?0:motion.turn,wind:f.wind,phase:f.phase,tier:f.tier,rebase});
  }
  reset(): void { this.prev=null; this.controller.reset(); }
  release(): void { if (this.released) return; this.reset(); this.controller.release(); this.released=true; }
}

/** Production asset binding: the exporter supplies the expected direct parent
 * and GLB-local rest quaternion for every moving bone. The quaternion sign
 * is immaterial; an incompatible asset must not silently acquire motion. */
export type SecondaryAssetBoneSpec = SecondaryBoneSpec & {
  parentName: string;
  restQuaternion: readonly [number,number,number,number];
};
export type SecondaryAssetFrame = Omit<SecondaryFrame,'corePose'|'coreTranslations'>;
export function prepareHeroV2Secondary(model: ModelNode, specs: readonly SecondaryAssetBoneSpec[], envelope?: SecondaryEnvelope, rig: SecondaryRig='legacy-dummy-12-v1', additions: readonly SecondaryDeformSpec[]=[]): {
  update(frame: SecondaryAssetFrame): void;
  reset(): void;
  release(): void;
} {
  const names=coreNames(rig,additions);
  const expectedParents=rig==='mpfb-game-engine-53-v1'?deformParents(rig,additions):null;
  const reviewedScales=new Map(additions.map(b=>[b.name,b.restScale]));
  const core = new Map<string,Pivot>();
  const scales = new Map<Pivot,readonly [number,number,number]>();
  const parents = new Map<Pivot,Pivot|null>();
  // Secondary pivots are rotation-only; their mounted local origins must
  // stay fixed for the asset-specific clearance envelope to remain valid.
  const secondaryPositions = new Map<Pivot,readonly [number,number,number]>();
  function pin(node: Pivot): void {
    const p=node.scale;
    if (!p || ![p.x,p.y,p.z].every(v=>Number.isFinite(v)&&v>0)) throw new Error('invalid secondary rig scale: '+node.name);
    const reviewed=reviewedScales.get(node.name);
    if (reviewed && ![p.x,p.y,p.z].every((v,i)=>Math.abs(v-reviewed[i])<=1e-6*Math.max(1,Math.abs(reviewed[i])))) throw new Error('deform rest scale mismatch: '+node.name);
    scales.set(node,[p.x,p.y,p.z]); parents.set(node,node.parent);
  }
  const requested = new Map(specs.map(s=>[s.name,s]));
  const found = new Set<string>();
  if (specs.length>LIMIT.high || requested.size!==specs.length) throw new Error('invalid secondary asset spec count');
  if (specs.length && typeof envelope!=='function') throw new Error('missing secondary asset envelope');
  model.traverse(node=>{
    if (names.has(node.name)) {
      if (!node.isBone || core.has(node.name)) throw new Error('invalid core pose bone: '+node.name);
      if (rig==='mpfb-game-engine-53-v1') {
        if (node.parent?.name!==expectedParents?.get(node.name)) throw new Error('base rig parent mismatch: '+node.name);
        pin(node);
      }
      core.set(node.name,node);
    } else if (rig==='mpfb-game-engine-53-v1' && node.isBone && !/^H_sec_[a-zA-Z0-9_]+$/.test(node.name)) {
      // Unlisted facial/deform bones cannot enter the reviewed pose domain.
      throw new Error('unlisted base/deform bone: '+node.name);
    }
    const spec=requested.get(node.name);
    if (!spec) return;
    const q=node.quaternion, r=spec.restQuaternion;
    if (found.has(node.name) || !dedicated(node,names) || node.parent?.name!==spec.parentName ||
        !r || r.length!==4 || !r.every(Number.isFinite) || Math.abs(Math.hypot(...r)-1)>1e-5 ||
        ![q.x,q.y,q.z,q.w].every(Number.isFinite) || Math.abs(Math.hypot(q.x,q.y,q.z,q.w)-1)>1e-5 ||
        Math.min(Math.hypot(q.x-r[0],q.y-r[1],q.z-r[2],q.w-r[3]),Math.hypot(q.x+r[0],q.y+r[1],q.z+r[2],q.w+r[3]))>1e-5) {
      throw new Error('secondary asset rest/parent mismatch: '+node.name);
    }
    if (rig==='mpfb-game-engine-53-v1') pin(node);
    const p=node.position;
    if (!p || ![p.x,p.y,p.z].every(Number.isFinite)) throw new Error('invalid secondary pivot position: '+node.name);
    secondaryPositions.set(node,[p.x,p.y,p.z]);
    found.add(node.name);
  });
  if (core.size!==names.size || found.size!==requested.size) throw new Error('incomplete secondary asset contract');
  if (expectedParents) for (const [name,parent] of expectedParents) {
    if (name!=='Root' && core.get(name)?.parent!==core.get(parent)) throw new Error('base rig parent identity mismatch: '+name);
  }
  // Current G1 family exports have no authored secondary bindings. Keep
  // mount-time rig validation, but do not sample, allocate, or retain a driver
  // on the frame path until an asset actually has approved moving pivots.
  if (!specs.length) return { update(): void {}, reset(): void {}, release(): void {} };
  const driver=new HeroV2SecondaryDriver(bindHeroV2Secondary(model,specs,envelope,rig,additions));
  // Resolve the node references once; capture their live local rotations only
  // after H10 drives the core pose. Never use caller-supplied stale rotations.
  return {
    update(frame: SecondaryAssetFrame): void {
      for (const [node,rest] of scales) {
        const p=node.scale;
        if (node.parent!==parents.get(node) || !p || ![p.x,p.y,p.z].every((v,i)=>Number.isFinite(v)&&Math.abs(v-rest[i])<=1e-6*Math.max(1,Math.abs(rest[i])))) { driver.reset(); return; }
      }
      for (const [node,rest] of secondaryPositions) {
        const p=node.position;
        if (!p || ![p.x,p.y,p.z].every((v,i)=>Number.isFinite(v)&&Math.abs(v-rest[i])<=1e-6)) { driver.reset(); return; }
      }
      const pose: Record<string,readonly [number,number,number,number]> = Object.create(null);
      const translations: Record<string,readonly [number,number,number]> = Object.create(null);
      for (const [name,bone] of core) {
        const q=bone.quaternion;
        pose[name]=[q.x,q.y,q.z,q.w];
        const p=bone.position;
        translations[name]=[p.x,p.y,p.z];
      }
      driver.update({...frame,corePose:pose,coreTranslations:translations});
    },
    reset(): void { driver.reset(); },
    release(): void { driver.release(); core.clear(); scales.clear(); parents.clear(); secondaryPositions.clear(); },
  };
}
