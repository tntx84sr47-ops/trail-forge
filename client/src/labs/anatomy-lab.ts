import * as THREE from 'three';
import {createHeroAdult,disposeRig} from '../actors/hero-adult.ts';
import {createHorseMesh} from '../actors/fauna.ts';
import {npcProfile} from '../mobs/npc-profiles.ts';
import {defaultHeroLook,sanitizeHeroLook,SKIN_TONES} from '../../../shared/hero-look.ts';
import {sculptedFaceGroup,sculptedHumanTorso,sculptedHorseBody,sculptedHorseHead,sculptedHorseMane,sculptedHorseTail,disposeAnatomy} from '../render/gfx/anatomy-mesh.ts';
import {SkinnedHorseLeg} from '../render/gfx/horse-skinned-leg.ts';
import {EquineGaitBlend} from '../render/gfx/equine-gait-blend.ts';
import {sampleAnimal,freshAnimalSample} from '../actors/animal-motion.ts';
import {mountHeroFullBody,type HeroBodyAnchors} from '../render/gfx/hero-fullbody-binding.ts';
import {setAnimationGround} from '../actors/grounding.ts';
import {FaceMorphArt,GarmentMorphArt} from '../render/gfx/actor-morph-art.ts';
import {releaseActorSurfaceMaps} from '../render/gfx/actor-surface-material.ts';
import {BAY} from '../render/gfx/horse-anatomy-model.ts';
import type {HumanSculpt} from '../render/gfx/human-anatomy-model.ts';
/** QA-only recognition of exact legacy procedural meshes.
 * Production must use explicit factory anchors in anatomy-binding.ts. */
function humanPair(npc:boolean,full=false){
 const p=npc?npcProfile('resident_horsekeeper'):undefined;
 const look=sanitizeHeroLook(p?.look??{...defaultHeroLook(),top:'long',bottom:'jeans',shoes:'boots'});
 const before=createHeroAdult(look),after=createHeroAdult(look);
 const o:HumanSculpt={skin:SKIN_TONES[look.skin]!,hair:look.hairColor,top:look.topColor,bottom:look.bottomColor,build:look.build,female:look.gender==='female',age:npc?'mature':'young',hairStyle:look.hairStyle,beard:look.beard};
 const head=after.root.getObjectByName('gear-hat')?.parent;
 // Head-only replacement in this lab. Existing hair/gear and pose retained.
 // Torso/limbs are separately supplied by the pre-bake production hook.
 if(head){
   for(const child of head.children)if(child instanceof THREE.Mesh&&!child.name)child.visible=false;
   for(const child of head.children)if(child.name==='hero-hair'||child.name==='hero-beard')child.visible=false;
   head.add(sculptedFaceGroup(o,'near','#56463c',true));
 }
 let body:ReturnType<typeof mountHeroFullBody>|undefined;
 if(full){
   const old=(o:THREE.Object3D)=>o.children.filter(m=>m instanceof THREE.Mesh);
   const torso=after.root.getObjectByName('gear-vest')?.parent;
   const limb=(name:string,leg:boolean)=>{
     const sock=after.root.getObjectByName(name);
     const lower=leg?sock?.parent?.parent:sock?.parent;
     const upper=lower?.parent;
     if(!lower||!upper)return undefined;
     return {upper,lower,oldUpper:old(upper),oldLower:old(lower)};
   };
   const arms=[limb('gear-glove-l',false),limb('gear-glove-r',false)],legs=[limb('gear-boot-l',true),limb('gear-boot-r',true)];
   if(torso&&arms.every(Boolean)&&legs.every(Boolean)){
     const anchors:HeroBodyAnchors={torso,oldTorso:old(torso),arms:arms.filter((v):v is NonNullable<typeof v>=>!!v),legs:legs.filter((v):v is NonNullable<typeof v>=>!!v)};
     const feet=['gear-boot-l','gear-boot-r'].flatMap(name=>{const pivot=after.root.getObjectByName(name)?.parent;return pivot?[{pivot,old:old(pivot)}]:[];});
     body=mountHeroFullBody({...anchors,feet,shoeColor:look.shoeColor},o);
   }else throw new Error('Missing original hero body pivots');
 }
 let last=0,lastSpeed=0,phase=0;
 function animate(t:number){
   if(!full)return;
   const dt=Math.max(0,Math.min(.1,t-last));last=t;
   const cycle=t%12,speed=cycle<2?0:cycle<6?1.6:cycle<10?3.4:0;
   const anim=speed===0?'idle':speed<2?'walk':'run';
   for(const rig of [before,after]){rig.setAnim(anim);rig.root.position.z+=speed*dt;rig.update(dt);}
   phase+=speed*dt*5;body?.update(dt,speed,dt>0?(speed-lastSpeed)/dt:0,0,phase);lastSpeed=speed;
 }
 return {a:before.root,b:after.root,animate,dispose:()=>{body?.dispose();disposeRig(before);disposeRig(after);}};

}
function horsePair(){
 const a=createHorseMesh(),b=createHorseMesh();
 const head=b.userData.motionHead as THREE.Group,legs=b.userData.motionLegs as THREE.Group[];
 // Exact old body parts from original factory, identified by the old coat palette
 // and root membership. Never use colour/position inference in production.
 for(const m of b.children)if(m instanceof THREE.Mesh&&!Array.isArray(m.material)&&m.material instanceof THREE.MeshStandardMaterial&&[0x8a5533,0x6a3e24].includes(m.material.color.getHex()))m.visible=false;
 for(const m of b.children)if(m instanceof THREE.Mesh&&!Array.isArray(m.material)&&m.material instanceof THREE.MeshStandardMaterial&&m.material.color.getHex()===0x1a120c&&m.position.x>.35&&m.position.y>1.65)m.visible=false;
 b.add(sculptedHorseBody(BAY),sculptedHorseMane(BAY));
 for(const m of head.children)if(m instanceof THREE.Mesh&&!Array.isArray(m.material)&&m.material instanceof THREE.MeshStandardMaterial&&[0x8a5533,0x6a3e24].includes(m.material.color.getHex())&&m.position.y<.16)m.visible=false;
 for(const m of head.children)if(m instanceof THREE.Mesh&&m.position.x>.40&&m.position.y<.04)m.visible=false;
 for(const m of head.children)if(m instanceof THREE.Mesh&&!Array.isArray(m.material)&&m.material instanceof THREE.MeshStandardMaterial&&m.material.color.getHex()===0xf5efe6)m.visible=false;
 head.add(sculptedHorseHead(BAY));
 const tail=b.userData.motionTail as THREE.Mesh|undefined;
 if(tail?.isMesh){const fresh=sculptedHorseTail(BAY),old=tail.geometry;tail.geometry=fresh.geometry;tail.material=fresh.material;old.dispose();}
 const candidates:SkinnedHorseLeg[]=[];for(let i=0;i<legs.length;i++){const leg=legs[i]!;for(const c of leg.children)c.visible=false;const part=new SkinnedHorseLeg(i,BAY);leg.add(part.group);candidates.push(part);}
 const old=freshAnimalSample(),oldLegs=a.userData.motionLegs as THREE.Group[];
 const blend=new EquineGaitBlend();let previous=0,phase=0;
 function animate(t:number){const dt=Math.max(0,Math.min(.1,t-previous));previous=t;const speed=3.0+2.8*Math.sin(t*.42);phase+=dt*(.7+speed*.55);sampleAnimal(old,'horse',phase,speed);const angles=[old.leg0,old.leg1,old.leg2,old.leg3];for(let i=0;i<oldLegs.length;i++)oldLegs[i]!.rotation.z=angles[i]??0;const q=blend.update(dt,speed);for(let i=0;i<candidates.length;i++)candidates[i]!.update(q[i]!);a.position.y=old.bob;}
 return {a,b,animate,dispose:()=>{for(const part of candidates)part.dispose();disposeAnatomy(a);disposeAnatomy(b);}};
}
export function mountAnatomyLab():()=>void{
 const root=document.createElement('section');root.style.cssText='position:fixed;inset:0;z-index:10000;background:#242b2a;color:white;display:flex;flex-direction:column;font:13px system-ui';
 const bar=document.createElement('div');bar.style.cssText='display:flex;gap:8px;padding:8px;align-items:center;flex-wrap:wrap';
 const pick=document.createElement('select');for(const n of ['Hero face','NPC face','Horse anatomy','Hero torso study','Hero full body']){const o=document.createElement('option');o.textContent=n;pick.append(o);}
 const button=(s:string)=>{const b=document.createElement('button');b.textContent=s;return b;};const turn=button('Turn'),save=button('PNG'),close=button('Close');
 bar.append(pick,turn,save,close);
 const label=document.createElement('div');label.style.cssText='display:flex;justify-content:space-around;padding:4px';label.textContent='Original rig                          Anatomy candidate';
 const canvas=document.createElement('canvas');canvas.style.cssText='width:100%;flex:1;min-height:0;display:block';
 const info=document.createElement('div');info.style.cssText='padding:5px';root.append(bar,label,canvas,info);document.body.append(root);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,3));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.info.autoReset=false;
 const scene=()=>{const s=new THREE.Scene();s.background=new THREE.Color('#3c4542');s.add(new THREE.HemisphereLight('#e7e5de','#75614e',2));const d=new THREE.DirectionalLight('#ffead0',2.3);d.position.set(4,5,6);s.add(d);return s;};
 const left=scene(),right=scene(),camera=new THREE.PerspectiveCamera(35,1,.01,40);
 let faceMorph:FaceMorphArt|undefined,garmentMorph:GarmentMorphArt|undefined,frame=0,last=0,time=0;
 let pair:ReturnType<typeof humanPair>|ReturnType<typeof horsePair>|undefined,angle=.2,closed=false;
 function release(){faceMorph=undefined;garmentMorph=undefined;if(!pair)return;left.remove(pair.a);right.remove(pair.b);pair.dispose();pair=undefined;}
 function rebuild(){
   release();const index=pick.selectedIndex;
   setAnimationGround(undefined);
   if(index===4)setAnimationGround({heightAt:()=>0});
   pair=index===2?horsePair():humanPair(index===1,index===4);
   time=0;
   if(index!==2){const skin=pair.b.getObjectByName('art-face-skin'),eye=pair.b.getObjectByName('art-eyeball'),lid=pair.b.getObjectByName('art-eyelids');if(skin instanceof THREE.Mesh&&eye instanceof THREE.Mesh&&lid instanceof THREE.Mesh)faceMorph=new FaceMorphArt(skin,[eye,lid]);}
   if(index===3){
     // Isolated fitted torso surface on an otherwise identical rig: original
     // torso includes baked belt/neck, hence this is explicitly a study.
     const pivot=pair.b.getObjectByName('gear-vest')?.parent;
     if(pivot){for(const c of pivot.children)if(c instanceof THREE.Mesh&&!c.name)c.visible=false;const l=defaultHeroLook();const mesh=sculptedHumanTorso({skin:SKIN_TONES[l.skin]!,hair:l.hairColor,top:l.topColor,bottom:l.bottomColor,build:l.build,female:false,age:'young'});pivot.add(mesh);garmentMorph=new GarmentMorphArt(mesh);}
   }
   left.add(pair.a);right.add(pair.b);angle=index===2?.25:.15;draw();
 }
 function draw(){if(closed||!pair)return;
   const w=Math.max(2,canvas.clientWidth),h=Math.max(2,canvas.clientHeight),half=Math.floor(w/2);
   renderer.setSize(w,h,false);camera.aspect=half/h;
   const horse=pick.selectedIndex===2,torso=pick.selectedIndex===3,full=pick.selectedIndex===4;
   const radius=horse?Math.max(5.6,5.6/Math.max(.7,camera.aspect)):full?Math.max(3.7,3.2/Math.max(.6,camera.aspect)):torso?2.3:1.2;
   const y=horse?1.2:full?1.02:torso?1.12:1.76;
   const track=full?pair.a.position.z:0;camera.position.set(Math.sin(angle)*radius,y+(horse?.8:.02),Math.cos(angle)*radius+track);camera.lookAt(horse?.15:0,y,track);camera.updateProjectionMatrix();
   renderer.info.reset();renderer.setScissorTest(true);renderer.setViewport(0,0,half,h);renderer.setScissor(0,0,half,h);renderer.render(left,camera);
   const calls=renderer.info.render.calls,tris=renderer.info.render.triangles;
   renderer.setViewport(half,0,w-half,h);renderer.setScissor(half,0,w-half,h);renderer.render(right,camera);renderer.setScissorTest(false);
   info.textContent='Isolated QA only | Original '+calls+' draws / '+tris+' tris | Candidate '+(renderer.info.render.calls-calls)+' draws / '+(renderer.info.render.triangles-tris)+' tris';
 }
 const ro=new ResizeObserver(draw);ro.observe(canvas);pick.onchange=rebuild;turn.onclick=()=>{angle+=Math.PI/6;draw();};
 save.onclick=()=>{draw();const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download='anatomy-before-after.png';a.click();};
 function finish(){if(closed)return;closed=true;cancelAnimationFrame(frame);ro.disconnect();release();setAnimationGround(undefined);releaseActorSurfaceMaps();renderer.dispose();renderer.forceContextLoss();root.remove();}
 close.onclick=finish;rebuild();
 // Explicit synthetic QA envelope, not live dialogue or a claim of lip sync.
 const animate=(now:number)=>{if(closed)return;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;time+=dt;const speaking=(time%6)>2&&(time%6)<4;faceMorph?.update({time,seed:.2,gazeX:0,gazeY:0,speech:speaking?Math.max(0,Math.sin(time*18))*.7:0,expression:speaking?'warm':'neutral'});garmentMorph?.update(dt,2,Math.sin(time*3)*3,Math.sin(time*2)*.4,time*7);pair?.animate(time);draw();frame=requestAnimationFrame(animate);};frame=requestAnimationFrame(animate);return finish;
}
