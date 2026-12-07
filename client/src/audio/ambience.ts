import {ambiencePlan,spotPlan,SPOT_RANGE,type BedName,type SpotName,type Surface} from '@shared/audio-plan.ts';
import {audioEngine} from './engine';
import type {SoundName} from './bank';
import type {Game} from '@shared/types.ts';
import {environmentAt,clientSurface,environmentMix,type Environment,type SurfaceProbe} from './env';
import {StrideClock,gaitFor,gaitGain,stepSound,type PoseSample} from './steps';
import {MusicDirector,musicMood,type MusicContext} from './music';
import {shouldDialogueDuck} from './dialogue-duck';
const BED_NAMES:BedName[]=['wind','rain','water','birds','night','frogs','cicadas'];
const SPARSE:readonly [BedName,SoundName,number][]=[['frogs','animal-frog',2]];
/** G164: place spots → one-shot names + min gap (s) when gain > 0.05 */
const SPOTS:readonly [SpotName,SoundName,number][]=[
  ['fire','spot-fire',0.85],
  ['village','spot-village',1.8],
  ['shore','spot-shore',1.1],
];
type World={mapId:'moontrail'|'florida';weather:'clear'|'rain'|'storm'|'fog';timeOfDay:number;season:'wet'|'dry';nearWater:boolean;/** G189 liveops */stormBias?:number;lanternWeek?:boolean;front?:{rain:number;wind:number;cloud:number}};
export class Ambience {
  private enabled=true;private unlocked=false;private musicWanted=false;private musicTrack=-1;
  private readonly beds=new Map<BedName,GainNode>();private targets:Record<BedName,number>={wind:0,rain:0,water:0,birds:0,night:0,frogs:0,cicadas:0};
  private readonly nextSparse=[0,0,0,0];private nextPlan=0;private lastFoot=-Infinity;
  private readonly musicDirector=new MusicDirector();private worldMusic=false;private musicSeed=42;private liveMusic=false;private musicDuck=false;
  private readonly musicContext:MusicContext={timeOfDay:.5,weather:'clear',nearFire:false,nearWater:false,focus:false,lowHp:false,hardcore:false};
  private readonly stride=new StrideClock();private phaseDriven=false;private nextEnv=0;private env:Environment='field';private roofRainAt=0;private windHeight=1;private thunderAt=Infinity;private lowHpAt=0;private thunderGain=0;
  private readonly filters=new Map<BedName,BiquadFilterNode>();
  private readonly surfaceProbe:SurfaceProbe={x:0,z:0,inWater:false,height:0,waterLevel:0,slope:0,weather:'clear',builds:[]};
  private spotGains:Record<SpotName,number>={fire:0,village:0,shore:0};
  private readonly nextSpot=[0,0,0];
  /** G189: soft liveops biases from seasonal calendar */
  private stormBias=0;private lanternWeek=false;
  get log():string[]{return audioEngine.log;}
  async ensure():Promise<void>{await audioEngine.ensure();const c=audioEngine.ctx;if(!c||this.unlocked)return;this.unlocked=true;audioEngine.reserveBeds(3);
    for(const [name,freq,type] of [['wind',420,'lowpass'],['rain',7000,'lowpass'],['water',650,'bandpass']] as const){
      const buf=await audioEngine.prepareBed(name);if(!buf)continue;
      const src=c.createBufferSource();src.buffer=buf;src.loop=true;const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq;const g=c.createGain();g.gain.value=0;src.connect(f).connect(g).connect(audioEngine.ambience!);src.start();this.beds.set(name,g);this.filters.set(name,f);
    }
    audioEngine.reserveBeds(this.beds.size);
  }
  setMaster(v:number):void{audioEngine.setMaster(v);}
  setEnabled(on:boolean):void{if(on===this.enabled)return;this.enabled=on;audioEngine.setMuted(!on);const c=audioEngine.ctx;if(c)for(const [k,g]of this.beds)g.gain.setTargetAtTime(on?this.targets[k]*.92:0,c.currentTime,.08);}
  /** T-5: while the G6 stem music plays, the procedural director stays silent (never both). */
  setWorldMusic(on:boolean):void{this.worldMusic=on;if(on)this.musicDirector.stop(audioEngine);else if(this.musicWanted)this.musicDirector.start();}
  async startMusic(track=0):Promise<void>{this.musicWanted=true;this.musicTrack=((track%3)+3)%3;this.musicDirector.start();}
  previewMusic(hardcore:boolean):void{this.liveMusic=false;this.musicContext.hardcore=hardcore;this.musicDirector.preview(audioEngine);this.musicWanted=true;}
  sync(args:World):void{
    const c=audioEngine.ctx;if(!this.enabled||!this.unlocked||!c||c.state!=='running')return;const now=c.currentTime;
    this.stormBias=Math.max(0,Math.min(1,args.stormBias??0));
    this.lanternWeek=!!args.lanternWeek;
    audioEngine.updateClock();
    if(now>=this.thunderAt){this.thunderAt=Infinity;audioEngine.play('thunder',undefined,this.thunderGain);}
    if(now>=this.nextPlan){this.nextPlan=now+.25;const plan=ambiencePlan(args.mapId,args.weather,args.timeOfDay,args.season,args.nearWater);
      for(const k of BED_NAMES){const dawn=args.timeOfDay>.19&&args.timeOfDay<.36,dusk=args.timeOfDay>.70&&args.timeOfDay<.86;let v=k==='wind'?Math.min(.95,plan.beds[k]*this.windHeight):k==='birds'&&dawn?Math.min(.78,plan.beds[k]*1.35):k==='cicadas'&&dusk&&args.mapId==='florida'&&args.weather==='clear'?Math.max(.28,plan.beds[k]):plan.beds[k];
        if(args.front){const f=args.front;if(k==='rain')v=.82*f.rain;else if(k==='wind')v=Math.min(.95,(.42+.30*f.wind)*this.windHeight);else if(k==='birds'||k==='night'||k==='frogs'||k==='cicadas'){const clear=ambiencePlan(args.mapId,'clear',args.timeOfDay,args.season,args.nearWater).beds[k];v=clear*(1-.85*f.rain)*(1-.25*f.cloud);}}
        // G189: storm_watch calendar soft-lifts rain/wind beds
        if(this.stormBias>0&&(k==='rain'||k==='wind'))v=Math.min(.95,v+this.stormBias*(k==='rain'?.35:.18));
        if(Math.abs(v-this.targets[k])>.002){this.targets[k]=v;this.beds.get(k)?.gain.setTargetAtTime(v*.92,now,1.2);}}
      if(plan.track!==this.musicTrack)this.musicTrack=plan.track;
      const wildlife=this.targets.cicadas>.01&&args.timeOfDay>.70?'cicadas':this.targets.birds>.01?'birds':this.targets.night>.01?'night':this.targets.cicadas>.01?'cicadas':null;audioEngine.setWildlifeBed(wildlife,wildlife?this.targets[wildlife]:0);
    }
    for(let i=0;i<SPARSE.length;i++){const [bed,name,gap]=SPARSE[i]!;if(now>=this.nextSparse[i]!){this.nextSparse[i]=now+gap*(.8+Math.random()*.6);if(this.targets[bed]>.01)audioEngine.play(name,undefined,this.targets[bed],'ambience');}}
    if(!this.liveMusic){this.musicContext.timeOfDay=args.timeOfDay;this.musicContext.weather=args.weather;this.musicContext.nearWater=args.nearWater;}
    if(this.musicWanted&&!this.worldMusic)this.musicDirector.tick(now,this.musicSeed,musicMood(this.musicContext),this.musicDuck,audioEngine);
  }
  setEnvironment(env:Environment,battery=false):void{
    this.env=env;const m=environmentMix(env,battery),c=audioEngine.ctx;if(!c)return;const now=c.currentTime;
    this.filters.get('wind')?.frequency.setTargetAtTime(m.windCutoff,now,.16);this.filters.get('rain')?.frequency.setTargetAtTime(m.rainCutoff,now,.16);audioEngine.setSpace(env,battery);
  }
  /** Call once after the actual character pose and camera updates. */
  updateFrame(game:Game,pose:PoseSample|undefined,dt:number,rainLevel?:number):void{
    const st=game.state,p=st.player,now=audioEngine.ctx?.currentTime??0;
    this.liveMusic=true;this.musicSeed=st.seed;this.musicDuck=st.panel!==null||st.dialog!==null;audioEngine.setMenuDuck(st.panel!==null);
    // G175: duck SFX under story cards / NPC dialog / quest scenes
    audioEngine.setStoryDuck(shouldDialogueDuck({dialog:st.dialog,panel:st.panel,sceneCount:st.quests?.scenes?.length??0}));
    const mc=this.musicContext;mc.timeOfDay=st.timeOfDay;mc.weather=st.weather;mc.hardcore=st.parental.profile==='adult'&&st.parental.hardcoreUnlocked&&!st.familyMode;
    mc.lowHp=st.vitals.hp<st.vitals.maxHp*.3;if(st.parental.profile==='adult'&&mc.lowHp&&!st.batterySaver&&now>0&&now>=this.lowHpAt){this.lowHpAt=now+2.1;audioEngine.play('low-hp-heartbeat',undefined,.45);}mc.focus=p.anim==='craft'||p.anim==='build'||p.anim==='hammer'||st.craftQueue.length>0;
    const speed=Math.hypot(p.velocity.x,p.velocity.z);
    const gait=gaitFor(pose?.anim??p.anim,p.mounted,!!p.swimming,p.crouching,speed);
    this.phaseDriven=!!pose||p.mounted;
    if(now>=this.nextEnv){this.nextEnv=now+.4;
      this.windHeight=1+Math.min(.65,Math.max(0,(p.position.y-game.waterLevel)/55));
      mc.nearWater=game.heightAt(p.position.x,p.position.z)<game.waterLevel+4;
      mc.nearFire=(st.camp.x-p.position.x)**2+(st.camp.z-p.position.z)**2<8**2;
      if(!mc.nearFire)for(const b of st.builds)if(b.id==='campfire'&&(b.x-p.position.x)**2+(b.z-p.position.z)**2<8**2){mc.nearFire=true;break;}
      this.setEnvironment(environmentAt(p.position,st.builds,st.resources,mc.nearWater),st.batterySaver);
      // G164 diegetic spots
      const fires=st.builds.filter((b)=>b.id==='campfire').map((b)=>({x:b.x,z:b.z}));
      const villages=st.villages.map((v)=>({x:v.center.x,z:v.center.z}));
      const shoreBand=mc.nearWater?Math.max(0,game.waterLevel+2-game.heightAt(p.position.x,p.position.z)):SPOT_RANGE.shore;
      this.spotGains=spotPlan({
        x:p.position.x,z:p.position.z,
        campX:st.camp.x,campZ:st.camp.z,
        fires,villages,nearWater:mc.nearWater,shoreDist:shoreBand,
      });
      // G189: lantern week — campfires read louder on the ambience bus
      if(this.lanternWeek)this.spotGains.fire=Math.min(1,this.spotGains.fire+.22);
      // Shore also lifts the water bed slightly so the lake reads by ear
      if(this.spotGains.shore>.05){
        const boost=Math.min(.95,this.targets.water+.22*this.spotGains.shore);
        this.targets.water=boost;
        this.beds.get('water')?.gain.setTargetAtTime(boost*.92,now,.35);
      }
    }
    for(let i=0;i<SPOTS.length;i++){
      const [spot,name,gap]=SPOTS[i]!;
      const g=this.spotGains[spot];
      if(g<.05||now<this.nextSpot[i]!)continue;
      this.nextSpot[i]=now+gap*(.85+Math.random()*.35);
      audioEngine.play(name,undefined,Math.min(.9,.25+.55*g),'ambience');
    }
    if(this.env==='inside'&&(rainLevel!==undefined?rainLevel>.08:st.weather==='rain'||st.weather==='storm')&&now>=this.roofRainAt&&now>0){this.roofRainAt=now+1.2;audioEngine.play('roof-rain',undefined,rainLevel===undefined?.45:.45*rainLevel,'ambience');}
    if(!this.phaseDriven||(!p.grounded&&gait!=='swim'&&gait!=='horse')){this.stride.reset();return;}
    if(!this.stride.tick(pose,gait,dt,speed))return;
    const q=this.surfaceProbe;q.x=p.position.x;q.z=p.position.z;q.inWater=p.inWater;q.height=game.heightAt(q.x,q.z);q.waterLevel=game.waterLevel;q.weather=st.weather;q.builds=st.builds;
    q.slope=Math.max(Math.abs(game.heightAt(q.x+1,q.z)-q.height),Math.abs(game.heightAt(q.x,q.z+1)-q.height));
    audioEngine.play(stepSound(clientSurface(q),gait),undefined,gaitGain(gait,st.equipment.feet));
  }
  footstep(surface:Surface='grass'):void{if(this.phaseDriven)return;const now=audioEngine.ctx?.currentTime??0;if(!this.enabled||now-this.lastFoot<.18)return;this.lastFoot=now;audioEngine.play(`step-${surface}`);}
  click():void{if(this.enabled)audioEngine.play('ui-click');}
  thunder(distance:number):void{if(this.enabled&&audioEngine.ctx){const at=audioEngine.ctx.currentTime+Math.min(4,Math.max(0,distance)/80);if(at<this.thunderAt){this.thunderAt=at;this.thunderGain=Math.max(.08,1-distance/220);}}}
  probe():{beds:Partial<Record<BedName,number>>;spots:Partial<Record<SpotName,number>>;track:number;seen:string[];running:boolean;voices:number;music:ReturnType<MusicDirector['probe']>}{
    const beds:Partial<Record<BedName,number>>={};for(const k of BED_NAMES)if(this.targets[k]>.001)beds[k]=+this.targets[k].toFixed(3);
    const spots:Partial<Record<SpotName,number>>={};for(const k of ['fire','village','shore'] as SpotName[])if(this.spotGains[k]>.001)spots[k]=+this.spotGains[k].toFixed(3);
    const c=audioEngine.ctx;if(c)audioEngine.voices.prune(c.currentTime);
    return {beds,spots,track:this.musicTrack,seen:[...new Set(audioEngine.log)],running:!!c&&c.state==='running'&&this.enabled,voices:audioEngine.voices.active.length+audioEngine.continuousVoices,music:this.musicDirector.probe(c?.currentTime??0)};
  }
}
