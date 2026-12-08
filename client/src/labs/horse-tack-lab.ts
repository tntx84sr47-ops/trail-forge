import * as THREE from 'three';
import { createHorseMesh } from '../actors/fauna.ts';
import { HORSE_GEAR, type GearSlot, type WornGear } from '../../../shared/horse-gear.ts';
import { tackArtPieces } from '../render/gfx/horse-tack-art-spec.ts';
import { buildTackArt, disposeTackArt, type TackMeshMap } from '../render/gfx/horse-tack-art-mesh.ts';

const OLD_TACK_COLORS=new Set([0x6b4228,0x3d4a3a,0x4a3020,0x5a6a4a]);
/** Standalone comparison of actual existing procedural horse and new model.
 * No simulation, no GLB, no gameplay changes; no color-based masking in production. */
export function mountHorseTackLab():()=>void{
 const host=document.createElement('section');
 host.style.cssText='position:fixed;inset:0;background:#242a27;color:white;z-index:10000;display:flex;flex-direction:column;font:13px system-ui';
 const bar=document.createElement('div');bar.style.cssText='display:flex;flex-wrap:wrap;gap:10px;padding:8px;align-items:center';
 const select=document.createElement('select');
 for(const s of ['work','trail','parade']){const o=document.createElement('option');o.value=s;o.textContent=s;select.append(o);}
 select.value='trail';
 const button=(s:string)=>{const b=document.createElement('button');b.textContent=s;return b;};
 const turn=button('Turn'),save=button('PNG'),close=button('Close');bar.append('Tack set',select,turn,save,close);
 const labels=document.createElement('div');labels.style.cssText='display:flex;justify-content:space-around;padding:4px';labels.append('Original procedural horse','Same horse + new tack');
 const canvas=document.createElement('canvas');canvas.style.cssText='flex:1;width:100%;min-height:0;display:block';
 const info=document.createElement('div');info.style.cssText='padding:5px';host.append(bar,labels,canvas,info);document.body.append(host);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,3));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.info.autoReset=false;
 const scene=()=>{const s=new THREE.Scene();s.background=new THREE.Color('#3b443e');s.add(new THREE.HemisphereLight('#e8ede0','#74634f',2.1));const d=new THREE.DirectionalLight('#ffe2ba',2.5);d.position.set(2,5,4);s.add(d);return s;};
 const left=scene(),right=scene(),before=createHorseMesh(),after=createHorseMesh();left.add(before);right.add(after);
 after.traverse(o=>{if(o instanceof THREE.Mesh&&!Array.isArray(o.material)&&o.material instanceof THREE.MeshStandardMaterial&&OLD_TACK_COLORS.has(o.material.color.getHex()))o.visible=false;});
 let meshMap:TackMeshMap=new Map(),angle=.94,closed=false;
 const camera=new THREE.PerspectiveCamera(36,1,.01,40);
 function rebuild(){
   disposeTackArt(meshMap);const worn:Partial<Record<GearSlot,WornGear>>={};
   for(const d of Object.values(HORSE_GEAR))if(d.set===select.value)worn[d.slot]={id:d.id,grade:2,cond:100,max:100};
   meshMap=buildTackArt(tackArtPieces(worn,true,true),'near');
   for(const [anchor,m] of meshMap){
     const parent=anchor==='body'?after:anchor==='head'?after.userData.motionHead:after.userData.motionLegs?.[Number(anchor.slice(4))];
     if(parent instanceof THREE.Object3D)parent.add(m);
   }
   draw();
 }
 function draw(){
   if(closed)return;
   const w=Math.max(2,canvas.clientWidth),h=Math.max(2,canvas.clientHeight),half=Math.floor(w/2);
   renderer.setSize(w,h,false);camera.aspect=half/h;
   const radius=Math.max(5,5.8/Math.max(.8,camera.aspect));camera.position.set(Math.cos(angle)*radius,2.9,Math.sin(angle)*radius);camera.lookAt(.16,1.2,0);camera.updateProjectionMatrix();
   renderer.info.reset();renderer.setScissorTest(true);
   renderer.setViewport(0,0,half,h);renderer.setScissor(0,0,half,h);renderer.render(left,camera);
   const calls=renderer.info.render.calls,tris=renderer.info.render.triangles;
   renderer.setViewport(half,0,w-half,h);renderer.setScissor(half,0,w-half,h);renderer.render(right,camera);renderer.setScissorTest(false);
   info.textContent='Isolated procedural rig | Original '+calls+' calls / '+tris+' tris | New '+(renderer.info.render.calls-calls)+' calls / '+(renderer.info.render.triangles-tris)+' tris';
 }
 const ro=new ResizeObserver(draw);ro.observe(canvas);
 select.addEventListener('change',rebuild);turn.addEventListener('click',()=>{angle+=Math.PI/4;draw();});
 save.addEventListener('click',()=>{draw();const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download='horse-tack-before-after.png';a.click();});
 function finish(){
   if(closed)return;closed=true;ro.disconnect();disposeTackArt(meshMap);
   for(const g of [before,after]){const geos=new Set<THREE.BufferGeometry>(),mats=new Set<THREE.Material>();g.traverse(o=>{if(o instanceof THREE.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});for(const geo of geos)geo.dispose();for(const m of mats)m.dispose();}
   renderer.dispose();renderer.forceContextLoss();host.remove();
 }
 close.addEventListener('click',finish);rebuild();return finish;
}
