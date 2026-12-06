import {type BedLoop} from './material';
import {SpaceMixer} from './space';
import {PEAK_LIMIT,SOUND_NAMES,SOUNDS,synthesize,soundGain,soundPriority,type SoundName} from './bank';
import {quietTargetMaster} from './quiet-cap.ts';
import {VoicePool} from './voices';
import type {Environment} from './env';
import {readMix,clampVolume,type AudioMix} from './mix';
import {DIALOGUE_AMB_MUL,DIALOGUE_MUSIC_MUL,DIALOGUE_SFX_MUL} from './dialogue-duck';
export interface Point {x:number;y:number;z:number}
export class AudioEngine {
  ctx:AudioContext|null=null;
  effects:GainNode|null=null;music:GainNode|null=null;ambience:GainNode|null=null;
  private masterNode:GainNode|null=null;
  private space:SpaceMixer|null=null;
  private worker:Worker|null=null;private workerFailed=false;private busy=false;
  private jobs=new Map<string,{name:SoundName|BedLoop;variant:number;bed:boolean;resolve:(b:AudioBuffer|null)=>void;promise:Promise<AudioBuffer|null>}>();
  private queue:string[]=[];
  private master=.25;private muted=false;private quiet=true;private hardcore=false;
  private installed=false;private warming=false;private battery=false;private bedCount=0;
  private readonly buffers=new Map<SoundName,Array<AudioBuffer|undefined>>();
  private readonly variants=new Map<SoundName,number>();
  readonly voices=new VoicePool();readonly log:string[]=[];
  private mix:AudioMix=readMix();private musicEnvelope=0;private duck=false;private menuDuck=false;private storyDuck=false;private eventDuckUntil=0;private wasEventDuck=false;private adult=false;private env:Environment='field';
  private wildlife: {kind:BedLoop;gain:GainNode;level:number;stop:()=>void}|null=null;
  private wildlifeBuffers=new Map<BedLoop,AudioBuffer>();
  unlockOnGesture():void {
    if(this.installed)return;this.installed=true;
    const unlock=()=>{if(!this.ctx||this.ctx.state==='suspended')void this.ensure();};
    window.addEventListener('pointerdown',unlock,{passive:true});window.addEventListener('touchstart',unlock,{passive:true});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){this.voices.stopAll();void this.ctx?.suspend().catch(()=>{});}
      else {void this.ctx?.resume().catch(()=>{});this.pump();}
    });
  }
  async ensure():Promise<void> {
    if(typeof window==='undefined'||document.hidden)return;
    if(!this.ctx){
      const AC=window.AudioContext??(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
      if(!AC)return;
      const c=this.ctx=new AC(),input=c.createGain();
      this.effects=c.createGain();this.music=c.createGain();this.ambience=c.createGain();
      this.effects.connect(input);this.music.connect(input);this.ambience.connect(input);
      this.space=new SpaceMixer(c,this.effects,input);
      this.startWorker();
      const comp=c.createDynamicsCompressor();comp.threshold.value=-18;comp.knee.value=12;comp.ratio.value=8;comp.attack.value=.006;comp.release.value=.18;
      const ceiling=c.createWaveShaper(),curve=new Float32Array(4097);
      for(let i=0;i<curve.length;i++)curve[i]=PEAK_LIMIT*.98*Math.tanh((i/2048-1)*3);
      ceiling.curve=curve;
      this.masterNode=c.createGain();this.masterNode.gain.value=this.target();
      input.connect(comp).connect(ceiling).connect(this.masterNode).connect(c.destination);
      this.setMix(this.mix.effects,this.mix.music,this.mix.ambience);
    }
    if(this.ctx.state==='suspended')await this.ctx.resume().catch(()=>{});
    this.warm();
  }
  private startWorker():void{
    try{this.worker=new Worker(new URL('./synth-worker.ts',import.meta.url),{type:'module'});this.worker.onmessage=(e:MessageEvent<{id:string;pcm?:Float32Array}>)=>{const job=this.jobs.get(e.data.id);if(job){this.jobs.delete(e.data.id);const b=e.data.pcm?this.store(job.name,job.variant,job.bed,e.data.pcm):null;job.resolve(b);}this.busy=false;this.pump();};this.worker.onerror=()=>{this.workerFailed=true;this.worker?.terminate();this.worker=null;this.busy=false;for(const j of this.jobs.values())j.resolve(null);this.jobs.clear();this.queue.length=0;};}catch{this.workerFailed=true;}
  }
  private store(n:SoundName|BedLoop,v:number,bed:boolean,pcm:Float32Array):AudioBuffer{
    const b=this.ctx!.createBuffer(1,pcm.length,24000);b.getChannelData(0).set(pcm);
    if(bed)this.wildlifeBuffers.set(n as BedLoop,b);else{let list=this.buffers.get(n as SoundName);if(!list){list=[];this.buffers.set(n as SoundName,list);}if(!(this.battery&&n.startsWith('music-pad-')&&v>0))list[v]=b;}return b;
  }
  private pump():void{if(this.busy||!this.worker||document.hidden)return;while(this.queue.length){const id=this.queue.shift()!,j=this.jobs.get(id);if(!j)continue;this.busy=true;this.worker.postMessage({id,name:j.name,variant:j.variant,bed:j.bed});break;}}
  private request(n:SoundName|BedLoop,v:number,bed=false,urgent=false):Promise<AudioBuffer|null>{
    const cached=bed?this.wildlifeBuffers.get(n as BedLoop):this.buffers.get(n as SoundName)?.[v];if(cached)return Promise.resolve(cached);
    if(!this.ctx)return Promise.resolve(null);const id=`${bed?'bed':'sfx'}:${n}:${v}`,old=this.jobs.get(id);if(old){if(urgent){const at=this.queue.indexOf(id);if(at>=0){this.queue.splice(at,1);this.queue.unshift(id);}}return old.promise;}
    if(this.workerFailed||!this.worker)return Promise.resolve(null);
    let resolve!:(b:AudioBuffer|null)=>void;const promise=new Promise<AudioBuffer|null>(r=>{resolve=r;});this.jobs.set(id,{name:n,variant:v,bed,resolve,promise});if(urgent)this.queue.unshift(id);else this.queue.push(id);this.pump();return promise;
  }
  prepare(n:SoundName):Promise<AudioBuffer|null>{const k=this.battery&&n.startsWith('music-pad-')?0:(this.variants.get(n)??0)%3;return SOUNDS[n][0]<=.12?Promise.resolve(this.getBuffer(n,k)):this.request(n,k,false,true);}
  prepareBed(n:BedLoop):Promise<AudioBuffer|null>{return this.request(n,0,true,true);}
  private warm():void {
    if(this.warming)return;this.warming=true;let i=0;
    const schedule=()=>{if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(next,{timeout:500});else window.setTimeout(next,40);};
    const next=()=>{if(!this.ctx)return;if(document.hidden||this.battery){window.setTimeout(schedule,500);return;}if(i<SOUND_NAMES.length*3){const n=SOUND_NAMES[Math.floor(i/3)]!,v=i++%3;void this.request(n,v).then(schedule);}};
    schedule();
  }
  private getBuffer(n:SoundName,v:number):AudioBuffer|null{
    const cached=this.buffers.get(n)?.[v];if(cached)return cached;
    // Only very short UI transients may render synchronously; heavier sounds queue and skip this hit.
    if(SOUNDS[n][0]<=.12)return this.store(n,v,false,synthesize(n,v));
    void this.request(n,v,false,true);return null;
  }
  // G160/G193: quiet soft-cap (see quiet-cap.ts) — parental quiet must stay audible
  private target():number{return quietTargetMaster({master:this.master,muted:this.muted,quiet:this.quiet});}
  configure(master:number,muted:boolean,quiet:boolean,battery:boolean,hardcore:boolean,adult=hardcore):void{
    const before=this.target();this.master=clampVolume(master,this.master);this.muted=muted;this.quiet=quiet;this.hardcore=hardcore;this.adult=adult;if(!adult)this.voices.stopName('low-hp-heartbeat');
    if(battery&&!this.battery){for(const n of SOUND_NAMES)if(n.startsWith('music-pad-')){const b=this.buffers.get(n);if(b)b.length=1;}}this.battery=battery;this.voices.setLimit((battery?4:8)-this.bedCount);if(!hardcore){this.voices.stopName('animal-wolf');this.voices.stopName('music-pad-tension');}const next=this.target();
    if(this.masterNode&&this.ctx&&next!==before){const t=this.ctx.currentTime;this.masterNode.gain.cancelScheduledValues(t);if(quiet&&next<before)this.masterNode.gain.setValueAtTime(next,t);else this.masterNode.gain.setTargetAtTime(next,t,.04);}
    if(muted)this.voices.stopAll();
    this.updateClock();
  }
  reserveBeds(n:number):void{this.bedCount=Math.max(0,Math.min(3,n|0));this.voices.setLimit((this.battery?4:8)-this.bedCount);}
  get continuousVoices():number{return this.bedCount;}
  setMaster(v:number):void{this.configure(v,this.muted,this.quiet,this.battery,this.hardcore,this.adult);}
  setMuted(v:boolean):void{this.configure(this.master,v,this.quiet,this.battery,this.hardcore,this.adult);}
  setMix(effects:number,music:number,ambience:number):void{
    this.mix.effects=clampVolume(effects,this.mix.effects);this.mix.music=clampVolume(music,this.mix.music);this.mix.ambience=clampVolume(ambience,this.mix.ambience);
    if(!this.ctx)return;const t=this.ctx.currentTime;
    this.effects?.gain.setTargetAtTime(this.mix.effects,t,.08);this.refreshDuck();
  }
  getMix():AudioMix{return {...this.mix};}
  setMusicEnvelope(v:number,duck:boolean):void{
    const next=Math.max(0,Math.min(1,v));if(this.musicEnvelope===next&&this.duck===duck)return;
    this.musicEnvelope=next;this.duck=duck;const c=this.ctx;
    if(c)this.refreshDuck();
  }
  private refreshDuck():void{
    const c=this.ctx;if(!c)return;const event=c.currentTime<this.eventDuckUntil;
    // G175: storyDuck cuts SFX hard; menuDuck softens music/ambience for panels
    const musicMul=(this.duck||this.menuDuck?.501187:1)*(this.storyDuck?DIALOGUE_MUSIC_MUL:1)*(event?.50:1);
    const ambMul=(this.menuDuck?.42:1)*(this.storyDuck?DIALOGUE_AMB_MUL:1);
    const sfxMul=this.storyDuck?DIALOGUE_SFX_MUL:1;
    this.music?.gain.setTargetAtTime(this.mix.music*this.musicEnvelope*musicMul,c.currentTime,.12);
    this.ambience?.gain.setTargetAtTime(this.mix.ambience*ambMul,c.currentTime,.15);
    this.effects?.gain.setTargetAtTime(this.mix.effects*sfxMul,c.currentTime,.1);
  }
  updateClock():void{if(this.ctx){const active=this.ctx.currentTime<this.eventDuckUntil;if(active!==this.wasEventDuck){this.wasEventDuck=active;this.refreshDuck();}}}
  setMenuDuck(on:boolean):void{if(on===this.menuDuck)return;this.menuDuck=on;this.refreshDuck();}
  /** G175: dialogue / story card — duck SFX so VO and text read. */
  setStoryDuck(on:boolean):void{if(on===this.storyDuck)return;this.storyDuck=on;this.refreshDuck();}
  setWildlifeBed(kind:'birds'|'night'|'cicadas'|null,level:number):void{
    const c=this.ctx;if(!c||!this.ambience)return;
    if(this.battery||this.muted||!kind||level<.008){this.wildlife?.stop();return;}
    if(this.wildlife?.kind===kind){if(Math.abs(level-this.wildlife.level)>.002){this.wildlife.level=level;this.wildlife.gain.gain.setTargetAtTime(level*.95,c.currentTime,.35);}return;}
    this.wildlife?.stop();const name:SoundName=kind==='birds'?'animal-bird':kind==='night'?'bed-night':'bed-cicadas';
    const buf=this.wildlifeBuffers.get(kind);if(!buf){void this.prepareBed(kind);return;}
    if(!this.voices.reserve(name,0,c.currentTime))return;
    const src=c.createBufferSource(),g=c.createGain();src.buffer=buf;src.loop=true;g.gain.value=0;src.connect(g).connect(this.ambience);g.gain.setTargetAtTime(level*.95,c.currentTime,.35);
    const stop=()=>{try{src.stop();}catch{}src.disconnect();g.disconnect();};
    this.wildlife={kind,gain:g,level,stop:()=>{this.voices.stopVoice(evict);}};
    const evict=()=>{this.wildlife=null;stop();};this.voices.add({name,priority:0,started:c.currentTime,ends:Infinity,stop:evict});src.start();
  }
  setSpace(env:Environment,battery:boolean):void{this.env=env;this.space?.update(env,battery);}
  listener(p:Point,m?:ArrayLike<number>):void{
    const l=this.ctx?.listener;if(!l)return;
    if(l.positionX){l.positionX.value=p.x;l.positionY.value=p.y;l.positionZ.value=p.z;if(m){l.forwardX.value=-m[8]!;l.forwardY.value=-m[9]!;l.forwardZ.value=-m[10]!;l.upX.value=m[4]!;l.upY.value=m[5]!;l.upZ.value=m[6]!;}}
    else {l.setPosition(p.x,p.y,p.z);if(m)l.setOrientation(-m[8]!,-m[9]!,-m[10]!,m[4]! ,m[5]!,m[6]!);}
  }
  play(name:SoundName,position?:Point,gain=1,channel:'effects'|'music'|'ambience'='effects',pitch=1,deterministic=false):boolean{
    const c=this.ctx;if(!c||c.state!=='running'||this.target()===0||document.hidden||((name==='animal-wolf'||name==='music-pad-tension')&&!this.hardcore)||(name==='low-hp-heartbeat'&&!this.adult))return false;
    const now=c.currentTime,priority=soundPriority(name);
    const single=this.battery&&name.startsWith('music-pad-');const k=single||deterministic?0:(this.variants.get(name)??0)%3;
    const buffer=this.getBuffer(name,k);if(!buffer)return false;if(!this.voices.reserve(name,priority,now))return false;
    if(!deterministic&&!single)this.variants.set(name,k+1);
    const src=c.createBufferSource();src.buffer=buffer;src.playbackRate.value=Math.max(.25,Math.min(4,pitch))*(deterministic?1:.94+Math.random()*.12);
    const g=c.createGain();g.gain.value=Math.max(0,Math.min(1,gain))*soundGain(name)*(deterministic?1:.9+Math.random()*.2);
    const bus=this[channel]!;src.connect(g);let panner:PannerNode|undefined,occlusion:BiquadFilterNode|undefined;
    if(position){panner=c.createPanner();panner.panningModel='equalpower';panner.distanceModel='inverse';panner.refDistance=1.5;panner.maxDistance=80;panner.rolloffFactor=1.6;if(panner.positionX){panner.positionX.value=position.x;panner.positionY.value=position.y;panner.positionZ.value=position.z;}else panner.setPosition(position.x,position.y,position.z);g.connect(panner);const l=c.listener,dx=position.x-(l.positionX?.value??position.x),dy=position.y-(l.positionY?.value??position.y),dz=position.z-(l.positionZ?.value??position.z);if(this.env==='inside'&&dx*dx+dy*dy+dz*dz>16){occlusion=c.createBiquadFilter();occlusion.type='lowpass';occlusion.frequency.value=780;panner.connect(occlusion).connect(bus);}else panner.connect(bus);}else g.connect(bus);
    const cleanup=()=>{src.disconnect();g.disconnect();panner?.disconnect();occlusion?.disconnect();};
    const stop=()=>{try{src.stop();}catch{/* ended */}cleanup();};src.onended=cleanup;
    this.voices.add({name,priority,started:now,ends:now+src.buffer.duration/src.playbackRate.value,stop});src.start();
    if(name==='tree-fall'||name==='level-up'||name==='thunder'){this.eventDuckUntil=Math.max(this.eventDuckUntil,now+Math.min(3,src.buffer.duration+.45));this.wasEventDuck=true;this.refreshDuck();}
    this.log.push(name);if(this.log.length>128)this.log.shift();return true;
  }
}
export const audioEngine=new AudioEngine();
