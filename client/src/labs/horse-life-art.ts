import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {buildHorseAnatomy,horseDimensions,inspectHorseAsset,type HorseShape} from '../render/gfx/horse-anatomy';
import {paintHorseFinish,approachWet,type HorseFinish,type HairStyle} from '../render/gfx/horse-finish';
import {HorseMotion,verifyHorseMotion} from '../render/gfx/horse-motion';
import {dismissBoot} from '../ui/art';
import {afterFirstFrame} from '../assets/loader';

const SHAPES:HorseShape[]=[
 {height:1.40,build:.66,ageYears:5},{height:1.62,build:.90,ageYears:5},
 {height:1.65,build:.18,ageYears:5},{height:1.55,build:.48,ageYears:0},
];
const COATS:HorseFinish['coat'][]=['bay','chestnut','black','grey','dun','palomino','roan','piebald'];
const HAIR:HairStyle[]=['short','natural','long','braided'];
const MARKS:HorseFinish['marking'][]=['none','star','blaze','socks'];

export function verifyHorseAnatomy(){
 const failures:string[]=[];
 let maxTriangles=0;
 for(const shape of SHAPES){
  const a=buildHorseAnatomy(shape),d=horseDimensions(shape);
  a.root.updateMatrixWorld(true);
  let triangles=0;
  a.root.traverse(o=>{
   if(!(o instanceof THREE.Mesh))return;
   const p=o.geometry.getAttribute('position');
   triangles+=(o.geometry.index?.count??p.count)/3;
   if(!Array.from(p.array).every(Number.isFinite))failures.push('nonfinite anatomy');
  });
  for(const leg of a.legs){
   const sole=leg.hoof.getWorldPosition(new THREE.Vector3()).y-d.height*.035;
   if(Math.abs(sole)>.001)failures.push('hoof sole '+sole);
  }
  for(const coat of COATS){
   paintHorseFinish(a,shape,{coat,marking:'socks',style:'natural',seed:'qa',groom:20,wet:.6});
   a.root.traverse(o=>{
    if(o instanceof THREE.Mesh&&(o.material===a.coat||o.material===a.points)){
     const g=o.geometry;
     if(g.getAttribute('color')?.count!==g.getAttribute('position').count)failures.push('coat colors '+coat);
    }
   });
  }
  maxTriangles=Math.max(maxTriangles,triangles);
  a.dispose();
 }
 return {failures:[...new Set(failures),...verifyHorseMotion()],maxTriangles};
}

/** Isolated comparison scene, no networking or save writes. */
export function mountHorseLifeArtLab(){
 const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!;
 const ui=document.querySelector<HTMLElement>('#ui-root');if(ui)ui.hidden=true;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xa1afae);
 const camera=new THREE.PerspectiveCamera(36,1,.1,100);
 const sun=new THREE.DirectionalLight(0xffedd5,2.4);sun.position.set(3,6,5);sun.castShadow=true;
 scene.add(sun,new THREE.HemisphereLight(0xe4f1ff,0x625343,1.9));
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.MeshStandardMaterial({color:0x58685a,roughness:1}));
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 const grid=new THREE.GridHelper(12,24,0x89958b,0x657569);grid.position.y=.001;scene.add(grid);
 let shapeIndex=0,coatIndex=0,hairIndex=1,markIndex=2,speed=0,turn=0,rain=false,angle=1.2,slow=false;
 let shape=SHAPES[shapeIndex]!,a=buildHorseAnatomy(shape),motion=new HorseMotion(),wet=0,groom=100;
 scene.add(a.root);
 const finish=():HorseFinish=>({coat:COATS[coatIndex]!,marking:MARKS[markIndex]!,style:HAIR[hairIndex]!,seed:'horse-art-lab',groom,wet});
 let hair=paintHorseFinish(a,shape,finish());
 const panel=document.createElement('div');panel.style.cssText='position:fixed;z-index:99999;top:5px;left:5px;right:5px;background:#17221fe8;color:white;padding:6px;display:flex;align-items:center;flex-wrap:wrap;gap:5px;font:12px system-ui';document.body.append(panel);
 const button=(t:string,f:()=>void)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;panel.append(b);};
 button('Breed / age',()=>{a.dispose();shapeIndex=(shapeIndex+1)%SHAPES.length;shape=SHAPES[shapeIndex]!;a=buildHorseAnatomy(shape);scene.add(a.root);motion=new HorseMotion();hair=paintHorseFinish(a,shape,finish());});
 button('Coat',()=>{coatIndex=(coatIndex+1)%COATS.length;});
 button('Mark',()=>{markIndex=(markIndex+1)%MARKS.length;});
 button('Hair',()=>{hairIndex=(hairIndex+1)%HAIR.length;});
 button('Mud / brush',()=>{groom=groom>50?15:100;});
 button('Rain / dry',()=>{rain=!rain;});
 for(const [name,v] of [['Idle',0],['Walk',1.2],['Trot',3],['Canter',5],['Gallop',7.5]] as const)button(name,()=>{speed=v;});
 button('Turn',()=>{turn=turn===0?.8:turn>0?-.8:0;});
 button('Orbit',()=>{angle+=Math.PI/4;});
 button('Slow',()=>{slow=!slow;});
 const verification=verifyHorseAnatomy();
 const report={verification,asset:null as ReturnType<typeof inspectHorseAsset>|null,assetError:'',calls:0,triangles:0,p95:0,pose:null as ReturnType<HorseMotion['update']>|null};
 (window as unknown as {__tfHorseLifeArtLab:unknown}).__tfHorseLifeArtLab=report;
 button('Copy report',()=>{void navigator.clipboard?.writeText(JSON.stringify(report,null,2));});
 let live=true;
 void new GLTFLoader().loadAsync('./assets/fauna/Horse.glb').then(g=>{
  if(live)report.asset=inspectHorseAsset(g.scene,g.animations);
  g.scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});
 }).catch(e=>{report.assetError=String(e);});
 const status=document.createElement('span');panel.append(status);
 function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();}
 resize();addEventListener('resize',resize);
 let raf=0,last=0,lastReport=0;const times:number[]=[];
 function frame(now:number){
  const real=last?Math.min(.1,(now-last)/1000):0;
  if(last){times.push(now-last);if(times.length>120)times.shift();}last=now;
  wet=approachWet(wet,real,rain);hair=paintHorseFinish(a,shape,finish());
  report.pose=motion.update(a,{speed,turn,fear:0,dt:real*(slow?.25:1)},hair);
  camera.position.set(Math.cos(angle)*4.6,2.4,Math.sin(angle)*4.6);camera.lookAt(0,1.1,0);
  renderer.render(scene,camera);
  if(now-lastReport>300){
   lastReport=now;report.calls=renderer.info.render.calls;report.triangles=renderer.info.render.triangles;
   const sorted=[...times].sort((x,y)=>x-y);report.p95=sorted[Math.floor((sorted.length-1)*.95)]??0;
   status.textContent=COATS[coatIndex]+' / '+HAIR[hairIndex]+' | '+report.triangles+' tris | '+report.calls+' calls | p95 '+report.p95.toFixed(1)+' ms | '+verification.failures.length+' failures';
  }
  raf=requestAnimationFrame(frame);
 }
 addEventListener('pagehide',()=>{live=false;cancelAnimationFrame(raf);removeEventListener('resize',resize);a.dispose();floor.geometry.dispose();(floor.material as THREE.Material).dispose();grid.geometry.dispose();(grid.material as THREE.Material).dispose();renderer.dispose();panel.remove();},{once:true});
 dismissBoot();afterFirstFrame();raf=requestAnimationFrame(frame);
}
