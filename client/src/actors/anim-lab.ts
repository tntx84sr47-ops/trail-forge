import * as THREE from 'three';
import {createCharacter,type CharacterRig} from './character';
import {createHeroAdult} from './hero-adult';
import {defaultHeroLook} from '@shared/hero-look.ts';
import {setAnimationGround} from './grounding';
import {createAnimalMesh,createHorseMesh} from './fauna';
import {faunaMotion} from './animal-rig';
import {updateFaunaClip} from './glb-fauna';
/** Standalone lab using the same real rig factories as gameplay. Open by ?animlab=1. */
export function mountAnimLab():void {
  const host=window as unknown as {__tfIdle?:boolean};host.__tfIdle=true;
  const ru=document.documentElement.lang==='ru';const tr=(en:string,r:string)=>ru?r:en;
  const root=document.createElement('main');root.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#172a24;color:#fff;display:flex;flex-direction:column;overflow:auto;touch-action:pan-y;font:15px system-ui';
  const stage=document.createElement('div');stage.style.cssText='min-height:220px;flex:1;position:relative';root.append(stage);
  const controls=document.createElement('section');controls.style.cssText='padding:8px;display:flex;flex-wrap:wrap;gap:6px;max-height:45%;overflow:auto';root.append(controls);
  const status=document.createElement('output');status.style.cssText='padding:4px 12px';root.append(status);document.body.append(root);
  const button=(label:string,fn:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.type='button';b.style.cssText='min-height:44px;padding:8px 12px;border:1px solid #c6a467;border-radius:8px;background:#604a32;color:white;font:inherit';b.onclick=fn;controls.append(b);return b;};
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xb9d2c9);scene.fog=new THREE.Fog(0xb9d2c9,18,45);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;stage.append(renderer.domElement);renderer.domElement.style.cssText='width:100%;height:100%;display:block;position:absolute;inset:0';
  const camera=new THREE.PerspectiveCamera(42,1,.05,80);const hemi=new THREE.HemisphereLight(0xfff2d9,0x546149,2);scene.add(hemi);const sun=new THREE.DirectionalLight(0xffe0b0,2.3);sun.position.set(-3,6,5);scene.add(sun);
  let course:'flat'|'slope'|'step'='flat';const h=(x:number,z:number)=>{void x;return course==='slope'?Math.max(-.5,Math.min(1.3,z*.22)):course==='step'&&z>=.5?.20:0;};
  const floorMat=new THREE.MeshStandardMaterial({color:0x81936b,roughness:1});const floor=new THREE.Mesh(new THREE.PlaneGeometry(16,16,32,64),floorMat);floor.geometry.rotateX(-Math.PI/2);scene.add(floor);
  const block=new THREE.Mesh(new THREE.BoxGeometry(16,.2,7.5),floorMat);block.position.set(0,.1,4.25);scene.add(block);
  const setCourse=(c:typeof course)=>{course=c;const p=floor.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,c==='step'?0:h(p.getX(i),p.getZ(i)));p.needsUpdate=true;floor.geometry.computeVertexNormals();block.visible=c==='step';};setCourse('flat');
  setAnimationGround({heightAt:h});
  let rig:CharacterRig=createHeroAdult(defaultHeroLook());scene.add(rig.root);let anim='idle',speed=0,slow=false,t=0,z=-3,prev=performance.now();
  let animal:THREE.Group|undefined;let animalKind='horse';const animalState={x:0,y:0,z:0,yaw:0,fear:0};
  function selectRig(id:'hero'|'jacqueline'|'adam'){if(animal){scene.remove(animal);animal=undefined;}const old=rig;scene.remove(old.root);old.root.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh)m.geometry?.dispose();});rig=id==='hero'?createHeroAdult(defaultHeroLook()):createCharacter(id);scene.add(rig.root);z=-3;rig.setAnim(anim);}
  button(tr('Hero','Герой'),()=>selectRig('hero'));button('Jacqueline',()=>selectRig('jacqueline'));button('Adam',()=>selectRig('adam'));
  const choose=(a:string,v:number)=>{anim=a;speed=v;t=0;z=-3;rig.setAnim(a);};
  for(const [a,v,en,rus] of [['idle',0,'Idle','Покой'],['walk',1.4,'Walk','Шаг'],['run',3.6,'Run','Бег'],['sprint',6,'Sprint','Спринт'],['crouch',.65,'Crouch','Крадущийся шаг'],['jump',0,'Jump','Прыжок']] as const)button(tr(en,rus),()=>choose(a,v));
  for(const [a,en,rus] of [['chop','Chop','Рубка'],['mine','Mine','Добыча'],['hammer','Build','Стройка'],['harvest','Harvest','Сбор'],['craft','Craft','Крафт'],['carry','Carry','Перенос'],['swim','Swim','Плавание'],['ride_horse','Ride','Верхом']] as const)button(tr(en,rus),()=>choose(a,a==='carry'?1.2:a==='swim'?1:0));
  for(const [ev,en,rus] of [[{type:'toast',key:'toast.eat'},'Eat','Еда'],[{type:'toast',key:'toast.drink'},'Drink','Питьё'],[{type:'capture'},'Capture','Поимка'],[{type:'toast',key:'toast.lasso'},'Lasso','Лассо'],[{type:'fx',name:'throw'},'Net','Сеть']] as const)button(tr(en,rus),()=>{choose('idle',0);rig.poser?.impact(ev,'net_gun');});
  for(const [kind,en,rus] of [['horse','Horse','Лошадь'],['deer','Deer','Олень'],['heron','Heron','Цапля'],['alligator','Alligator','Аллигатор'],['manatee','Manatee','Ламантин'],['frog','Frog','Лягушка'],['fox','Fox','Лиса']] as const)button(tr(en,rus),()=>{scene.remove(rig.root);if(animal)scene.remove(animal);animalKind=kind;animal=kind==='horse'?createHorseMesh():createAnimalMesh(kind);scene.add(animal);z=-3;});
  button(tr('Fear','Испуг'),()=>{animalState.fear=animalState.fear?0:1;});
  const rate=button('1×',()=>{slow=!slow;rate.textContent=slow?'0.25×':'1×';});button(tr('Flat','Ровно'),()=>setCourse('flat'));button(tr('Slope','Склон'),()=>setCourse('slope'));button(tr('Step','Ступень'),()=>setCourse('step'));
  const resize=()=>{const w=stage.clientWidth||390,hh=stage.clientHeight||240;renderer.setSize(w,hh,false);camera.aspect=w/hh;camera.updateProjectionMatrix();};window.addEventListener('resize',resize);resize();
  function frame(now:number){const dt=Math.min(.05,(now-prev)/1000)*(slow?.25:1);prev=now;t+=dt;z+=speed*dt;if(z>3)z=-3;
    const jump=anim==='jump'?Math.max(0,4*.48*(t%1.15/.8)*(1-t%1.15/.8)):0;
    rig.root.position.set(0,h(0,z)+jump,z);rig.setAnim(anim==='jump'&&t%1.15>.8?'idle':anim);rig.poser?.setWork(t%.8,.8,t);
    camera.position.set(2.7,2.1+h(0,z),z+4.2);camera.lookAt(0,h(0,z)+.9,z);if(!animal)rig.update(dt,camera);
    if(animal){animalState.x=0;animalState.z=z;animalState.y=h(0,z)+(animalKind==='heron'?.8:0);const motion=faunaMotion(animal,animalKind);motion.update(animalState,dt,0);updateFaunaClip(animal,animalKind,motion.movementSpeed,dt,true);}
    renderer.render(scene,camera);status.textContent=`${anim} · ${rig.poser?.phase.toFixed(2)??'—'} rad`;requestAnimationFrame(frame);
  }requestAnimationFrame(frame);
}
