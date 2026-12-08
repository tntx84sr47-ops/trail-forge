import * as THREE from 'three';
import {HabitatArtView} from '../render/gfx/habitat-art-view';
import {habitatPatch,KINDS,LIMITS,type HabitatRegion,type HabitatQuality,type HabitatSample} from '../render/gfx/habitat-art-data.mjs';
import {habitatPlantGeometry} from '../render/gfx/habitat-plant-art';
import {SecondaryArtMotion} from '../render/gfx/secondary-motion';
import {fx} from '../render/fx';
import {updateWind} from '../render/wind';
import {dismissBoot} from '../ui/art';
import {afterFirstFrame} from '../assets/loader';

const REGIONS:HabitatRegion[]=['meadow','forest','lake','ridge','lighthouse'];
const QUALITIES:HabitatQuality[]=['low','medium','high','ultra'];
function ground(x:number,z:number,region:HabitatRegion){
 if(region==='lake'||region==='lighthouse')return z*.12+.09*Math.sin(x*.45)*Math.cos(z*.34);
 if(region==='ridge')return .7*Math.sin(x*.15)+.55*Math.cos(z*.21);
 return .16*Math.sin(x*.25)*Math.cos(z*.3);
}
function sample(x:number,z:number,region:HabitatRegion):HabitatSample{
 const y=ground(x,z,region),slope=Math.hypot((ground(x+.1,z,region)-y)*10,(ground(x,z+.1,region)-y)*10);
 return {y,slope,waterY:region==='lake'||region==='lighthouse'?0:undefined,blocked:Math.abs(x)<1.25&&z>1};
}
export function verifyHabitatArt(){
 const failures:string[]=[],counts:Record<string,number>={};
 for(const region of REGIONS)for(const quality of QUALITIES){
  const input={seed:345,cx:0,cz:0,region,quality,sample:(x:number,z:number)=>sample(x,z,region)};
  const a=habitatPatch(input),b=habitatPatch(input);counts[region+'/'+quality]=a.length;
  if(JSON.stringify(a)!==JSON.stringify(b))failures.push(region+' nondeterministic');
  if(a.length>LIMITS[quality])failures.push(region+' cap');
  if(new Set(a.map(p=>p.id)).size!==a.length)failures.push(region+' duplicate');
  for(const p of a){
   const t=input.sample(p.x,p.z),depth=(t.waterY??-100)-t.y;
   if(t.blocked||depth>.55||!Number.isFinite(p.y)||p.kind==='lilypad'&&Math.abs(p.y-(t.waterY??0)-.015)>.0001)failures.push(region+' placement');
  }
 }
 for(const kind of KINDS){
  const g=habitatPlantGeometry(kind),p=g.getAttribute('position'),c=g.getAttribute('color');
  const n=p.count/3;counts[kind]=n;
  if(n<1||n>450||c.count!==p.count||!Array.from(p.array).every(Number.isFinite))failures.push(kind+' geometry');
  g.dispose();
 }
 return {counts,failures:[...new Set(failures)]};
}
export function mountLivingBiomesLab(){
 const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!,ui=document.querySelector<HTMLElement>('#ui-root');if(ui)ui.hidden=true;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(46,1,.05,120);
 scene.background=new THREE.Color(0xa4bec6);scene.fog=new THREE.FogExp2(0xa4bec6,.012);
 const sun=new THREE.DirectionalLight(0xffe4bc,2.6);sun.position.set(8,12,3);scene.add(sun,new THREE.HemisphereLight(0xdcecff,0x696654,1.65));
 const terrain=new THREE.Mesh(new THREE.PlaneGeometry(52,52,100,100),new THREE.MeshStandardMaterial({color:0x7f8658,roughness:1,vertexColors:true}));
 terrain.geometry.rotateX(-Math.PI/2);scene.add(terrain);
 const water=new THREE.Mesh(new THREE.PlaneGeometry(52,26),new THREE.MeshStandardMaterial({color:0x477785,roughness:.34,transparent:true,opacity:.86}));
 water.rotation.x=-Math.PI/2;water.position.set(0,.002,-13);scene.add(water);
 const view=new HabitatArtView();scene.add(view.root);
 let region:HabitatRegion='lake',quality:HabitatQuality='medium',wind=.3,storm=false,angle=1.0,mode:'landscape'|'accessory'='landscape',speed=0;
 // The accessory demo uses standalone pivots, not an existing gameplay skeleton.
 const stand=new THREE.Group();scene.add(stand);
 const material=new THREE.MeshStandardMaterial({color:0x80654f,roughness:.86});
 const clothMat=new THREE.MeshStandardMaterial({color:0x526d64,roughness:.95});
 const hairMat=new THREE.MeshStandardMaterial({color:0x49362a,roughness:.91});
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.18,.52,6,10),material);body.position.y=.94;stand.add(body);
 const hair=new THREE.Group(),cloth=new THREE.Group(),bag=new THREE.Group();
 hair.position.set(0,1.42,-.15);cloth.position.set(0,1.20,-.19);bag.position.set(.24,.90,-.04);stand.add(hair,cloth,bag);
 const braid=new THREE.Mesh(new THREE.CapsuleGeometry(.037,.42,5,8),hairMat);braid.position.y=-.23;hair.add(braid);
 const cape=new THREE.Mesh(new THREE.BoxGeometry(.39,.58,.045),clothMat);cape.position.y=-.30;cloth.add(cape);
 const pouch=new THREE.Mesh(new THREE.BoxGeometry(.18,.26,.15),material);pouch.position.y=-.12;bag.add(pouch);
 const motion=new SecondaryArtMotion({hair,cloth,bag});
 function rebuild(){
  const p=terrain.geometry.getAttribute('position'),c=new Float32Array(p.count*3),color=new THREE.Color();
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),y=ground(x,z,region);p.setY(i,y);
   const shore=(region==='lake'||region==='lighthouse')&&Math.abs(y)<.35;
   color.setHex(shore?0xb0a27b:region==='ridge'?0x8e8977:0x78834e).multiplyScalar(.91+.09*Math.sin(x*.57+z*.31));
   c.set([color.r,color.g,color.b],i*3);
  }
  terrain.geometry.setAttribute('color',new THREE.BufferAttribute(c,3));p.needsUpdate=true;terrain.geometry.computeVertexNormals();terrain.geometry.computeBoundingSphere();
  water.visible=mode==='landscape'&&(region==='lake'||region==='lighthouse');
  view.rebuild(region+'|'+quality,{seed:345,cx:0,cz:0,region,quality,radius:19,sample:(x,z)=>sample(x,z,region)});
 }
 const panel=document.createElement('div');panel.style.cssText='position:fixed;z-index:99999;top:5px;left:5px;right:5px;background:#182620ed;color:white;padding:6px;display:flex;gap:5px;align-items:center;flex-wrap:wrap;font:12px system-ui';document.body.append(panel);
 const button=(t:string,f:()=>void)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;panel.append(b);};
 button('Landscape',()=>{mode='landscape';rebuild();});
 button('Accessory',()=>{mode='accessory';water.visible=false;motion.reset();});
 button('Region',()=>{region=REGIONS[(REGIONS.indexOf(region)+1)%REGIONS.length]!;rebuild();});
 button('Quality',()=>{quality=QUALITIES[(QUALITIES.indexOf(quality)+1)%QUALITIES.length]!;rebuild();});
 button('Wind',()=>{wind=wind>.7?.15:wind+.35;});
 button('Storm',()=>{storm=!storm;});
 button('Speed',()=>{speed=speed>=8?0:speed+2;});
 button('Orbit',()=>{angle+=Math.PI/4;});
 const verification=verifyHabitatArt(),report={verification,region,quality,mode,instances:0,meshes:0,triangles:0,rebuildMs:0,calls:0,p95:0};
 (window as unknown as {__tfLivingBiomesLab:unknown}).__tfLivingBiomesLab=report;
 button('Copy report',()=>{void navigator.clipboard?.writeText(JSON.stringify(report,null,2));});
 const status=document.createElement('span');panel.append(status);
 function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();}
 resize();addEventListener('resize',resize);rebuild();
 let raf=0,last=0,t=0,lastSpeed=0,lastReport=0;const times:number[]=[];
 function frame(now:number){
  const dt=last?Math.min(.1,(now-last)/1000):0;
  if(last){times.push(now-last);if(times.length>120)times.shift();}last=now;t+=dt;
  fx.time.value=t;updateWind(t,wind,storm?'storm':'clear',quality!=='low');
  view.root.visible=mode==='landscape';stand.visible=mode==='accessory';
  const accel=dt>0?Math.max(-8,Math.min(8,(speed-lastSpeed)/dt)):0;lastSpeed=speed;
  if(mode==='accessory')motion.update(speed,accel,Math.sin(t*.8)*.7,wind*Math.sin(t*.9),dt);
  const d=mode==='landscape'?21:3.5;camera.position.set(Math.cos(angle)*d,mode==='landscape'?7.5:1.7,Math.sin(angle)*d);
  camera.lookAt(0,mode==='landscape'?.2:1,0);renderer.render(scene,camera);
  if(now-lastReport>300){lastReport=now;const sorted=[...times].sort((a,b)=>a-b);Object.assign(report,{mode,region,quality,...view.stats,calls:renderer.info.render.calls,p95:sorted[Math.floor((sorted.length-1)*.95)]??0});
   status.textContent=mode+' / '+region+' / '+quality+' | '+report.instances+' plants | '+report.calls+' calls | '+report.p95.toFixed(1)+' ms | '+verification.failures.length+' checks failed';}
  raf=requestAnimationFrame(frame);
 }
 addEventListener('pagehide',()=>{cancelAnimationFrame(raf);removeEventListener('resize',resize);view.dispose();scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();}});for(const m of [terrain.material,water.material,material,clothMat,hairMat])m.dispose();renderer.dispose();panel.remove();},{once:true});
 dismissBoot();afterFirstFrame();raf=requestAnimationFrame(frame);
}
