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
type DialogueLine = { at: number; end: number; speaker: string };
type Focus = { key: Family; partner: Family; envelope: number };
let focus: Focus | null = null;
// Authored, line-local listening beats. Values: role, delay (s), duration (s),
// head pitch, torso pitch, torso roll (radians). No face, yaw, arm or root motion.
type ReactionBeat = readonly [Family, number, number, number, number, number];
const reactions: Readonly<Record<string, Readonly<Partial<Record<number, readonly ReactionBeat[]>>>>> = {
  pro_mist: {
    0: [['hero',.18,1.65,-.055,.035,-.016],['adam',.42,1.35,-.075,.022,.026]],
    2: [['hero',.35,1.85,.065,-.025,.012],['adam',.62,1.40,-.090,-.020,.030]],
  },
  crossroads_lantern_framed: {0: [['hero',.22,1.7,-.048,-.020,.012],['adam',.50,1.5,-.086,-.022,.028]]},
  ch2_lantern_bottom: {0: [['hero',.25,1.85,.065,.028,-.018],['adam',.58,1.55,.052,.020,.021]]},
  lake_lantern_framed: {0: [['hero',.30,1.95,-.062,-.025,.014],['adam',.55,1.65,-.080,-.018,.026]]},
};
type Reaction = {key: Family; speaker: Family; headRX: number; torsoRX: number; torsoRZ: number};
let activeReactions: Reaction[] = [];
type Subject = {x:number;z:number};
type ObjectFocus = {point:Subject; speaker:Family; elapsed:number; duration:number};
let objectFocus: ObjectFocus | null = null;
// Only the two actual lantern reveal lines have a verified canonical object anchor.
function sampleObjectFocus(id:string,index:number,speaker:Family,elapsed:number,duration:number,point?:Subject): ObjectFocus|null {
  if ((id!=='crossroads_lantern_framed' && id!=='lake_lantern_framed') || index!==0 || speaker!=='jacqueline' || !point || !Number.isFinite(point.x) || !Number.isFinite(point.z)) return null;
  return {point:{x:point.x,z:point.z},speaker,elapsed,duration};
}
function applyObjectFocus(pose:{headRY:number;torsoRY:number},self:CinematicActor,yaw:number,anim:string):boolean {
  const f=objectFocus;
  if (!f || (anim!=='idle' && self.key!==f.speaker) || !Number.isFinite(yaw) || !Number.isFinite(pose.headRY) || !Number.isFinite(pose.torsoRY)) return false;
  const source=cast.find(c=>c.key===f.speaker);
  if (!source || Math.hypot(source.x-f.point.x,source.z-f.point.z)>7) return false;
  if (self!==source && Math.hypot(source.x-self.x,source.z-self.z)>7) return false;
  const dx=f.point.x-self.x,dz=f.point.z-self.z,dist=Math.hypot(dx,dz);
  if (dist<.8 || dist>7) return false;
  const raw=Math.atan2(dx,dz)-yaw-pose.torsoRY,bearing=Math.atan2(Math.sin(raw),Math.cos(raw));
  if (Math.abs(bearing)>=1.05) return false;
  const delay=self.key===f.speaker ? .12 : self.key==='adam'?.50:.28;
  const end=f.duration-.15,span=end-delay;
  if (span<.5 || f.elapsed<=delay || f.elapsed>=end) return false;
  const weight=.8*smooth((f.elapsed-delay)/.45)*smooth((end-f.elapsed)/.45)*smooth((1.05-Math.abs(bearing))/.25);
  const desired=Math.max(-.36,Math.min(.36,bearing));
  pose.headRY+=(desired-pose.headRY)*weight;
  return weight>0;
}
function sampleReactions(id: string, index: number, speaker: Family, elapsed: number, duration: number): Reaction[] {
  const beats=reactions[id]?.[index] ?? [];
  const out: Reaction[]=[];
  for (const [key,delay,length,head,lean,roll] of beats) {
    const end=Math.min(delay+length,duration-.15), span=end-delay;
    if (span<.25 || elapsed<=delay || elapsed>=end || key===speaker) continue;
    const phase=(elapsed-delay)/span;
    const weight=smooth(phase/.28)*smooth((1-phase)/.48);
    out.push({key,speaker,headRX:head*weight,torsoRX:lean*weight,torsoRZ:roll*weight});
  }
  return out;
}
/** Bridge only reciprocal, explicitly authored partner handoffs in short subtitle gaps.
 * Head yaw only; never extend an emotional or arm accent into silence. */
function conversationFocus(id: string, lines: readonly DialogueLine[], t: number): Focus | null {
  const beats = track[id], pairs = partners[id];
  if (!beats || !pairs || lines.length !== beats.length || !Number.isFinite(t) || t < 0) return null;
  const valid = (i: number) => {
    const l = lines[i], b = beats[i], partner = pairs[i];
    return l && b && partner && l.speaker === labels[b[0]] && Number.isFinite(l.at) && Number.isFinite(l.end) && l.end > l.at;
  };
  const linked = (i: number) => {
    if (!valid(i) || !valid(i+1)) return false;
    const a = beats[i]!, b = beats[i+1]!, gap = lines[i+1]!.at-lines[i]!.end;
    return a[0] === pairs[i+1] && b[0] === pairs[i] && gap >= 0 && gap <= .5;
  };
  for (let i=0;i<lines.length;i++) {
    if (!linked(i) || (i>0 && linked(i-1))) continue;
    let j=i+1; while (linked(j)) j++;
    const start=lines[i]!.at, end=lines[j]!.end;
    if (t<start || t>=end) continue;
    const rise=Math.min(.45,(lines[i]!.end-start)*.22);
    const fall=Math.min(.45,(end-lines[j]!.at)*.22);
    return {key:beats[i]![0],partner:pairs[i]!,envelope:smooth((t-start)/rise)*smooth((end-t)/fall)};
  }
  return null;
}
export const cinematicOwnsSpeech = () => owner !== null;
const smooth = (v: number) => {const t = Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
export function beginCinematicPerformance(id: string, reduced = false, enabled = true) {
  const beats = Object.hasOwn(track,id) ? track[id] : undefined;
  if (!enabled || !beats) return null;
  const token = {}; owner = token; accent = null; focus = null; activeReactions = []; objectFocus = null; cast = [];
  return {
    frame(index: number, speaker: string | undefined, elapsed: number, duration: number, context?: {lines: readonly DialogueLine[]; time: number; subject?: Subject}) {
      if (owner !== token) return;
      accent = null; focus = null; activeReactions = []; objectFocus = null;
      if (!reduced && context) focus = conversationFocus(id, context.lines, context.time);
      if (reduced || !Number.isInteger(index) || !Number.isFinite(elapsed) || !Number.isFinite(duration) || duration <= 0 || elapsed < 0 || elapsed >= duration) return;
      const beat = beats[index];
      if (!beat || labels[beat[0]] !== speaker) return; // named NPCs are not guessed from proximity
      const [key,mood] = beat;
      activeReactions = sampleReactions(id,index,key,elapsed,duration);
      objectFocus = sampleObjectFocus(id,index,key,elapsed,duration,context?.subject);
      const [head,lean,roll] = moods[mood];
      const phase = elapsed/duration;
      const edge = Math.min(.45,duration*.22);
      const envelope = smooth(elapsed/edge)*smooth((duration-elapsed)/edge);
      const pulse = .40+.60*Math.sin(Math.PI*phase)**2;
      const size = key==='adam' ? .8 : 1;
      accent = {key,mood,partner:partners[id]?.[index] ?? null,envelope,pulse,headRX:head*envelope*pulse*size,torsoRX:lean*envelope*size,torsoRZ:roll*envelope*pulse*size};
    },
    finish() { if (owner===token) {owner=null;accent=null;focus=null;activeReactions=[];objectFocus=null;cast=[];} },
  };
}
export function applyCinematicAccent(pose: {headRX:number;headRY:number;torsoRX:number;torsoRY:number;torsoRZ:number;sRx?:number;sRy?:number;sRz?:number;eRx?:number}, key: string | undefined, anim: string, blocked: boolean, root: object, yaw: number): boolean {
  const a=accent;
  if ((!a && !focus) || blocked || (anim!=='idle' && anim!=='talk')) return false;
  const self=cast.find(c=>c.root===root && c.key===key);
  if (!self) return false;
  const speaking=!!a && a.key===self.key;
  const attentive=focus && (focus.key===self.key || focus.partner===self.key) ? focus : null;
  if (!speaking && a?.partner!==self.key && !attentive) {
    // Never layer over an existing speaker/partner animation. Require exact local
    // speaker identity and proximity; no inferred NPC, object or world position.
    const reaction = anim==='idle' ? activeReactions.find(r=>r.key===self.key) : undefined;
    const source = reaction ? cast.find(c=>c.key===reaction.speaker) : undefined;
    let applied=false;
    if (reaction && source) {
      const distance=Math.hypot(source.x-self.x,source.z-self.z);
      if (distance>=.8 && distance<=7) {
        pose.headRX+=reaction.headRX;pose.torsoRX+=reaction.torsoRX;pose.torsoRZ+=reaction.torsoRZ;applied=true;
      }
    }
    return applyObjectFocus(pose,self,yaw,anim) || applied;
  }
  if (speaking && a) {pose.headRX+=a.headRX;pose.torsoRX+=a.torsoRX;pose.torsoRZ+=a.torsoRZ;}
  // No arm changes for listeners, held tools, reduced motion, existing talk poses,
  // or uncertain hand ownership. Preserve the prior gaze/torso behavior.
  const g=a ? gestures[a.mood] : undefined;
  if (speaking && a && self.handsFree===true && anim==='idle' && g) {
    const weight=a.envelope*a.pulse*(a.key==='adam'?.6:a.key==='jacqueline'?.45:.7);
    const fields=['sRx','sRy','sRz','eRx'] as const;
    for (const [i,k] of fields.entries()) {
      const value=pose[k];
      if (typeof value==='number' && Number.isFinite(value)) pose[k]=value+(g[i]!-value)*weight;
    }
  }
  if (!attentive && speaking && a?.partner===null && applyObjectFocus(pose,self,yaw,anim)) return true;
  const targetKey=attentive ? (attentive.key===self.key ? attentive.partner : attentive.key) : (speaking?a?.partner:a?.key);
  const target=cast.find(c=>c.key===targetKey);
  if (!target || !Number.isFinite(yaw)) return speaking;
  const dx=target.x-self.x,dz=target.z-self.z,dist=Math.hypot(dx,dz);
  if (dist<.8 || dist>7) return speaking;
  const raw=Math.atan2(dx,dz)-yaw-pose.torsoRY;
  const bearing=Math.atan2(Math.sin(raw),Math.cos(raw));
  if (Math.abs(bearing)>1.05) return speaking; // no over-the-shoulder head snap
  const desired=Math.max(-.36,Math.min(.36,bearing));
  const admission=smooth((1.05-Math.abs(bearing))/.25);
  const weight=(attentive?.envelope ?? a?.envelope ?? 0)*.8*admission;
  pose.headRY+=(desired-pose.headRY)*weight;
  if (!speaking && a && a.partner===self.key) pose.headRX+=.04*a.envelope*a.pulse*(a.envelope*.8*admission);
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
