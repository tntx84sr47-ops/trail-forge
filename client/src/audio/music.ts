import type {SoundName} from './bank';
export type Mood='day'|'sunset'|'night'|'storm'|'water'|'warm'|'focus'|'tension';
export interface MusicContext{timeOfDay:number;weather:string;nearFire:boolean;nearWater:boolean;focus:boolean;lowHp:boolean;hardcore:boolean}
export interface MusicSink{
  play(name:SoundName,position:undefined,gain:number,channel:'music',pitch:number,deterministic:boolean):boolean;
  setMusicEnvelope(gain:number,duck:boolean):void;
}
function random(seed:number,index:number,salt:number):number{
  let x=(seed^Math.imul(index+1,0x9e3779b1)^Math.imul(salt+1,0x85ebca6b))|0;
  x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return ((x^(x>>>16))>>>0)/4294967296;
}
export const CROSSFADE_SEC=4;
export function phrasePlan(seed:number,index:number):{duration:number;pause:number;notes:number[]}{
  const scale=[0,2,4,7,9];const notes:number[]=[];
  for(let i=0;i<48;i++)notes.push(scale[Math.floor(random(seed,index,i+2)*scale.length)]!);
  return {duration:40+Math.floor(random(seed,index,0)*51),pause:30+Math.floor(random(seed,index,1)*31),notes};
}
export function musicMood(c:MusicContext):Mood{
  const night=c.timeOfDay<.22||c.timeOfDay>.78;
  if(c.hardcore&&(c.lowHp||night))return 'tension';
  if(c.focus)return 'focus';if(c.nearFire)return 'warm';if(c.weather==='storm'||c.weather==='rain')return 'storm';
  if(night)return 'night';if(c.timeOfDay>.65&&c.timeOfDay<=.78)return 'sunset';if(c.nearWater)return 'water';return 'day';
}
const PAD:Record<Mood,SoundName>={day:'music-pad-day',sunset:'music-pad-sunset',night:'music-pad-night',storm:'music-pad-rain',water:'music-pad-water',warm:'music-pad-warm',focus:'music-pad-focus',tension:'music-pad-tension'};
const ROOT:Record<Mood,number>={day:1,sunset:.94,night:.84,storm:.75,water:1.12,warm:1,focus:.84,tension:.67};
const LEVEL:Record<Mood,number>={day:.82,sunset:.80,night:.5,storm:.45,water:.72,warm:.82,focus:.60,tension:.32};
/** Audio-clock sequencer; timing and score depend only on seed and phrase index.
 * The renderer is bounded by the shared voice pool. It may drop notes under load. */
export class MusicDirector{
  private enabled=false;private seed=0;private index=-1;private plan:ReturnType<typeof phrasePlan>|null=null;
  private startAt=0;private endAt=0;private pauseUntil=0;private nextBeat=0;private beat=0;private nextUpdate=0;
  private mood:Mood='day';private previous:Mood='day';private transitionAt=0;private phrase=false;
  start():void{if(this.enabled)return;this.enabled=true;this.plan=null;this.index=-1;this.nextUpdate=0;}
  stop(sink:MusicSink):void{this.enabled=false;this.plan=null;this.phrase=false;sink.setMusicEnvelope(0,false);}
  preview(sink:MusicSink):void{this.stop(sink);this.start();}
  probe(now:number){return {mood:this.mood,phase:this.phrase?'phrase':this.enabled?'pause':'idle',index:this.index,remaining:Math.max(0,(this.phrase?this.endAt:this.pauseUntil)-now)};}
  tick(now:number,seed:number,mood:Mood,duck:boolean,sink:MusicSink):void{
    if(!this.enabled||now<this.nextUpdate)return;this.nextUpdate=now+.18;
    if(seed!==this.seed){this.seed=seed;this.plan=null;this.index=-1;this.phrase=false;this.pauseUntil=0;}
    if(!this.plan||(!this.phrase&&now>=this.pauseUntil)){
      this.plan=phrasePlan(seed,++this.index);this.startAt=now;this.endAt=now+this.plan.duration;this.pauseUntil=this.endAt+this.plan.pause;
      this.nextBeat=now;this.beat=0;this.phrase=true;this.mood=this.previous=mood;this.transitionAt=now-CROSSFADE_SEC;
    }
    if(this.phrase&&now>=this.endAt)this.phrase=false;
    if(!this.phrase){sink.setMusicEnvelope(0,duck);return;}
    if(mood!==this.mood){this.previous=this.mood;this.mood=mood;this.transitionAt=now;}
    if(mood!=='tension'&&this.previous==='tension'){this.previous=mood;this.transitionAt=now-CROSSFADE_SEC;}
    const transition=Math.min(1,(now-this.transitionAt)/CROSSFADE_SEC);
    const level=LEVEL[this.previous]*(1-transition)+LEVEL[this.mood]*transition;
    const fade=Math.max(0,Math.min(1,(now-this.startAt)/CROSSFADE_SEC,(this.endAt-now)/CROSSFADE_SEC));
    sink.setMusicEnvelope(fade*level,duck);
    if(now<this.nextBeat||this.endAt-now<.8)return;
    const b=this.beat++;this.nextBeat=now+2;
    const semitone=this.plan.notes[b%this.plan.notes.length]!,pitch=2**(semitone/12);
    if(b%2===0){
      // The previous pad fades down while the new pad fades up over four seconds.
      if(transition<1&&this.previous!==this.mood)sink.play(PAD[this.previous],undefined,.55*(1-transition),'music',1,true);
      sink.play(PAD[this.mood],undefined,.55*transition,'music',1,true);
    }
    if(b%3!==2)sink.play('music-melody',undefined,this.mood==='tension'?.18:.32,'music',pitch*ROOT[this.mood],true);
    if(b%4===1&&(this.mood==='day'||this.mood==='focus'||this.mood==='warm'))sink.play('music-percussion',undefined,.18,'music',1,true);
  }
}
