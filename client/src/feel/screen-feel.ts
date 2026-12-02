export type ShakeReason='tree'|'land'|'thunder';
const STRENGTH:Record<ShakeReason,number>={tree:.028,land:.020,thunder:.012};
const LENGTH:Record<ShakeReason,number>={tree:.25,land:.18,thunder:.20};
/** Positional displacement in metres. Norm is always <= 0.03 m. */
export class ScreenFeel{
  readonly offset={x:0,y:0,z:0};
  private elapsed=0;private duration=0;private amplitude=0;private enabled=true;
  configure(battery:boolean,reduced:boolean):void{this.enabled=!battery&&!reduced;if(!this.enabled)this.clear();}
  trigger(reason:ShakeReason):void{if(!this.enabled)return;this.elapsed=0;this.duration=LENGTH[reason];this.amplitude=STRENGTH[reason];this.offset.x=this.offset.y=this.offset.z=0;}
  clear():void{this.elapsed=this.duration=this.amplitude=0;this.offset.x=this.offset.y=this.offset.z=0;}
  update(dt:number):void{
    if(!this.enabled||this.duration<=0)return;
    this.elapsed+=Math.max(0,Math.min(.25,dt));if(this.elapsed>=this.duration){this.clear();return;}
    const t=this.elapsed,env=Math.sin(Math.PI*t/this.duration)*(1-t/this.duration)*this.amplitude/Math.sqrt(3);
    this.offset.x=Math.sin(t*80)*env;this.offset.y=Math.sin(t*63)*env;this.offset.z=Math.sin(t*71)*env;
  }
}
export const screenFeel=new ScreenFeel();
/** Narrow bridge because rig.ts is limited to one line and cannot add a separate import. */
export function installFeelBridge():void{
  (globalThis as typeof globalThis&{__tfScreenFeelOffset?:typeof screenFeel.offset}).__tfScreenFeelOffset=screenFeel.offset;
}
