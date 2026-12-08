import * as THREE from 'three';
import { createHeroAdult, disposeRig } from '../actors/hero-adult.ts';
import { NPC_PROFILES } from '../mobs/npc-profiles.ts';
import { sanitizeHeroLook } from '@shared/hero-look.ts';
import { npcArtLook } from '../render/gfx/npc-art-recipes.ts';
import { attachNpcCostume } from '../render/gfx/npc-profession-costume.ts';

/** Opt-in QA only. Compare original and art pilot in identical light/pose.
 * Lead hook: if (new URLSearchParams(location.search).get('npclab') === '1')
 *   void import('./labs/npc-art-lab.ts').then(m => m.mountNpcArtLab());
 * No second WebGL context in ordinary play. No network or simulation edits.
 */
export function mountNpcArtLab():()=>void {
 const host=document.createElement('section');
 host.style.cssText='position:fixed;inset:0;z-index:10000;background:#202924;color:#e4e0d0;display:flex;flex-direction:column;font:14px system-ui;padding:8px;box-sizing:border-box';
 const tools=document.createElement('div');tools.style.cssText='display:flex;gap:8px;flex-wrap:wrap;align-items:center';
 const select=document.createElement('select');select.setAttribute('aria-label','NPC');
 for(const p of NPC_PROFILES){const o=document.createElement('option');o.value=p.id;o.textContent=p.id;select.append(o);}
 const button=(text:string)=>{const el=document.createElement('button');el.textContent=text;return el;};
 const turn=button('Front / back'), zoom=button('Full / portrait'), close=button('Close');
 const title=document.createElement('span');title.textContent='NPC ART — original / pilot';
 tools.append(title,select,turn,zoom,close);
 const stats=document.createElement('div');stats.style.cssText='font-size:12px;padding:5px 0';
 const canvas=document.createElement('canvas');canvas.style.cssText='width:100%;height:100%;min-height:0;flex:1;display:block';
 host.append(tools,stats,canvas);document.body.append(host);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,3));
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.05;
 renderer.info.autoReset=false;
 const camera=new THREE.PerspectiveCamera(33,1,.05,30);
 function stage(){
   const scene=new THREE.Scene();scene.background=new THREE.Color('#363f37');
   scene.add(new THREE.HemisphereLight('#e6e8ef','#5b5145',2.1));
   const key=new THREE.DirectionalLight('#ffe0b7',2.7);key.position.set(-3,5,4);scene.add(key);
   const rim=new THREE.DirectionalLight('#b2c8d8',1.1);rim.position.set(2,3,-3);scene.add(rim);
   return scene;
 }
 const left=stage(),right=stage();
 let rigs:ReturnType<typeof createHeroAdult>[]=[];
 let back=false,portrait=false;
 let stopped=false;
 function rebuild(){
   for(const rig of rigs){rig.root.removeFromParent();disposeRig(rig);}
   rigs=[];
   const profile=NPC_PROFILES.find(p=>p.id===select.value)??NPC_PROFILES[0];
   if(!profile)return;
   const old=createHeroAdult(sanitizeHeroLook(profile.look));
   const art=npcArtLook(profile.id,profile.look);
   const next=art?createHeroAdult(art.look,art.appearance):createHeroAdult(sanitizeHeroLook(profile.look));
   if(art)attachNpcCostume(next.root,art.recipe.wardrobe,(art.look.gender==='female'?.86:1)*(.94+.16*art.look.build));
   for(const rig of [old,next]){rig.root.scale.multiplyScalar(profile.scale);rig.root.rotation.y=back?Math.PI:0;rig.setAnim('idle');}
   // Compare physical proportions without independently scaling each side.
   // Iva is intentionally opaque here: the lab isolates face/costume from spirit FX.
   left.add(old.root);right.add(next.root);rigs=[old,next];draw();
 }
 function draw(){
   if(stopped||rigs.length!==2)return;
   const w=Math.max(2,Math.floor(canvas.clientWidth)),h=Math.max(2,Math.floor(canvas.clientHeight));
   renderer.setSize(w,h,false);
   const half=Math.floor(w/2);
   camera.aspect=half/h;
   const maxY=Math.max(...rigs.map(r=>new THREE.Box3().setFromObject(r.root).max.y));
   const target=portrait?maxY*.86:maxY*.5;
   const distance=portrait?Math.max(.65,maxY*.47):Math.max(2.8,maxY/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)))*1.25);
   camera.position.set(0,target,distance);camera.lookAt(0,target,0);camera.updateProjectionMatrix();
   renderer.info.reset();renderer.setScissorTest(true);
   renderer.setViewport(0,0,half,h);renderer.setScissor(0,0,half,h);renderer.render(left,camera);
   const oldCalls=renderer.info.render.calls,oldTris=renderer.info.render.triangles;
   renderer.setViewport(half,0,w-half,h);renderer.setScissor(half,0,w-half,h);renderer.render(right,camera);
   renderer.setScissorTest(false);
   stats.textContent='Original: '+oldCalls+' calls / '+oldTris+' tris | Pilot: '+(renderer.info.render.calls-oldCalls)+' calls / '+(renderer.info.render.triangles-oldTris)+' tris | '+w+'×'+h+' CSS px · static comparison';
 }
 function finish(){
   if(stopped)return;stopped=true;observer.disconnect();
   for(const rig of rigs){rig.root.removeFromParent();disposeRig(rig);}
   renderer.dispose();renderer.forceContextLoss();host.remove();
 }
 const observer=new ResizeObserver(draw);observer.observe(canvas);
 select.addEventListener('change',rebuild);
 turn.addEventListener('click',()=>{back=!back;for(const rig of rigs)rig.root.rotation.y=back?Math.PI:0;draw();});
 zoom.addEventListener('click',()=>{portrait=!portrait;draw();});
 close.addEventListener('click',finish);
 rebuild();return finish;
}
