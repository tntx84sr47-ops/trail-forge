import * as THREE from 'three';
import { createHorseMesh } from '../actors/fauna';
import { GEAR_SLOTS, HORSE_GEAR } from '@shared/horse-gear.ts';
import { buildHorseTackArt, normalizeTackLook, setHorseTackArt, clearHorseTackArt,
  TACK_ART_TRIANGLE_LIMIT, type TackLook } from '../render/gfx/horse-tack-art';
import { dismissBoot } from '../ui/art';
import { afterFirstFrame } from '../assets/loader';

type Mode = 'bare' | 'work' | 'trail' | 'parade';
const MODES: Mode[] = ['bare','work','trail','parade'];
export function horseLabLook(mode: Mode): TackLook {
  const out:TackLook={};
  for(const item of Object.values(HORSE_GEAR)) if(item.set===mode) out[item.slot]=item.id;
  return out;
}

/** Runs without WebGL; checks all catalogue items and every legal outfit combination. */
export function verifyHorseTackArt(){
  const failures:string[]=[];
  let items=0, maxTriangles=0, maxMeshes=0;
  const maxBySlot:Partial<Record<typeof GEAR_SLOTS[number],number>>={};
  for(const item of Object.values(HORSE_GEAR)){
    const a=buildHorseTackArt({[item.slot]:item.id});
    items++;
    if(!a.triangles || !Object.keys(a.meshes).length) failures.push('missing '+item.id);
    for(const mesh of Object.values(a.meshes)){
      const g=mesh.geometry, pos=g.getAttribute('position'), col=g.getAttribute('color'), norm=g.getAttribute('normal');
      if(pos.count!==col.count || pos.count!==norm.count || pos.count%3) failures.push('attributes '+item.id);
      if(!Array.from(pos.array).every(Number.isFinite) || !Array.from(norm.array).every(Number.isFinite)) failures.push('nonfinite '+item.id);
    }
    maxBySlot[item.slot]=Math.max(maxBySlot[item.slot]??0,a.triangles);
    a.dispose();
  }
  // All possible mixes are bounded by the sum of independent slot maxima (geometry is additive).
  const mixUpperBound=Object.values(maxBySlot).reduce((sum,n)=>sum+n,0);
  if(mixUpperBound>TACK_ART_TRIANGLE_LIMIT) failures.push('mixed triangle budget '+mixUpperBound);
  for(const m of MODES){
    const a=buildHorseTackArt(horseLabLook(m));
    maxTriangles=Math.max(maxTriangles,a.triangles);
    maxMeshes=Math.max(maxMeshes,Object.keys(a.meshes).length);
    if(a.triangles>TACK_ART_TRIANGLE_LIMIT || Object.keys(a.meshes).length>6) failures.push('budget '+m);
    a.dispose();
  }
  if(normalizeTackLook({saddle:'saddle'}).saddle!=='trail_saddle') failures.push('legacy saddle');
  if(normalizeTackLook({saddle:'iron_shoes'}).saddle) failures.push('wrong slot');
  if(Object.keys(normalizeTackLook({saddle:'not-an-id'})).length) failures.push('unknown id');
  return {items,maxTriangles,maxMeshes,mixUpperBound,failures};
}

export function mountHorseTackLab(){
  const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!;
  const ui=document.querySelector<HTMLElement>('#ui-root');
  if(ui) ui.hidden=true;
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x9faca9);
  const camera=new THREE.PerspectiveCamera(38,1,.1,50);
  const sun=new THREE.DirectionalLight(0xffeed9,2.4);
  sun.position.set(3,6,4);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  scene.add(sun,new THREE.HemisphereLight(0xe6edff,0x605242,2.1));
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(25,25),new THREE.MeshStandardMaterial({color:0x5e6759,roughness:1}));
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const horse=createHorseMesh();
  // The legacy procedural rig contains fixed tack by colour; hide it in this isolated lab only.
  const oldTack=new Set([0x6b4228,0x3d4a3a,0x4a3020,0x5a6a4a]);
  horse.traverse(o=>{
    if(o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial && oldTack.has(o.material.color.getHex())) o.visible=false;
  });
  scene.add(horse);
  const panel=document.createElement('div');
  panel.style.cssText='position:fixed;top:8px;left:8px;right:8px;z-index:99999;color:white;background:#182421e8;padding:7px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;font:12px system-ui';
  document.body.append(panel);
  let mode:Mode='trail', angle=1.15, animate=false;
  let art=setHorseTackArt(horse,horseLabLook(mode));
  const button=(title:string,action:()=>void)=>{
    const b=document.createElement('button');b.textContent=title;b.onclick=action;panel.append(b);
  };
  for(const m of MODES) button(m,()=>{mode=m;art=setHorseTackArt(horse,horseLabLook(mode));});
  button('Rotate',()=>{angle+=Math.PI/4;});
  button('Pose',()=>{animate=!animate;});
  const status=document.createElement('span');panel.append(status);
  const verification=verifyHorseTackArt();
  const report={mode,angle,animate,verification,triangles:art.triangles,calls:0};
  (window as unknown as {__tfHorseTackLab:unknown}).__tfHorseTackLab=report;
  function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();}
  resize();addEventListener('resize',resize);
  let frameId=0;
  const frame=(now:number)=>{
    const t=now*.001;
    const head=horse.userData.motionHead as THREE.Object3D;
    const legs=horse.userData.motionLegs as THREE.Object3D[];
    head.rotation.z=animate?Math.sin(t*1.8)*.10:0;
    legs.forEach((leg,i)=>{leg.rotation.z=animate?Math.sin(t*2+i*Math.PI/2)*.12:0;});
    camera.position.set(Math.cos(angle)*4.3,2.4,Math.sin(angle)*4.3);
    camera.lookAt(0,1.15,0);
    renderer.render(scene,camera);
    Object.assign(report,{mode,angle,animate,triangles:art.triangles,calls:renderer.info.render.calls});
    status.textContent=mode+' | tack '+art.triangles+' tris | '+Object.keys(art.meshes).length+' anchors | '+verification.failures.length+' check failures';
    frameId=requestAnimationFrame(frame);
  };
  addEventListener('pagehide',()=>{
    cancelAnimationFrame(frameId);removeEventListener('resize',resize);
    clearHorseTackArt(horse);renderer.dispose();panel.remove();
  },{once:true});
  dismissBoot();afterFirstFrame();frameId=requestAnimationFrame(frame);
}
