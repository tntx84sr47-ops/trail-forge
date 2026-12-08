import * as THREE from 'three';
import { WORKSHOP_SPEC, type WorkshopId } from '../render/gfx/workshop-art-spec.ts';
import { buildInstalledEquipment, disposeInstalledEquipment } from '../render/gfx/workshop-installed-equipment.ts';
import type { AttachmentTier, WorkshopAttachmentView } from '../render/gfx/workshop-attachment-spec.ts';
type BenchId=Extract<WorkshopId,'workbench'|'workbench_2'|'workbench_3'>;
/** Exact player bench geometry from world/builds.ts makeBoxes, isolated for QA.
 * Neutral identical material instead of in-game texture; not a world screenshot.
 * Owner hook: opt-in dynamic import of this lab; suspend ordinary renderer on mobile. */
function baseline(id:BenchId){
 const [w,h,d]=WORKSHOP_SPEC[id].size,g=new THREE.Group();
 const mat=new THREE.MeshStandardMaterial({color:'#856746',roughness:.85});
 const box=(x:number,y:number,z:number,W:number,H:number,D:number)=>{
   const mesh=new THREE.Mesh(new THREE.BoxGeometry(W,H,D),mat);mesh.position.set(x,y,z);g.add(mesh);
 };
 box(0,h*.38,0,w,h*.24,d);
 for(const x of [-w*.38,w*.38])for(const z of [-d*.35,d*.35])box(x,-h*.1,z,w*.1,h*.8,d*.12);
 return g;
}
export function mountWorkshopUpgradeLab():()=>void{
 const host=document.createElement('section');host.style.cssText='position:fixed;inset:0;background:#262d28;color:white;z-index:10000;display:flex;flex-direction:column;font:13px system-ui';
 const bar=document.createElement('div');bar.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px';
 const makeSelect=(labels:string[])=>{const s=document.createElement('select');for(const l of labels){const o=document.createElement('option');o.textContent=l;s.append(o);}return s;};
 const bench=makeSelect(['I','II','III']),tier=makeSelect(['T1','T2','T3','T4','T5']),profession=makeSelect(['Carpentry','Textile','Leather','Smith']);
 bench.selectedIndex=2;tier.selectedIndex=4;
 const button=(label:string)=>{const b=document.createElement('button');b.textContent=label;return b;};
 const turn=button('Turn'),capture=button('Save PNG'),close=button('Close');
 bar.append('Bench',bench,'Equipment',tier,profession,turn,capture,close);
 const caption=document.createElement('div');caption.style.cssText='display:flex;justify-content:space-around;padding:4px';caption.textContent='Original bench                         Same bench + installed equipment';
 const canvas=document.createElement('canvas');canvas.style.cssText='flex:1;min-height:0;width:100%;display:block';
 const info=document.createElement('div');info.style.cssText='padding:5px';host.append(bar,caption,canvas,info);document.body.append(host);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,3));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.info.autoReset=false;
 const camera=new THREE.PerspectiveCamera(39,1,.01,25);
 const scene=()=>{const s=new THREE.Scene();s.background=new THREE.Color('#3a423a');s.add(new THREE.HemisphereLight('#f0e9da','#75634f',2));const l=new THREE.DirectionalLight('#ffe5c8',2.4);l.position.set(-3,5,4);s.add(l);return s;};
 const left=scene(),right=scene();let groups:THREE.Group[]=[];let equipment:THREE.Group|undefined;let angle=.65,closed=false;
 function release(){
   if(equipment)disposeInstalledEquipment(equipment);equipment=undefined;
   for(const group of groups){const mats=new Set<THREE.Material>();group.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});for(const m of mats)m.dispose();group.removeFromParent();}
   groups=[];
 }
 function rebuild(){
   release();const id=(['workbench','workbench_2','workbench_3'] as const)[bench.selectedIndex]!;
   const t=(tier.selectedIndex+1) as AttachmentTier;
   const primary=(['vise','loom','leather_frame','anvil'] as const)[profession.selectedIndex]!;
   const entries:WorkshopAttachmentView[]=[{kind:primary,tier:t,condition:1},{kind:'tool_rack',tier:t,condition:1}];
   if(primary!=='vise')entries.push({kind:'vise',tier:t,condition:1});
   if(profession.selectedIndex===0)entries.push({kind:'grindstone',tier:t,condition:1});
   const a=baseline(id),b=baseline(id);equipment=buildInstalledEquipment(id,entries);b.add(equipment);
   left.add(a);right.add(b);groups=[a,b];draw();
 }
 function draw(){
   if(closed||groups.length!==2)return;
   const w=Math.max(2,canvas.clientWidth),h=Math.max(2,canvas.clientHeight),half=Math.floor(w/2);
   renderer.setSize(w,h,false);camera.aspect=half/h;camera.position.set(Math.sin(angle)*3.5,2.0,Math.cos(angle)*3.5);camera.lookAt(0,.15,0);camera.updateProjectionMatrix();
   renderer.info.reset();renderer.setScissorTest(true);
   renderer.setViewport(0,0,half,h);renderer.setScissor(0,0,half,h);renderer.render(left,camera);
   const calls=renderer.info.render.calls,tris=renderer.info.render.triangles;
   renderer.setViewport(half,0,w-half,h);renderer.setScissor(half,0,w-half,h);renderer.render(right,camera);renderer.setScissorTest(false);
   info.textContent='Geometry-only preview | Original '+calls+' calls / '+tris+' tris | Upgraded '+(renderer.info.render.calls-calls)+' calls / '+(renderer.info.render.triangles-tris)+' tris';
 }
 const observer=new ResizeObserver(draw);observer.observe(canvas);
 for(const s of [bench,tier,profession])s.addEventListener('change',rebuild);
 turn.addEventListener('click',()=>{angle+=Math.PI/4;draw();});
 capture.addEventListener('click',()=>{draw();const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download='workshop-before-after.png';a.click();});
 const finish=()=>{if(closed)return;closed=true;observer.disconnect();release();renderer.dispose();renderer.forceContextLoss();host.remove();};
 close.addEventListener('click',finish);rebuild();return finish;
}
