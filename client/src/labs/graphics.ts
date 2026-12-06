import * as THREE from 'three';
import {createGame} from '@shared/index.ts';
import {createTerrain,createWater,createGrass,createTrees,createReeds,createUndergrowth,createCampProps} from '../render/terrain';
import {createSky} from '../render/sky';
import {createGlbForest} from '../render/glb-forest';
import {pickSpots,placeOnSpot} from '../render/bench';
import {updateWind,setGrassFade} from '../render/wind';
import {GraphicsArt} from '../render/gfx/runtime';
import {setGrassArt} from '../render/gfx/grass-shape';
import {art,nextGraphics} from '../render/gfx/model';
import {createHeroAdult} from '../actors/hero-adult';
import {defaultHeroLook} from '@shared/hero-look.ts';
import {initAssetLoader,afterFirstFrame} from '../assets/loader';
import {dismissBoot} from '../ui/art';
import {fx} from '../render/fx';
import {installHeightFog} from '../render/atmosphere';
import {GFX_TOUR_MS,gfxTourOffset,gfxTourSpot,gfxTourCell} from './gfx-tour-model.mjs';
import {gfxTourSummary,gfxTourCompare, type GfxFrameSample, type GfxTourSummary} from './gfx-tour-audit.mjs';
import {graphicsDeviceProfile} from './device-profile.mjs';
export async function mountGraphicsLab(){
 const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!,ui=document.querySelector<HTMLElement>('#ui-root');if(ui)ui.hidden=true;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 initAssetLoader(renderer);installHeightFog();const game=createGame({seed:42,worldV:2}),scene=new THREE.Scene(),sky=createSky(scene),cam=new THREE.PerspectiveCamera(60,1,.1,1400);
 const terrain=createTerrain(game,'medium'),water=createWater(game,sky),hero=createHeroAdult(defaultHeroLook());
 // Use the same authored GLB vegetation path as the game. Both A/B modes share the loaded scene.
 let forest=await createGlbForest(game,120);
 let forestInstances=0;forest.traverse(o=>{if(o instanceof THREE.InstancedMesh&&o.name!=='tree-colliders')forestInstances+=o.count;});
 const forestReady=forestInstances>0;
 if(!forestReady){console.warn('gfx lab: GLB forest unavailable');forest=createTrees(game,120);}
 const grass=createGrass(game,28000);
 scene.add(terrain,water,grass,forest,createReeds(game,400),createUndergrowth(game,'medium'),createCampProps(game),hero.root);
 let after=true,idx=0,night=false,weather:'clear'|'rain'='clear',ctx={scene,sky,renderer,game,software:false,enabled:true},gfx=new GraphicsArt(ctx);
 const device=graphicsDeviceProfile(navigator.userAgent,navigator.platform,navigator.maxTouchPoints,innerWidth,innerHeight,devicePixelRatio);
 const spots=pickSpots(game),panel=document.createElement('div');panel.style.cssText='position:fixed;z-index:99999;top:6px;left:6px;background:#1e2528ed;color:#fff;padding:8px;display:flex;gap:6px;flex-wrap:wrap;font:12px system-ui';
 document.body.append(panel);const button=(t:string,f:()=>void)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;panel.append(b);return b;};
 let ms:number[]=[],last=0,labelAt=0,revision=0,tour=false,tourStart=0,tourElapsed=0,tourRecorded=false;
 let tourSamples:GfxFrameSample[]=[],tourRecords:{before:GfxTourSummary|null;after:GfxTourSummary|null}={before:null,after:null};
 const tourKey=()=>[spots[idx]?.name,night?'night':'day',weather,innerWidth,innerHeight].join('|');
 function reset(){ms=[];last=0;revision++;tourRecorded=false;tourSamples=[];}
 const toggle=button('After',()=>{after=!after;toggle.textContent=after?'After':'Before';ctx.enabled=after;nextGraphics.value=after?1:0;if(after){gfx.dispose();gfx=new GraphicsArt(ctx);}tourStart=0;tourElapsed=0;reset();});
 button('Next view',()=>{idx=(idx+1)%spots.length;tourStart=0;tourElapsed=0;tourRecords={before:null,after:null};reset();});
 const tourButton=button('Tour: off',()=>{tour=!tour;tourStart=0;tourElapsed=0;tourButton.textContent=tour?'Tour: on':'Tour: off';reset();});button('Day/night',()=>{night=!night;tourStart=0;tourElapsed=0;tourRecords={before:null,after:null};reset();});button('Rain/clear',()=>{weather=weather==='rain'?'clear':'rain';tourStart=0;tourElapsed=0;tourRecords={before:null,after:null};reset();});const status=document.createElement('span');panel.append(status);const tag=document.createElement('span');tag.textContent=device.os+' · '+device.browser;panel.append(tag);
 function resize(){tourRecords={before:null,after:null};tourStart=0;tourElapsed=0;reset();renderer.setPixelRatio(Math.min(devicePixelRatio,art.tiers.medium.dpr));renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/Math.max(1,innerHeight);cam.updateProjectionMatrix();}
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;setGrassFade(52,77);resize();addEventListener('resize',resize);
 function frame(now:number){if(last&&now>last){ms.push(now-last);if(ms.length>180)ms.shift();}last=now;const anchor=spots[idx]!;
 if(tour&&tourStart===0)tourStart=now||.001;
 tourElapsed=tour?Math.min(GFX_TOUR_MS,Math.max(0,now-tourStart)):0;
 const s=tour?gfxTourSpot(anchor,gfxTourOffset(tourElapsed)):anchor;
 placeOnSpot(game,s,cam);hero.root.position.set(s.px,game.heightAt(s.px,s.pz),s.pz);hero.root.rotation.y=s.heading;hero.setAnim('idle');hero.update(1/60,cam);
 game.state.timeOfDay=night?.03:.43;game.state.weather=weather;sky.update(game.state.timeOfDay,hero.root.position,'medium',weather);renderer.toneMappingExposure=1.16;
 if(scene.fog instanceof THREE.FogExp2)scene.fog.density=weather==='rain'?.0018:.00078;
 fx.time.value=now/1000;fx.day.value=Math.max(0,Math.sin((game.state.timeOfDay-.25)*Math.PI*2));
 // Both modes use same objects, camera and pixel ratio. Restore baseline shadow/frustum/fog on Before.
 if(after)gfx.frame(terrain,water,hero.root.position,'medium',false,grass);else {setGrassArt(grass,false);const c=sky.sun.shadow.camera; c.left=c.bottom=-28;c.right=c.top=28;c.updateProjectionMatrix();sky.sun.shadow.bias=-.0003;sky.sun.shadow.normalBias=.035;if(sky.sun.shadow.mapSize.x!==2048){sky.sun.shadow.map?.dispose();sky.sun.shadow.map=null;sky.sun.shadow.mapSize.set(2048,2048);}const cover=scene.getObjectByName('gfx-near-ground');if(cover)cover.visible=false;}
 updateWind(now/1000,.3,weather,true);renderer.render(scene,cam);
 if(tour&&!tourRecorded){
  const dt=ms[ms.length-1];
  if(dt&&dt>0&&dt<=250)tourSamples.push({progress:tourElapsed/GFX_TOUR_MS,ms:dt,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
  if(tourElapsed>=GFX_TOUR_MS){tourRecords[after?'after':'before']=gfxTourSummary(tourKey(),tourSamples);tourRecorded=true;}
 }
 if(now-labelAt>500){labelAt=now;const mean=ms.reduce((a,b)=>a+b,0)/Math.max(1,ms.length),p95=[...ms].sort((a,b)=>a-b)[Math.max(0,Math.floor(ms.length*.95)-1)]??0;const cover=scene.getObjectByName('gfx-near-ground') as THREE.InstancedMesh|undefined;
 status.textContent=s.name+(tour?' tour '+Math.round(tourElapsed/GFX_TOUR_MS*100)+'%':'')+' '+(mean?Math.round(1000/mean):0)+' fps / p95 '+p95.toFixed(1)+' ms / '+renderer.info.render.calls+' calls';(window as unknown as {__tfGfxLab:unknown}).__tfGfxLab={device,after,spot:s.name,night,weather,revision,forestReady,forestInstances,tour,tourElapsed,tourProgress:tourElapsed/GFX_TOUR_MS,tourCell:gfxTourCell(s.px,s.pz),tourPosition:[s.px,s.pz],coverInstances:cover?.visible?cover.count:0,tourRecords,tourComparison:gfxTourCompare(tourRecords.before,tourRecords.after),p95,frames:ms.length,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};}
 requestAnimationFrame(frame);}
 dismissBoot();afterFirstFrame();requestAnimationFrame(frame);
}
