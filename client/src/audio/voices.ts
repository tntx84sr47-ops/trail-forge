import type {SoundName} from './bank';
import type {A3SoundId} from './a3-defs';
export type VoiceName=SoundName|A3SoundId;
export interface Voice {name:VoiceName;priority:number;started:number;ends:number;stop:()=>void}
export class VoicePool {
  readonly active:Voice[]=[];
  private readonly last=new Map<VoiceName,number>();
  limit=8;
  prune(now:number):void {for(let i=this.active.length-1;i>=0;i--)if(this.active[i]!.ends<=now)this.active.splice(i,1);}
  setLimit(limit:number):void {this.limit=Math.max(1,Math.min(8,limit|0));while(this.active.length>this.limit)this.evict(this.victim());}
  private victim():number {let k=0;for(let i=1;i<this.active.length;i++){const a=this.active[i]!,b=this.active[k]!;if(a.priority<b.priority||(a.priority===b.priority&&a.started<b.started))k=i;}return k;}
  private evict(i:number):void {this.active.splice(i,1)[0]?.stop();}
  reserve(name:VoiceName,priority:number,now:number):boolean {
    this.prune(now);if(now-(this.last.get(name)??-Infinity)<.09)return false;
    if(this.active.length>=this.limit){const i=this.victim();if(this.active[i]!.priority>priority)return false;this.evict(i);}
    this.last.set(name,now);return true;
  }
  add(v:Voice):void {this.active.push(v);}
  stopVoice(stop:()=>void):void{for(let i=this.active.length-1;i>=0;i--)if(this.active[i]!.stop===stop){this.evict(i);return;}}
  stopName(name:VoiceName):void {for(let i=this.active.length-1;i>=0;i--)if(this.active[i]!.name===name)this.evict(i);}
  stopAll():void {while(this.active.length)this.evict(this.active.length-1);}
}
