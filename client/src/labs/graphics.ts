import * as THREE from 'three';
import {createGame} from '@shared/index.ts';
import {createTerrain,createWater,createGrass,createTrees,createReeds,createUndergrowth,createCampProps} from '../render/terrain';
import {createSky} from '../render/sky';
import {createGlbForest,updateForestLod} from '../render/glb-forest';
import {triangleInventory} from '../render/gfx/triangle-inventory';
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
export async function mountGraphicsLab(){
 const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!,ui=document.querySelector<HTMLElement>('#ui-root');if(ui)ui.hidden=true;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 initAssetLoader(renderer);installHeightFog();const game=createGame({seed:42,worldV:2}),scene=new THREE.Scene(),sky=createSky(scene),cam=new THREE.PerspectiveCamera(60,1,.1,1400);
 const terrain=createTerrain(game,'medium'),water=createWater(game,sky),hero=createHeroAdult(defaultHeroLook());
 // Use the same authored GLB vegetation path as the game. Both A/B modes share the loaded scene.
 let forest=await createGlbForest(game,120,renderer);
 let forestInstances=0;forest.traverse(o=>{if(o instanceof THREE.InstancedMesh&&o.name!=='tree-colliders')forestInstances+=o.count;});
 const forestReady=forestInstances>0;
 if(!forestReady){console.warn('gfx lab: GLB forest unavailable');forest=createTrees(game,120);}
 const grass=createGrass(game,28000),reeds=createReeds(game,400),undergrowth=createUndergrowth(game,'medium'),campProps=createCampProps(game);
 scene.add(terrain,water,grass,forest,reeds,undergrowth,campProps,hero.root);
 const lodReady=!!forest.userData.lod;let lodEnabled=lodReady;
 let after=true,idx=0,night=false,weather:'clear'|'rain'='clear',ctx={scene,sky,renderer,game,software:false,enabled:true},gfx=new GraphicsArt(ctx);
 const spots=pickSpots(game),panel=document.createElement('div');panel.style.cssText='position:fixed;z-index:99999;top:6px;left:6px;background:#1e2528ed;color:#fff;padding:8px;display:flex;gap:6px;flex-wrap:wrap;font:12px system-ui';
 document.body.append(panel);const button=(t:string,f:()=>void)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;panel.append(b);return b;};
 let ms:number[]=[],last=0,labelAt=0,revision=0,warmUntil=performance.now()+1500;
 function reset(){ms=[];last=0;revision++;warmUntil=performance.now()+1500;}
 const toggle=button('After',()=>{after=!after;toggle.textContent=after?'After':'Before';ctx.enabled=after;nextGraphics.value=after?1:0;if(after){gfx.dispose();gfx=new GraphicsArt(ctx);}reset();});
 button('Next view',()=>{idx=(idx+1)%spots.length;reset();});button('Day/night',()=>{night=!night;reset();});button('Rain/clear',()=>{weather=weather==='rain'?'clear':'rain';reset();});
 const lodButton=button(lodReady?'LOD 70m':'LOD unavailable',()=>{lodEnabled=!lodEnabled;lodButton.textContent=lodEnabled?'LOD 70m':'Full forest';reset();});lodButton.disabled=!lodReady;
 const status=document.createElement('span');panel.append(status);
 function resize(){renderer.setPixelRatio(Math.min(devicePixelRatio,art.tiers.medium.dpr));renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/Math.max(1,innerHeight);cam.updateProjectionMatrix();}
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;setGrassFade(52,77);resize();addEventListener('resize',resize);
 function frame(now:number){if(last>=warmUntil&&now>last){ms.push(now-last);if(ms.length>180)ms.shift();}last=now;const s=spots[idx]!;placeOnSpot(game,s,cam);hero.root.position.set(s.px,game.heightAt(s.px,s.pz),s.pz);hero.root.rotation.y=s.heading;hero.setAnim('idle');hero.update(1/60,cam);
  updateForestLod(forest,cam.position,lodEnabled?70:Infinity);
 game.state.timeOfDay=night?.03:.43;game.state.weather=weather;sky.update(game.state.timeOfDay,hero.root.position,'medium',weather);renderer.toneMappingExposure=1.16;
 if(scene.fog instanceof THREE.FogExp2)scene.fog.density=weather==='rain'?.0018:.00078;
 fx.time.value=now/1000;fx.day.value=Math.max(0,Math.sin((game.state.timeOfDay-.25)*Math.PI*2));
 // Both modes use same objects, camera and pixel ratio. Restore baseline shadow/frustum/fog on Before.
 if(after)gfx.frame(terrain,water,hero.root.position,'medium',false,grass);else {setGrassArt(grass,false);const c=sky.sun.shadow.camera; c.left=c.bottom=-28;c.right=c.top=28;c.updateProjectionMatrix();sky.sun.shadow.bias=-.0003;sky.sun.shadow.normalBias=.035;if(sky.sun.shadow.mapSize.x!==2048){sky.sun.shadow.map?.dispose();sky.sun.shadow.map=null;sky.sun.shadow.mapSize.set(2048,2048);}const cover=scene.getObjectByName('gfx-near-ground');if(cover)cover.visible=false;}
 updateWind(now/1000,.3,weather,true);renderer.render(scene,cam);
 if(now-labelAt>500){labelAt=now;const mean=ms.reduce((a,b)=>a+b,0)/Math.max(1,ms.length),p95=[...ms].sort((a,b)=>a-b)[Math.max(0,Math.ceil(ms.length*.95)-1)]??0;
  const impostors=forest.getObjectByName('tree-impostors'),forestFar=impostors instanceof THREE.InstancedMesh?impostors.count:0;
  const inventory={terrain:triangleInventory(terrain),water:triangleInventory(water),grass:triangleInventory(grass),forest:triangleInventory(forest),reeds:triangleInventory(reeds),undergrowth:triangleInventory(undergrowth),camp:triangleInventory(campProps),hero:triangleInventory(hero.root),nearCover:triangleInventory(scene.getObjectByName('gfx-near-ground'))};
  status.textContent=s.name+' '+(mean?Math.round(1000/mean):0)+' fps / p95 '+p95.toFixed(1)+' ms / '+renderer.info.render.calls+' calls / '+ms.length+'/180 frames';
  (window as unknown as {__tfGfxLab:unknown}).__tfGfxLab={after,spot:s.name,night,weather,revision,forestReady,forestInstances,lodReady,lodEnabled,forestFar,forestNear:forestInstances-forestFar,p95,frames:ms.length,measurementReady:ms.length===180,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,inventory};
 }
 requestAnimationFrame(frame);}
 dismissBoot();afterFirstFrame();requestAnimationFrame(frame);
}
