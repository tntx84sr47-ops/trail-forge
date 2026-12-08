import * as THREE from 'three';
import {SPEC,type Species,type TreeAge,type TreeDetail} from '../render/gfx/tree-art-data.mjs';
import {buildTreeArt,treeArtMaterials} from '../render/gfx/tree-art';
import {landmarkGeometry,type LandmarkArt} from '../render/gfx/landmark-art';
import {ForestAir,forestLight,type AtmosphereTier,type AirKind} from '../render/gfx/forest-air';
import {fx} from '../render/fx';
import {updateWind} from '../render/wind';
import {dismissBoot} from '../ui/art';
import {afterFirstFrame} from '../assets/loader';

const SPECIES=Object.keys(SPEC) as Species[];
const AGES:TreeAge[]=['young','mature','ancient'];
const LANDMARKS:LandmarkArt[]=['stone-arch','mossy-boulder','fallen-giant','spring-cairn'];
const TIMES=['morning','day','dusk','night'] as const;
const QUALITY:AtmosphereTier[]=['low','medium','high','ultra'];
export function verifyForestArt(){
 const failures:string[]=[],counts:Record<string,number>={};
 function check(g:THREE.BufferGeometry,key:string){
  const p=g.getAttribute('position'),c=g.getAttribute('color'),n=g.getAttribute('normal');
  if(!p||!c||!n||p.count!==c.count||p.count!==n.count||!Array.from(p.array).every(Number.isFinite)||!Array.from(n.array).every(Number.isFinite))failures.push(key+' attributes');
  return p?.count/3||0;
 }
 for(const s of SPECIES)for(const a of AGES)for(const d of ['near','far'] as const){
  const t=buildTreeArt(s,a,42,d),key=s+'/'+a+'/'+d;
  const n=check(t.bark,key+'/bark')+check(t.foliage,key+'/leaf');counts[key]=n;
  if(n<1||n>(d==='near'?3200:950))failures.push(key+' proposed budget');
  t.bark.dispose();t.foliage.dispose();
 }
 for(const k of LANDMARKS)for(const near of [true,false]){
  const g=landmarkGeometry(k,near),key=k+'/'+(near?'near':'far');counts[key]=check(g,key);
  if(counts[key]!>2400)failures.push(key+' proposed budget');g.dispose();
 }
 return {counts,failures};
}
export function mountForestArtLab(){
 const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!;
 document.getElementById('ui-root')?.setAttribute('hidden','');
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,1,.05,160);
 const sun=new THREE.DirectionalLight(0xffe2b8,2.5),hemi=new THREE.HemisphereLight(0xd7e6ed,0x686950,1.45);sun.position.set(8,12,6);scene.add(sun,hemi);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:0x687c4f,roughness:1}));ground.rotation.x=-Math.PI/2;scene.add(ground);
 const air=new ForestAir(42);scene.add(air.points);
 const props=new THREE.Group();scene.add(props);
 let species=0,age=1,quality:AtmosphereTier='medium',time=0,rain=false,angle=1.04,mode:'trees'|'grove'|'landmarks'='grove',wind=.4,desktop=new URLSearchParams(location.search).get('device')==='macbook';
 function clear(){const mats=new Set<THREE.Material>();props.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});mats.forEach(m=>m.dispose());props.clear();}
 function addTree(s:Species,x:number,z:number,seed:number,detail:TreeDetail){
  const t=buildTreeArt(s,AGES[age]!,seed,detail),m=treeArtMaterials(t.height),g=new THREE.Group();
  g.add(new THREE.Mesh(t.bark,m.bark),new THREE.Mesh(t.foliage,m.leaf));g.position.set(x,0,z);props.add(g);
 }
 function addLandmark(k:LandmarkArt,x:number,z:number,near:boolean){
  const m=new THREE.Mesh(landmarkGeometry(k,near),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94}));
  m.position.set(x,0,z);props.add(m);
 }
 function rebuild(){
  clear();const near=quality==='high'||quality==='ultra',detail:TreeDetail=near?'near':'far';
  if(mode==='trees')addTree(SPECIES[species]!,0,0,42,detail);
  else if(mode==='landmarks')LANDMARKS.forEach((k,i)=>addLandmark(k,(i%2-.5)*9,Math.floor(i/2)*7-3.5,near));
  else{
   for(let i=0;i<8;i++){const a=i*2.399963,r=6+i*.9;addTree(SPECIES[(i+species)%SPECIES.length]!,Math.cos(a)*r,Math.sin(a)*r,42+i,detail);}
   addLandmark('stone-arch',0,-4,near);addLandmark('mossy-boulder',4,2,near);addLandmark('fallen-giant',-4,3,near);
  }
 }
 function resize(){
  const cap=desktop?2304000:950000,tier=quality==='low'?1:quality==='medium'?1.5:2;
  renderer.setPixelRatio(Math.min(devicePixelRatio,tier,Math.sqrt(cap/Math.max(1,innerWidth*innerHeight))));renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();
 }
 function lighting(){const l=forestLight(TIMES[time]!,rain?'rain':'clear');scene.background=new THREE.Color(l.fog);scene.fog=new THREE.FogExp2(l.fog,l.density);sun.color.setHex(l.sun);sun.intensity=l.intensity;hemi.intensity=time===3?.70:1.45;sun.position.set(time===2?9:5,time===0||time===2?3:12,6);}
 const panel=document.createElement('div');panel.style.cssText='position:fixed;z-index:99999;top:5px;left:5px;right:5px;padding:6px;display:flex;gap:5px;align-items:center;flex-wrap:wrap;background:#17241feb;color:white;font:12px system-ui';document.body.append(panel);
 const button=(s:string,f:()=>void)=>{const b=document.createElement('button');b.textContent=s;b.style.minHeight='36px';b.onclick=f;panel.append(b);};
 for(const k of ['trees','grove','landmarks'] as const)button(k,()=>{mode=k;rebuild();});
 button('Species',()=>{species=(species+1)%SPECIES.length;rebuild();});button('Age',()=>{age=(age+1)%AGES.length;rebuild();});
 button('Quality',()=>{quality=QUALITY[(QUALITY.indexOf(quality)+1)%QUALITY.length]!;resize();rebuild();});button('Mac / iPhone',()=>{desktop=!desktop;resize();});
 button('Light',()=>{time=(time+1)%TIMES.length;lighting();});button('Rain',()=>{rain=!rain;lighting();});button('Wind',()=>{wind=wind>.7?.15:wind+.35;});button('Orbit',()=>{angle+=Math.PI/4;});
 const verification=verifyForestArt(),report={verification,mode,device:'',quality,age:AGES[age],species:SPECIES[species],calls:0,triangles:0,p95:0,pixels:0};
 (window as unknown as {__tfForestArtLab:unknown}).__tfForestArtLab=report;
 button('Copy report',()=>{void navigator.clipboard?.writeText(JSON.stringify(report,null,2));});
 const status=document.createElement('span');panel.append(status);
 addEventListener('resize',resize);resize();lighting();rebuild();
 let raf=0,last=0,t=0,lastReport=0;const samples:number[]=[];
 function frame(now:number){
  const dt=last?Math.min(.1,(now-last)/1000):0;if(last){samples.push(now-last);if(samples.length>120)samples.shift();}last=now;t+=dt;
  fx.time.value=t;updateWind(t,wind,rain?'rain':'clear',quality!=='low');
  const kind:AirKind=time===3?'fireflies':time===1?'dust':'pollen';
  air.update(t,quality,kind,rain?'rain':'clear',wind,.8,renderer.getPixelRatio(),time===3?1:0);
  const d=mode==='trees'?17:mode==='grove'?24:19;
  camera.position.set(Math.cos(angle)*d,mode==='trees'?6.7:8,Math.sin(angle)*d);camera.lookAt(0,mode==='trees'?4:2.2,0);renderer.render(scene,camera);
  if(now-lastReport>300){lastReport=now;const sorted=[...samples].sort((a,b)=>a-b),size=renderer.getDrawingBufferSize(new THREE.Vector2());Object.assign(report,{mode,device:desktop?'macbook-m2':'iphone',quality,age:AGES[age],species:SPECIES[species],calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,p95:sorted[Math.floor((sorted.length-1)*.95)]??0,pixels:size.x*size.y});
   status.textContent=mode+' / '+quality+' / '+TIMES[time]+' | '+report.calls+' calls | '+report.triangles+' tris | '+report.p95.toFixed(1)+' ms | '+verification.failures.length+' checks failed';}
  raf=requestAnimationFrame(frame);
 }
 addEventListener('pagehide',()=>{cancelAnimationFrame(raf);removeEventListener('resize',resize);clear();air.dispose();ground.geometry.dispose();ground.material.dispose();renderer.dispose();panel.remove();},{once:true});
 dismissBoot();afterFirstFrame();raf=requestAnimationFrame(frame);
}
