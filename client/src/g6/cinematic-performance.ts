/** Authored accent targets for the existing Poser. Uses the G6 scene clock, not an animator or AI. */
type Family = 'hero' | 'jacqueline' | 'adam';
type Mood = 'welcome' | 'wonder' | 'joy' | 'reassure' | 'alert' | 'resolve' | 'curious' | 'humble';
type Beat = readonly [Family, Mood] | null;
const track: Readonly<Record<string, readonly Beat[]>> = {
  pro_arrive: [['hero','welcome'],['jacqueline','wonder'],['adam','joy'],['hero','resolve']],
  pro_mist: [['jacqueline','alert'],['hero','reassure'],['jacqueline','joy'],['adam','resolve']],
  crossroads_lantern_framed: [['jacqueline','joy'],['adam','joy'],['hero','resolve'],['jacqueline','curious'],['hero','reassure']],
  ch1_marta_meet: [null,null,['hero','resolve']],
  ch1_night: [null,['jacqueline','resolve'],['adam','joy']],
  ch2_lantern_bottom: [['jacqueline','curious'],['hero','reassure'],['jacqueline','wonder'],['hero','resolve']],
  lake_lantern_framed: [['jacqueline','wonder'],null,['hero','humble'],null],
};
const labels: Record<Family,string> = {hero:'Папа',jacqueline:'Жаклин',adam:'Адам'};
// Radians: head pitch, torso pitch, torso roll. Gaze separately uses bounded head yaw.
const moods: Record<Mood,readonly [number,number,number]> = {
  welcome:[.095,.025,.022],wonder:[-.11,-.025,.035],joy:[-.10,-.035,.045],
  reassure:[.12,.035,-.018],alert:[-.065,.045,-.035],resolve:[.095,.055,.012],
  curious:[-.085,.035,.04],humble:[.13,.025,-.02],
};
// Explicit partner per line; null keeps attention on the authored object or environment.
const partners: Readonly<Record<string, readonly (Family | null)[]>> = {
  pro_arrive: ['jacqueline','hero','hero',null],
  pro_mist: [null,'jacqueline',null,'hero'],
  crossroads_lantern_framed: [null,'jacqueline',null,'hero','jacqueline'],
  ch1_marta_meet: [null,null,null],
  ch1_night: [null,null,'jacqueline'],
  ch2_lantern_bottom: [null,'jacqueline','hero','jacqueline'],
  lake_lantern_framed: [null,null,null,null],
};
// A missing or uncertain hand state is deliberately treated as occupied.
export type CinematicActor = { key: string; root: object; x: number; z: number; handsFree?: boolean };
// Right-arm targets (shoulder pitch, yaw, roll, elbow pitch). Small, one-handed
// accents; no pointing finger, prop contact, IK or new clock. The crossed-arm
// Jacqueline rest pose blends toward an open arm instead of adding more flexion.
const gestures: Partial<Record<Mood, readonly [number,number,number,number]>> = {
  welcome:[-.48,0,.24,-.65],wonder:[-.36,0,.22,-.48],joy:[-.55,0,.26,-.60],
  reassure:[-.42,0,.20,-.58],resolve:[-.40,0,.18,-.60],curious:[-.30,0,.22,-.46],
};
let cast: CinematicActor[] = [];
/** The current local render frame supplies exact rig identities, never a nearest actor. */
export function setCinematicCast(actors: readonly CinematicActor[]): void {
  cast = owner ? actors.filter(a => Object.hasOwn(labels,a.key) && Number.isFinite(a.x) && Number.isFinite(a.z) &&
    actors.filter(b => b.key === a.key || b.root === a.root).length === 1) : [];
}
type Accent = { key: Family; mood: Mood; partner: Family | null; envelope: number; pulse: number; headRX: number; torsoRX: number; torsoRZ: number };
let owner: object | null = null;
let accent: Accent | null = null;
export const cinematicOwnsSpeech = () => owner !== null;
const smooth = (v: number) => {const t = Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
export function beginCinematicPerformance(id: string, reduced = false, enabled = true) {
  const beats = Object.hasOwn(track,id) ? track[id] : undefined;
  if (!enabled || !beats) return null;
  const token = {}; owner = token; accent = null; cast = [];
  return {
    frame(index: number, speaker: string | undefined, elapsed: number, duration: number) {
      if (owner !== token) return;
      accent = null;
      if (reduced || !Number.isInteger(index) || !Number.isFinite(elapsed) || !Number.isFinite(duration) || duration <= 0 || elapsed < 0 || elapsed >= duration) return;
      const beat = beats[index];
      if (!beat || labels[beat[0]] !== speaker) return; // named NPCs are not guessed from proximity
      const [key,mood] = beat;
      const [head,lean,roll] = moods[mood];
      const phase = elapsed/duration;
      const edge = Math.min(.45,duration*.22);
      const envelope = smooth(elapsed/edge)*smooth((duration-elapsed)/edge);
      const pulse = .40+.60*Math.sin(Math.PI*phase)**2;
      const size = key==='adam' ? .8 : 1;
      accent = {key,mood,partner:partners[id]?.[index] ?? null,envelope,pulse,headRX:head*envelope*pulse*size,torsoRX:lean*envelope*size,torsoRZ:roll*envelope*pulse*size};
    },
    finish() { if (owner===token) {owner=null;accent=null;cast=[];} },
  };
}
export function applyCinematicAccent(pose: {headRX:number;headRY:number;torsoRX:number;torsoRY:number;torsoRZ:number;sRx?:number;sRy?:number;sRz?:number;eRx?:number}, key: string | undefined, anim: string, blocked: boolean, root: object, yaw: number): boolean {
  const a=accent;
  if (!a || blocked || (anim!=='idle' && anim!=='talk')) return false;
  const self=cast.find(c=>c.root===root && c.key===key);
  if (!self) return false;
  const speaking=a.key===self.key;
  if (!speaking && a.partner!==self.key) return false;
  if (speaking) {pose.headRX+=a.headRX;pose.torsoRX+=a.torsoRX;pose.torsoRZ+=a.torsoRZ;}
  // No arm changes for listeners, held tools, reduced motion, existing talk poses,
  // or uncertain hand ownership. Preserve the prior gaze/torso behavior.
  const g=gestures[a.mood];
  if (speaking && self.handsFree===true && anim==='idle' && g) {
    const weight=a.envelope*a.pulse*(a.key==='adam'?.6:a.key==='jacqueline'?.45:.7);
    const fields=['sRx','sRy','sRz','eRx'] as const;
    for (const [i,k] of fields.entries()) {
      const value=pose[k];
      if (typeof value==='number' && Number.isFinite(value)) pose[k]=value+(g[i]!-value)*weight;
    }
  }
  const target=cast.find(c=>c.key===(speaking?a.partner:a.key));
  if (!target || !Number.isFinite(yaw)) return speaking;
  const dx=target.x-self.x,dz=target.z-self.z,dist=Math.hypot(dx,dz);
  if (dist<.8 || dist>7) return speaking;
  const raw=Math.atan2(dx,dz)-yaw-pose.torsoRY;
  const bearing=Math.atan2(Math.sin(raw),Math.cos(raw));
  if (Math.abs(bearing)>1.05) return speaking; // no over-the-shoulder head snap
  const desired=Math.max(-.36,Math.min(.36,bearing));
  const weight=a.envelope*.8*smooth((1.05-Math.abs(bearing))/.25);
  pose.headRY+=(desired-pose.headRY)*weight;
  if (!speaking) pose.headRX+=.04*a.envelope*a.pulse*weight;
  return true;
}

// Track only the four added arm channels through the existing linear Poser
// blend. On hard ownership loss subtract the old contribution, not the base pose.
const armFields = ['sRx','sRy','sRz','eRx'] as const;
type ArmPose = Record<typeof armFields[number], number>;
export function cinematicArmBase(pose: ArmPose, key: string | undefined, anim: string, blocked: boolean, root: object): number[] | undefined {
  if (blocked || anim !== 'idle' || !owner || !cast.some(c => c.root === root && c.key === key && c.handsFree === true)) return undefined;
  return armFields.map(k => pose[k]);
}
export class CinematicArmResidue {
  private readonly delta = [0,0,0,0];
  step(cur: ArmPose, tgt: ArmPose, base: number[] | undefined, k: number, contact: boolean): void {
    for (let i=0;i<armFields.length;i++) {
      const field=armFields[i]!;
      const old=this.delta[i]!*(1-k);
      if (!base) {
        // Contact already snapped the pitch/elbow to the gameplay target.
        if (!(contact && (field==='sRx'||field==='eRx'))) cur[field]-=old;
        this.delta[i]=0;
      } else this.delta[i]=old+(tgt[field]-base[i]!)*k;
    }
  }
}
