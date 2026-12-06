export interface AudioMix{effects:number;music:number;ambience:number}
export const MIX_KEY='tf_audio_mix';
export const DEFAULT_MIX:Readonly<AudioMix>={effects:1,music:1,ambience:1}; // G193: music full by default
export function clampVolume(v:unknown,fallback:number):number{return typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):fallback;}
export function parseMix(raw:string|null):AudioMix{
  try{const x=raw?JSON.parse(raw):{};return {effects:clampVolume(x?.effects,DEFAULT_MIX.effects),music:clampVolume(x?.music,DEFAULT_MIX.music),ambience:clampVolume(x?.ambience,DEFAULT_MIX.ambience)};}catch{return {...DEFAULT_MIX};}
}
export function readMix():AudioMix{try{return parseMix(localStorage.getItem(MIX_KEY));}catch{return {...DEFAULT_MIX};}}
export function saveMix(m:AudioMix):void{try{localStorage.setItem(MIX_KEY,JSON.stringify(m));}catch{/* private storage */}}
