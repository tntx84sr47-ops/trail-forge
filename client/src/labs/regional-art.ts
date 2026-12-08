import * as THREE from 'three';
import {REGIONAL_ART,artMesh,artTriangles,freeArt,type RegionArt} from '../render/gfx/regional-art-builder';
import {bridgeArt,pastureArt,hitchingRailArt,ferryBellArt} from '../render/gfx/regional-crossings';
import {VILLAGE_BUILDINGS,villageBuildingArt} from '../render/gfx/regional-village-buildings';
import {FACE_ART,npcFaceArt} from '../render/gfx/npc-face-art';
import {dismissBoot} from '../ui/art';
import {afterFirstFrame} from '../assets/loader';

const REGIONS=Object.keys(REGIONAL_ART) as RegionArt[];
const fence=[{x:-3,y:0,z:-3,rail:true},{x:3,y:.1,z:-3,rail:true},{x:3,y:.1,z:3,rail:true},{x:1,y:0,z:3,rail:false},{x:-1,y:0,z:3,rail:true},{x:-3,y:0,z:3,rail:true}];
export function verifyRegionalArt(){
 const failures:string[]=[],counts:Record<string,number>={};
 function inspect(key:string,g:THREE.BufferGeometry,budget:number){
  const n=artTriangles(g),p=g.getAttribute('position'),c=g.getAttribute('color'),norm=g.getAttribute('normal');
  counts[key]=n;
  if(!p||!c||!norm||p.count!==c.count||p.count!==norm.count||!n||n>budget)failures.push(key+' geometry/budget '+n);
  if(p&&!Array.from(p.array).every(Number.isFinite))failures.push(key+' nonfinite position');
  if(norm&&!Array.from(norm.array).every(Number.isFinite))failures.push(key+' nonfinite normal');
  g.dispose();
 }
 for(const region of REGIONS){
  for(const detail of ['near','far'] as const){
   inspect(region+'/bridge/'+detail,bridgeArt({region,length:14,width:3.2,yEnds:[.8,1.5],groundAt:()=>-.7,detail}),detail==='near'?3600:1900);
   inspect(region+'/fence/'+detail,pastureArt(fence,region,detail),700);
   for(const kind of VILLAGE_BUILDINGS)inspect(region+'/'+kind+'/'+detail,villageBuildingArt(kind,region,detail),detail==='near'?2200:1300);
  }
  inspect(region+'/hitch',hitchingRailArt(region),1000);
  inspect(region+'/bell',ferryBellArt(region),700);
 }
 for(const f of FACE_ART)for(const detail of ['near','far'] as const){
  const m=npcFaceArt(f,detail);const g=m.geometry.clone();freeArt(m);inspect(f.id+'/'+detail,g,detail==='near'?5500:3900);
 }
 return {counts,failures,total:Object.keys(counts).length};
}
type Mode='crossings'|'village'|'people';
export function mountRegionalArtLab(){
 const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!;
 const ui=document.querySelector<HTMLElement>('#ui-root');if(ui)ui.hidden=true;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,1,.02,180);
 scene.background=new THREE.Color(0xb1b9b1);
 const sun=new THREE.DirectionalLight(0xffecd3,2.3);sun.position.set(8,15,6);scene.add(sun,new THREE.HemisphereLight(0xe4edff,0x6c5c4b,2));
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:0x66765c,roughness:1}));
 floor.rotation.x=-Math.PI/2;scene.add(floor);
 let mode:Mode='crossings',ri=0,detail:'near'|'far'='near',angle=1.05,person=0,dusk=false;
 let meshes:THREE.Mesh[]=[];
 const add=(m:THREE.Mesh,x=0,y=0,z=0)=>{m.position.set(x,y,z);scene.add(m);meshes.push(m);};
 function rebuild(){
  meshes.forEach(freeArt);meshes=[];
  const region=REGIONS[ri]!;
  if(mode==='crossings'){
   add(artMesh(bridgeArt({region,length:12,width:3.2,yEnds:[.8,1.4],groundAt:()=>-.4,detail})));
   add(artMesh(pastureArt(fence,region,detail)),6,0,0);
   add(artMesh(hitchingRailArt(region)),6,0,-5);
   add(artMesh(ferryBellArt(region)),-4,0,2);
  }else if(mode==='village'){
   VILLAGE_BUILDINGS.forEach((k,i)=>add(artMesh(villageBuildingArt(k,region,detail)),(i%3-1)*8,0,(Math.floor(i/3)-.5)*10));
  }else{
   for(let i=0;i<3;i++)add(npcFaceArt(FACE_ART[(person+i)%FACE_ART.length]!,detail),(i-1)*.72,.38,0);
  }
 }
 const panel=document.createElement('div');panel.style.cssText='position:fixed;z-index:99999;top:5px;left:5px;right:5px;background:#15231fea;color:white;padding:6px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font:12px system-ui';document.body.append(panel);
 const button=(label:string,f:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.onclick=f;panel.append(b);};
 for(const k of ['crossings','village','people'] as const)button(k,()=>{mode=k;rebuild();});
 button('Region',()=>{ri=(ri+1)%REGIONS.length;rebuild();});
 button('Near / far',()=>{detail=detail==='near'?'far':'near';rebuild();});
 button('Next faces',()=>{person=(person+3)%FACE_ART.length;rebuild();});
 button('Orbit',()=>{angle+=Math.PI/4;});
 button('Day / dusk',()=>{dusk=!dusk;sun.intensity=dusk?.65:2.3;sun.color.setHex(dusk?0xffba83:0xffecd3);});
 const status=document.createElement('span');panel.append(status);
 const verification=verifyRegionalArt(),report={verification,mode,region:REGIONS[ri],detail,calls:0,triangles:0,p95:0,people:[] as string[]};
 (window as unknown as {__tfRegionalArtLab:unknown}).__tfRegionalArtLab=report;
 button('Copy report',()=>{void navigator.clipboard?.writeText(JSON.stringify(report,null,2));});
 function resize(){renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/Math.max(1,innerHeight);cam.updateProjectionMatrix();}
 resize();addEventListener('resize',resize);rebuild();
 let raf=0,last=0;const times:number[]=[];
 function frame(now:number){
  if(last){times.push(now-last);if(times.length>100)times.shift();}last=now;
  const d=mode==='people'?2.6:mode==='village'?30:22;
  cam.position.set(Math.cos(angle)*d,mode==='people'?.85:mode==='village'?16:10,Math.sin(angle)*d);
  cam.lookAt(mode==='crossings'?2:0,mode==='people'?.35:1.5,0);renderer.render(scene,cam);
  const sorted=[...times].sort((a,b)=>a-b);
  Object.assign(report,{mode,region:REGIONS[ri],detail,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,p95:sorted[Math.floor((sorted.length-1)*.95)]??0,people:mode==='people'?Array.from({length:3},(_,i)=>FACE_ART[(person+i)%FACE_ART.length]!.id):[]});
  status.textContent=mode+' / '+REGIONS[ri]+' / '+detail+' | '+report.calls+' calls | '+report.triangles+' tris | '+verification.failures.length+' checks failed';
  raf=requestAnimationFrame(frame);
 }
 addEventListener('pagehide',()=>{cancelAnimationFrame(raf);removeEventListener('resize',resize);meshes.forEach(freeArt);floor.geometry.dispose();(floor.material as THREE.Material).dispose();renderer.dispose();panel.remove();},{once:true});
 dismissBoot();afterFirstFrame();raf=requestAnimationFrame(frame);
}
