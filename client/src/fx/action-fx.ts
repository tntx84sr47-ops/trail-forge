import { craftParticle } from '../actors/craft-stage.ts'; // LEAD CRAFT-2
import * as THREE from 'three';
import type {Game,GameEvent} from '@shared/index.ts';
import {ITEMS} from '../data/items';
import type {Sfx,SfxMaterial} from '../audio/sfx';
import type {CameraRig} from '../camera/rig';
import {clientSurface} from '../audio/env';
import {GpuParticles} from './gpu-particles';
import {gatherKind,stepKind,stepBeat,type Kind} from './particle-plan';
import {mountFxLab} from './fx-lab';
import {WorldEmitters} from './world-emitters';
const MATERIAL:Record<string,SfxMaterial>={tree:'wood',stone:'stone',fiber:'grass',scrap:'metal',ore:'metal',iron:'metal',water:'grass'};
export interface FxPose{phase:number}
export class ActionFx{
 readonly stats={particles:0,floaters:0,flies:0,shakes:0,active:0,budget:160,drawCalls:0,dropped:0,sceneDrawCalls:0};
 readonly gpu:GpuParticles;private readonly layer:HTMLElement;private readonly tmp=new THREE.Vector3();private game?:Game;private prevPhase=NaN;private prevX=NaN;private prevZ=NaN;private stride=0;private wet=false;private drips=0;private dripClock=0;private readonly world=new WorldEmitters();private lab=false;private labRate=1;
 private readonly camRig:CameraRig;private readonly sfx:Sfx;
 constructor(scene:THREE.Scene,camRig:CameraRig,sfx:Sfx){this.camRig=camRig;this.sfx=sfx;this.gpu=new GpuParticles(scene);this.layer=document.createElement('div');this.layer.className='fx-layer';document.body.appendChild(this.layer);this.installSquish();this.lab=new URLSearchParams(location.search).get('fxlab')==='1';if(this.lab)mountFxLab(this);}
 private installSquish():void{let pressed:Element|null=null;const clear=()=>{pressed?.classList.remove('squish');pressed=null;};document.addEventListener('pointerdown',e=>{clear();pressed=(e.target as Element|null)?.closest?.('button, [role="button"], .btn')??null;pressed?.classList.add('squish');},{passive:true,capture:true});for(const n of ['pointerup','pointercancel','touchend'])document.addEventListener(n,clear,{passive:true,capture:true});window.addEventListener('blur',clear);}
 private toScreen(x:number,y:number,z:number):{x:number;y:number}{this.tmp.set(x,y,z).project(this.camRig.camera);if(this.tmp.z>1||Math.abs(this.tmp.x)>1.4||Math.abs(this.tmp.y)>1.4)return{x:innerWidth/2,y:innerHeight*.45};return{x:(this.tmp.x*.5+.5)*innerWidth,y:(-.5*this.tmp.y+.5)*innerHeight};}
 private floater(text:string,at:{x:number;y:number}):void{if(this.layer.querySelectorAll('.fx-float').length>5)this.layer.querySelector('.fx-float')?.remove();const el=document.createElement('div');el.className='fx-float';el.textContent=text;el.style.left=`${at.x}px`;el.style.top=`${at.y}px`;this.layer.appendChild(el);this.stats.floaters++;el.animate([{transform:'translate(-50%,0) scale(.8)',opacity:0},{transform:'translate(-50%,-18px)',opacity:1,offset:.2},{transform:'translate(-50%,-62px)',opacity:0}],{duration:950,easing:'ease-out'}).onfinish=()=>el.remove();}
 private fly(icon:string,from:{x:number;y:number}):void{const bag=document.querySelector('[data-act="bag"]') as HTMLElement|null;if(!bag)return;if(this.layer.querySelectorAll('.fx-fly').length>4)this.layer.querySelector('.fx-fly')?.remove();const r=bag.getBoundingClientRect(),dx=r.left+r.width/2-from.x,dy=r.top+r.height/2-from.y;const el=document.createElement('div');el.className='fx-fly';el.textContent=icon;el.style.left=`${from.x}px`;el.style.top=`${from.y}px`;this.layer.appendChild(el);this.stats.flies++;el.animate([{transform:'translate(-50%,-50%) scale(.8)',opacity:1},{transform:`translate(calc(-50% + ${dx*.35}px),calc(-50% + ${dy*.35-46}px))`,opacity:1,offset:.4},{transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.45)`,opacity:.85}],{duration:720,easing:'ease-out'}).onfinish=()=>{el.remove();this.sfx.pickup();};}
 burst(k:Kind,x:number,y:number,z:number,n:number,scale=1):void{this.gpu.emit(k,x,y,z,n,scale);this.stats.particles=this.gpu.stats.spawned;}
 handle(ev:GameEvent,game?:Game):void{if(game)this.game=game;const g=this.game,p=g?.state.player.position;
  if(ev.type==='gatherHit'){this.sfx.hit(MATERIAL[ev.kind]??'wood');const kind=gatherKind(ev.kind);this.burst(kind,ev.x,ev.y,ev.z,16);if(kind==='stone'||kind==='spark'){this.burst('stone',ev.x,ev.y,ev.z,9);this.burst('spark',ev.x,ev.y,ev.z,5);}if(ev.felled&&ev.kind==='tree'){this.sfx.treeFall();this.camRig.shake(.09,.7);this.stats.shakes++;this.burst('dust',ev.x,ev.y,ev.z,26,1.4);this.burst('leaf',ev.x,ev.y+1.2,ev.z,28);}const icon=ITEMS[ev.item as keyof typeof ITEMS]?.icon??'✦',at=this.toScreen(ev.x,ev.y+.6,ev.z);this.floater(`+${ev.qty} ${icon}`,at);this.fly(icon,at);}
  else if(ev.type==='land'&&p&&g){this.burst(stepKind(this.surface(g)),p.x,g.heightAt(p.x,p.z)+.07,p.z,ev.soft?5:16);}
  else if(ev.type==='splash'&&p&&g){this.burst('water',p.x,g.waterLevel+.05,p.z,24);this.burst('ring',p.x,g.waterLevel+.04,p.z,2);}
  else if(ev.type==='craftHit'){const cp=craftParticle(g?.state.craftQueue[0]?.recipeId);this.sfx.hit(cp.metal||ev.station==='furnace'?'metal':'wood');this.burst(cp.kind,ev.x,ev.y,ev.z,cp.n);if(cp.metal)this.burst('spark',ev.x,ev.y+.05,ev.z,4);} // LEAD CRAFT-2: material per craft style
  else if(ev.type==='craft'){this.sfx.craft();if(ev.x!==undefined&&ev.y!==undefined&&ev.z!==undefined){this.burst('star',ev.x,ev.y+.4,ev.z,18);const icon=ev.icon??ITEMS[ev.item as keyof typeof ITEMS]?.icon??'✨',at=this.toScreen(ev.x,ev.y+.9,ev.z);this.floater(`+${ev.qty??1} ${icon}`,at);if(ITEMS[ev.item as keyof typeof ITEMS])this.fly(icon,at);}}
  else if(ev.type==='build'){this.sfx.build();if(g){const b=g.state.builds.find(x=>x.uid===ev.id)||g.state.builds.find(x=>x.id===ev.id);if(b){this.burst('dust',b.x,b.y+.15,b.z,16);this.burst('star',b.x,b.y+.7,b.z,8);}}}
  else if(ev.type==='capture'&&p){this.burst('star',p.x,p.y+.6,p.z,30);this.burst('ring',p.x,p.y+.1,p.z,2);}
  else if(ev.type==='toast'&&p&&(ev.key==='toast.level_up'||ev.key==='toast.dialog_quest_done'||ev.key==='toast.skill_up')){this.burst('star',p.x,p.y+.8,p.z,32,1.3);this.burst('spark',p.x,p.y+.6,p.z,14);}
  else if(ev.type==='fx'&&ev.name==='throw'){this.burst('rope',ev.x,ev.y,ev.z,12);}
  else if(ev.type==='fx'&&ev.name==='hit'){this.burst('star',ev.x,ev.y,ev.z,6,.65);}
  // Existing G1 weather strike owns lightning; never add a second flash or camera shake.

  else if(ev.type==='fx'&&ev.name==='collapse'){this.camRig.shake(.06,.5);this.stats.shakes++;this.burst('stone',ev.x,ev.y,ev.z,18);this.burst('dust',ev.x,ev.y,ev.z,18);}
 }
 private surface(g:Game):string{const s=g.state,p=s.player.position,h=g.heightAt(p.x,p.z);return clientSurface({x:p.x,z:p.z,inWater:s.player.inWater,height:h,waterLevel:g.waterLevel,slope:Math.max(Math.abs(g.heightAt(p.x+1,p.z)-h),Math.abs(g.heightAt(p.x,p.z+1)-h)),weather:s.weather,builds:s.builds});}
 update(dt:number,game?:Game,pose?:FxPose,drawCalls=0):void{if(game)this.game=game;const g=this.game;dt*=this.lab?this.labRate:1;if(g){const s=g.state,p=s.player.position;this.gpu.configure(s.quality,s.batterySaver,s.familyMode||s.parental.profile!=='adult',drawCalls);this.stats.sceneDrawCalls=drawCalls;if(!this.lab)this.world.update(dt,g,this.gpu,drawCalls);const moved=Math.hypot(p.x-this.prevX,p.z-this.prevZ);this.prevX=p.x;this.prevZ=p.z;const moving=Number.isFinite(moved)&&moved<3&&moved>dt*.3;let beat=false;if(pose&&Number.isFinite(pose.phase)){beat=stepBeat(this.prevPhase,pose.phase);this.prevPhase=pose.phase;}else if(moving){this.stride+=moved;if(this.stride>=.65){beat=true;this.stride%=.65;}}if(moving&&beat&&(s.player.grounded||s.player.inWater)){const k=stepKind(this.surface(g));this.burst(k,p.x,g.heightAt(p.x,p.z)+.08,p.z,k==='water'?6:4,.65);}if(this.wet&&!s.player.inWater)this.drips=1.5;this.wet=s.player.inWater;if(this.drips>0){this.drips-=dt;this.dripClock+=dt;if(this.dripClock>.12){this.dripClock=0;this.burst('water',p.x,p.y-.5,p.z,2,.6);}}}this.gpu.update(dt,innerHeight);this.stats.active=this.gpu.stats.active;this.stats.budget=this.gpu.stats.budget;this.stats.drawCalls=this.gpu.stats.drawCalls;this.stats.dropped=this.gpu.stats.dropped;this.stats.particles=this.gpu.stats.spawned;}
 preview(k:Kind):void{const g=this.game,p=g?.state.player.position;if(p)this.burst(k,p.x,p.y,p.z,24);else{const p0=this.camRig.camera.position;this.tmp.set(0,0,-4).applyQuaternion(this.camRig.camera.quaternion).add(p0);this.burst(k,this.tmp.x,this.tmp.y,this.tmp.z,24);}}
 setPreviewRate(r:number):void{this.labRate=r===.25?.25:1;}
}
