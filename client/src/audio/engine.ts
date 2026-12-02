import {impulseResponse} from './material';
import {PEAK_LIMIT,SOUND_NAMES,synthesize,soundGain,soundPriority,type SoundName} from './bank';
import {VoicePool} from './voices';
import type {Environment} from './env';
import {readMix,clampVolume,type AudioMix} from './mix';
export interface Point {x:number;y:number;z:number}
export class AudioEngine {
  ctx:AudioContext|null=null;
  effects:GainNode|null=null;music:GainNode|null=null;ambience:GainNode|null=null;
  private masterNode:GainNode|null=null;
  private room:ConvolverNode|null=null;private echo:DelayNode|null=null;
  private roomGain:GainNode|null=null;private echoGain:GainNode|null=null;
  private roomConnected=false;private echoConnected=false;
  private master=.25;private muted=false;private quiet=true;private hardcore=false;
  private installed=false;private warming=false;private battery=false;private bedCount=0;
  private readonly buffers=new Map<SoundName,Array<AudioBuffer|undefined>>();
  private readonly variants=new Map<SoundName,number>();
  readonly voices=new VoicePool();readonly log:string[]=[];
  private mix:AudioMix=readMix();private musicEnvelope=0;private duck=false;
  unlockOnGesture():void {
    if(this.installed)return;this.installed=true;
    const unlock=()=>{if(!this.ctx||this.ctx.state==='suspended')void this.ensure();};
    window.addEventListener('pointerdown',unlock,{passive:true});window.addEventListener('touchstart',unlock,{passive:true});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){this.voices.stopAll();void this.ctx?.suspend().catch(()=>{});}
      else void this.ctx?.resume().catch(()=>{});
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
      this.room=c.createConvolver();this.room.normalize=false;
      const pcm=impulseResponse('inside',c.sampleRate),impulse=c.createBuffer(1,pcm.length,c.sampleRate);impulse.getChannelData(0).set(pcm);
      this.room.buffer=impulse;this.roomGain=c.createGain();this.roomGain.gain.value=0;this.room.connect(this.roomGain).connect(input);
      this.echo=c.createDelay(.2);this.echo.delayTime.value=.075;this.echoGain=c.createGain();this.echoGain.gain.value=0;this.echo.connect(this.echoGain).connect(input);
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
  private warm():void {
    if(this.warming)return;this.warming=true;let i=0;
    const schedule=()=>{if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(next,{timeout:500});else window.setTimeout(next,40);};
    const next=()=>{if(!this.ctx)return;if(document.hidden||this.battery){window.setTimeout(schedule,500);return;}if(i<SOUND_NAMES.length*3){this.getBuffer(SOUND_NAMES[Math.floor(i/3)]!,i%3);i++;schedule();}};
    schedule();
  }
  private getBuffer(n:SoundName,v:number):AudioBuffer{
    let b=this.buffers.get(n);if(!b){b=[];this.buffers.set(n,b);}const cached=b[v];if(cached)return cached;
    const pcm=synthesize(n,v),buf=this.ctx!.createBuffer(1,pcm.length,24000);buf.getChannelData(0).set(pcm);b[v]=buf;return buf;
  }
  private target():number{return this.muted?0:Math.min(this.master,this.quiet?.25:1);}
  configure(master:number,muted:boolean,quiet:boolean,battery:boolean,hardcore:boolean):void{
    const before=this.target();this.master=clampVolume(master,this.master);this.muted=muted;this.quiet=quiet;this.hardcore=hardcore;
    this.battery=battery;this.voices.setLimit((battery?4:8)-this.bedCount);if(!hardcore){this.voices.stopName('animal-wolf');this.voices.stopName('music-pad-tension');}const next=this.target();
    if(this.masterNode&&this.ctx&&next!==before){const t=this.ctx.currentTime;this.masterNode.gain.cancelScheduledValues(t);if(quiet&&next<before)this.masterNode.gain.setValueAtTime(next,t);else this.masterNode.gain.setTargetAtTime(next,t,.04);}
    if(muted)this.voices.stopAll();
  }
  reserveBeds(n:number):void{this.bedCount=Math.max(0,Math.min(3,n|0));this.voices.setLimit((this.battery?4:8)-this.bedCount);}
  get continuousVoices():number{return this.bedCount;}
  setMaster(v:number):void{this.configure(v,this.muted,this.quiet,this.battery,this.hardcore);}
  setMuted(v:boolean):void{this.configure(this.master,v,this.quiet,this.battery,this.hardcore);}
  setMix(effects:number,music:number,ambience:number):void{
    this.mix.effects=clampVolume(effects,this.mix.effects);this.mix.music=clampVolume(music,this.mix.music);this.mix.ambience=clampVolume(ambience,this.mix.ambience);
    if(!this.ctx)return;const t=this.ctx.currentTime;
    this.effects?.gain.setTargetAtTime(this.mix.effects,t,.08);this.music?.gain.setTargetAtTime(this.mix.music*this.musicEnvelope*(this.duck?0.501187:1),t,.08);this.ambience?.gain.setTargetAtTime(this.mix.ambience,t,.08);
  }
  getMix():AudioMix{return {...this.mix};}
  setMusicEnvelope(v:number,duck:boolean):void{
    const next=Math.max(0,Math.min(1,v));if(this.musicEnvelope===next&&this.duck===duck)return;
    this.musicEnvelope=next;this.duck=duck;const c=this.ctx;
    if(c)this.music?.gain.setTargetAtTime(this.mix.music*next*(duck?.501187:1),c.currentTime,.10);
  }
  setSpace(env:Environment,battery:boolean):void{
    const c=this.ctx;if(!c||!this.effects||!this.room||!this.echo||!this.roomGain||!this.echoGain)return;
    const room=env==='inside'&&!battery,echo=env==='forest'&&!battery;
    if(room!==this.roomConnected){if(room)this.effects.connect(this.room);else this.effects.disconnect(this.room);this.roomConnected=room;}
    if(echo!==this.echoConnected){if(echo)this.effects.connect(this.echo);else this.effects.disconnect(this.echo);this.echoConnected=echo;}
    this.roomGain.gain.setTargetAtTime(room?.18:0,c.currentTime,.1);this.echoGain.gain.setTargetAtTime(echo?.1:0,c.currentTime,.1);
  }
  listener(p:Point,m?:ArrayLike<number>):void{
    const l=this.ctx?.listener;if(!l)return;
    if(l.positionX){l.positionX.value=p.x;l.positionY.value=p.y;l.positionZ.value=p.z;if(m){l.forwardX.value=-m[8]!;l.forwardY.value=-m[9]!;l.forwardZ.value=-m[10]!;l.upX.value=m[4]!;l.upY.value=m[5]!;l.upZ.value=m[6]!;}}
    else {l.setPosition(p.x,p.y,p.z);if(m)l.setOrientation(-m[8]!,-m[9]!,-m[10]!,m[4]! ,m[5]!,m[6]!);}
  }
  play(name:SoundName,position?:Point,gain=1,channel:'effects'|'music'|'ambience'='effects',pitch=1,deterministic=false):boolean{
    const c=this.ctx;if(!c||c.state!=='running'||this.target()===0||document.hidden||((name==='animal-wolf'||name==='music-pad-tension')&&!this.hardcore))return false;
    const now=c.currentTime,priority=soundPriority(name);if(!this.voices.reserve(name,priority,now))return false;
    const k=(this.variants.get(name)??0)%3;this.variants.set(name,k+1);
    const src=c.createBufferSource();src.buffer=this.getBuffer(name,k);src.playbackRate.value=Math.max(.25,Math.min(4,pitch))*(deterministic?1:.94+Math.random()*.12);
    const g=c.createGain();g.gain.value=Math.max(0,Math.min(1,gain))*soundGain(name)*(deterministic?1:.9+Math.random()*.2);
    const bus=this[channel]!;src.connect(g);let panner:PannerNode|undefined;
    if(position){panner=c.createPanner();panner.panningModel='equalpower';panner.distanceModel='inverse';panner.refDistance=2;panner.maxDistance=60;panner.rolloffFactor=.8;if(panner.positionX){panner.positionX.value=position.x;panner.positionY.value=position.y;panner.positionZ.value=position.z;}else panner.setPosition(position.x,position.y,position.z);g.connect(panner).connect(bus);}else g.connect(bus);
    const cleanup=()=>{src.disconnect();g.disconnect();panner?.disconnect();};
    const stop=()=>{try{src.stop();}catch{/* ended */}cleanup();};src.onended=cleanup;
    this.voices.add({name,priority,started:now,ends:now+src.buffer.duration/src.playbackRate.value,stop});src.start();
    this.log.push(name);if(this.log.length>128)this.log.shift();return true;
  }
}
export const audioEngine=new AudioEngine();
