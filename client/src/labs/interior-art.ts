import * as THREE from 'three';
import {ROOMS,type RoomKind,type InteriorQuality} from '../render/gfx/interior-art-data.mjs';
import {buildInteriorArt,verifyInteriorArt,type InteriorArtRoom} from '../render/gfx/interior-art-view';
import {deviceArtBudget,type ArtDevice} from '../render/gfx/device-art-budget.mjs';
import {dismissBoot} from '../ui/art';
import {afterFirstFrame} from '../assets/loader';

const KINDS=Object.keys(ROOMS) as RoomKind[],QUALITIES:InteriorQuality[]=['low','medium','high','ultra'];
export function mountInteriorArtLab(){
 const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!;
 document.getElementById('ui-root')?.setAttribute('hidden','');
 const params=new URLSearchParams(location.search);
 let device:ArtDevice=params.get('device')==='macbook'?'macbook-m2':'iphone';
 let quality:InteriorQuality=device==='macbook-m2'?'high':'medium',kind:RoomKind='house',angle=.95,cutaway=true,night=false;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,1,.05,100);
 scene.background=new THREE.Color(0x929f9c);
 const sun=new THREE.DirectionalLight(0xffead1,2.5);sun.position.set(5,8,5);
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
 Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.1,far:30});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.035;
 const hemi=new THREE.HemisphereLight(0xdceaff,0x877565,1.4);
 const hearth=new THREE.PointLight(0xffa95b,0,7,2);hearth.position.set(1.7,1.2,-2.2);hearth.castShadow=false;
 scene.add(sun,hemi,hearth);
 let room:InteriorArtRoom|null=null;
 function resize(){
  const budget=deviceArtBudget(device,innerWidth,innerHeight,devicePixelRatio,quality);
  renderer.setPixelRatio(budget.pixelRatio);renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();
 }
 function lights(){
  sun.intensity=night?.24:2.5;hemi.intensity=night?.72:1.4;
  hearth.intensity=night&&(quality==='high'||quality==='ultra')?8:0;
  scene.background=new THREE.Color(night?0x3b4958:0x929f9c);
 }
 function rebuild(){
  room?.dispose();room=buildInteriorArt(kind,quality,cutaway);scene.add(room.root);
  renderer.shadowMap.enabled=quality==='high'||quality==='ultra';resize();lights();
 }
 const panel=document.createElement('div');panel.style.cssText='position:fixed;z-index:99999;top:5px;left:5px;right:5px;padding:6px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;background:#192721ed;color:white;font:12px system-ui';document.body.append(panel);
 const button=(label:string,f:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.style.minHeight='34px';b.onclick=f;panel.append(b);};
 for(const k of KINDS)button(k,()=>{kind=k;rebuild();});
 button('Mac / iPhone',()=>{device=device==='iphone'?'macbook-m2':'iphone';quality=device==='iphone'?'medium':'high';rebuild();});
 button('Quality',()=>{quality=QUALITIES[(QUALITIES.indexOf(quality)+1)%QUALITIES.length]!;rebuild();});
 button('Cutaway',()=>{cutaway=!cutaway;rebuild();});
 button('Night',()=>{night=!night;lights();});
 button('Orbit',()=>{angle+=Math.PI/4;});
 let keyLeft=false,keyRight=false;
 const keyboard=(e:KeyboardEvent,on:boolean)=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){if(e.key==='ArrowLeft')keyLeft=on;else keyRight=on;e.preventDefault();}};
 const down=(e:KeyboardEvent)=>keyboard(e,true),up=(e:KeyboardEvent)=>keyboard(e,false);
 const blur=()=>{keyLeft=keyRight=false;};addEventListener('keydown',down);addEventListener('keyup',up);addEventListener('blur',blur);
 const verification=verifyInteriorArt(),report={verification,device,quality,kind,viewport:[innerWidth,innerHeight],pixelRatio:1,pixels:0,props:0,triangles:0,calls:0,p95:0};
 (window as unknown as {__tfInteriorArtLab:unknown}).__tfInteriorArtLab=report;
 button('Copy report',()=>{void navigator.clipboard?.writeText(JSON.stringify(report,null,2));});
 const status=document.createElement('span');panel.append(status);
 addEventListener('resize',resize);rebuild();
 let raf=0,last=0,lastReport=0;const times:number[]=[];
 function frame(now:number){
  const dt=last?Math.min(.1,(now-last)/1000):0;
  if(last){times.push(now-last);if(times.length>120)times.shift();}last=now;
  angle+=((keyRight?1:0)-(keyLeft?1:0))*dt*1.35;
  const [w,d]=ROOMS[kind].size,dist=Math.max(w,d)*1.5;
  camera.position.set(Math.cos(angle)*dist,dist*.78,Math.sin(angle)*dist);camera.lookAt(0,.65,0);renderer.render(scene,camera);
  if(now-lastReport>300){
   lastReport=now;const sorted=[...times].sort((a,b)=>a-b),size=renderer.getDrawingBufferSize(new THREE.Vector2());
   Object.assign(report,{device,quality,kind,viewport:[innerWidth,innerHeight],pixelRatio:renderer.getPixelRatio(),pixels:size.x*size.y,props:room?.stats.props??0,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,p95:sorted[Math.floor((sorted.length-1)*.95)]??0});
   status.textContent=device+' / '+quality+' | '+report.props+' props | '+report.calls+' calls | '+report.pixels+' px | '+report.p95.toFixed(1)+' ms | '+verification.failures.length+' checks failed';
  }
  raf=requestAnimationFrame(frame);
 }
 addEventListener('pagehide',()=>{cancelAnimationFrame(raf);removeEventListener('resize',resize);removeEventListener('keydown',down);removeEventListener('keyup',up);removeEventListener('blur',blur);room?.dispose();renderer.dispose();panel.remove();},{once:true});
 dismissBoot();afterFirstFrame();raf=requestAnimationFrame(frame);
}
