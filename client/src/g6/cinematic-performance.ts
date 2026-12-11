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
// Radians: head pitch, torso pitch, torso roll. No head yaw, limbs, root or feet.
const moods: Record<Mood,readonly [number,number,number]> = {
  welcome:[.095,.025,.022],wonder:[-.11,-.025,.035],joy:[-.10,-.035,.045],
  reassure:[.12,.035,-.018],alert:[-.065,.045,-.035],resolve:[.095,.055,.012],
  curious:[-.085,.035,.04],humble:[.13,.025,-.02],
};
type Accent = { key: Family; headRX: number; torsoRX: number; torsoRZ: number };
let owner: object | null = null;
let accent: Accent | null = null;
export const cinematicOwnsSpeech = () => owner !== null;
const smooth = (v: number) => {const t = Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
export function beginCinematicPerformance(id: string, reduced = false, enabled = true) {
  const beats = Object.hasOwn(track,id) ? track[id] : undefined;
  if (!enabled || !beats) return null;
  const token = {}; owner = token; accent = null;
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
      accent = {key,headRX:head*envelope*pulse*size,torsoRX:lean*envelope*size,torsoRZ:roll*envelope*pulse*size};
    },
    finish() { if (owner===token) {owner=null;accent=null;} },
  };
}
export function applyCinematicAccent(pose: {headRX:number;torsoRX:number;torsoRZ:number}, key: string | undefined, anim: string, blocked: boolean): boolean {
  const a=accent;
  if (!a || a.key!==key || blocked || (anim!=='idle' && anim!=='talk')) return false;
  pose.headRX+=a.headRX;pose.torsoRX+=a.torsoRX;pose.torsoRZ+=a.torsoRZ;
  return true;
}
