import { springStep, secondaryTargets } from '../render/gfx/secondary-motion-data.mjs';

/** H09 / rig-contract/1. Presentation only: H10 supplies dedicated exported
 * child bones and calls after core pose drive, before render. No gameplay
 * joints, sockets, geometry, mesh weights, or old hero state are written.
 * Bounds are authored/validated by wardrobe/groom + rig owners, NOT inferred
 * collision detection. Missing bounds fail closed to authored neutral. */
export type SecondaryTier = 'high' | 'mid' | 'lite';
export type SecondaryChannel = 'hairPitch' | 'hairRoll' | 'clothPitch' | 'clothRoll' | 'bagPitch' | 'bagRoll';
export type SecondaryPose = { dt: number; speed: number; accel: number; turn: number; wind: number; phase: number; rebase?: boolean; tier: SecondaryTier };
type Q = { x: number; y: number; z: number; w: number; set(x: number, y: number, z: number, w: number): unknown };
type Pivot = { name: string; isBone?: boolean; parent: Pivot | null; quaternion: Q };
export type SecondaryRange = readonly [number, number];
export type SecondaryBinding = { bone: Pivot; channel: SecondaryChannel; axis: readonly [number, number, number]; gain: number; range: SecondaryRange; clearance: (pose: SecondaryPose) => SecondaryRange | null };
type State = { binding: SecondaryBinding; rest: readonly [number, number, number, number]; axis: readonly [number, number, number]; x: number; v: number };
const RATE: Record<SecondaryChannel, number> = { hairPitch: 2.1, hairRoll: 2.1, clothPitch: 1.7, clothRoll: 1.7, bagPitch: 3.2, bagRoll: 3.2 };
const LIMIT: Record<SecondaryTier, number> = { high: 24, mid: 8, lite: 0 };
const CORE = new Set(['H_torso','H_head','H_armL_shoulder','H_armL_elbow','H_armR_shoulder','H_armR_elbow','H_legL_hip','H_legL_knee','H_legL_foot','H_legR_hip','H_legR_knee','H_legR_foot']);
const validRange = (r: SecondaryRange | null): r is SecondaryRange => !!r && r.length === 2 && Number.isFinite(r[0]) && Number.isFinite(r[1]) && r[0] <= 0 && r[1] >= 0;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
function dedicated(b: Pivot): boolean {
  if (!b.isBone || !/^H_sec_[a-zA-Z0-9_]+$/.test(b.name)) return false;
  let p = b.parent;
  for (let i = 0; p && i < 32; i++, p = p.parent) {
    if (!p.isBone) return false;
    if (CORE.has(p.name)) return true;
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
  constructor(bindings: readonly SecondaryBinding[]) {
    if (bindings.length > LIMIT.high) throw new Error('secondary binding budget');
    const seen = new Set<Pivot>(), names = new Set<string>();
    for (const b of bindings) {
      const q = b.bone.quaternion, n = Math.hypot(...b.axis);
      const rest = [q.x,q.y,q.z,q.w] as const;
      if (!dedicated(b.bone) || seen.has(b.bone) || names.has(b.bone.name) ||
          !Object.hasOwn(RATE,b.channel) || !Number.isFinite(n) || n < 1e-8 ||
          !Number.isFinite(b.gain) || Math.abs(b.gain)>2 || !validRange(b.range) ||
          b.range[0]<-.8 || b.range[1]>.8 || typeof b.clearance !== 'function' ||
          Math.abs(Math.hypot(...rest)-1)>1e-5 || !rest.every(Number.isFinite)) throw new Error('invalid secondary binding: '+b.bone.name);
      seen.add(b.bone); names.add(b.bone.name);
      const binding = { ...b, range: [b.range[0],b.range[1]] as const };
      this.states.push({ binding, rest, axis:[b.axis[0]/n,b.axis[1]/n,b.axis[2]/n], x:0,v:0 });
    }
  }
  reset(): void { if (!this.released) for (const s of this.states) neutral(s); }
  update(p: SecondaryPose): void {
    if (this.released) return;
    if (!Object.hasOwn(LIMIT,p.tier) || p.rebase || ![p.dt,p.speed,p.accel,p.turn,p.wind,p.phase].every(Number.isFinite) || p.dt<=0 || p.dt>.25) { this.reset(); return; }
    if (this.tier !== p.tier) { this.reset(); this.tier=p.tier; }
    const limit = LIMIT[p.tier];
    if (!limit) return;
    const targets = secondaryTargets(p.speed,p.accel,p.turn,p.wind,p.phase);
    const dt = Math.min(.1,p.dt);
    for (let i=0;i<Math.min(limit,this.states.length);i++) {
      const s=this.states[i], b=s.binding;
      let live: SecondaryRange | null;
      try { live=b.clearance(p); } catch { neutral(s); continue; }
      if (!validRange(live)) { neutral(s); continue; }
      const lo=Math.max(b.range[0],live[0]), hi=Math.min(b.range[1],live[1]);
      const goal=clamp(targets[b.channel]*b.gain,lo,hi);
      const [x,v]=springStep(s.x,s.v,goal,RATE[b.channel],dt);
      s.x=clamp(x,lo,hi);
      s.v=(x!==s.x || (s.x<=lo && v<0) || (s.x>=hi && v>0)) ? 0 : v;
      write(s,s.x);
    }
  }
  release(): void { if (this.released) return; this.reset(); this.released=true; this.states.length=0; }
}
