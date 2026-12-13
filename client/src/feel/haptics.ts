export type HapticReason='hit'|'craft'|'tree'|'capture'|'level'|'pack'|'horse'|'liveops'|'jump'|'land'|'axe';
const PATTERNS:Record<HapticReason,number|number[]>={
  hit:12,
  jump:18,
  land:[10,28,16],
  axe:[14,22,12],
  craft:[12,24,18],
  tree:[18,30,12],
  capture:[12,25,12,25,18],
  level:[16,30,20],
  // G222: soft double-tap when haul enters near / ready
  pack:[10,40,14],
  // G228: soft nudge when living-mount hunger/slow first arms
  horse:[8,50,12],
  // G259: soft calendar chime nudge for seasonal liveops toast
  liveops:[10,35,10],
};
export function hapticAllowed(battery:boolean,reduced:boolean,enabled:boolean,supported:boolean):boolean{return !battery&&!reduced&&enabled&&supported;}
export class Haptics{
  private battery=false;private reduced=false;private enabled=false;private last=-Infinity;
  configure(battery:boolean,reduced:boolean,enabled:boolean):void{
    const was=this.enabled&&!this.battery&&!this.reduced;this.battery=battery;this.reduced=reduced;this.enabled=enabled;
    if(was&&(!enabled||battery||reduced)&&typeof navigator!=='undefined'&&typeof navigator.vibrate==='function')try{navigator.vibrate(0);}catch{/* unsupported */}
  }
  pulse(reason:HapticReason,now=performance.now()):boolean{
    const support=typeof navigator!=='undefined'&&typeof navigator.vibrate==='function';
    if(!hapticAllowed(this.battery,this.reduced,this.enabled,support)||now-this.last<85)return false;
    try{const ok=navigator.vibrate(PATTERNS[reason]);if(ok)this.last=now;return ok;}catch{return false;}
  }
}
export const haptics=new Haptics();
