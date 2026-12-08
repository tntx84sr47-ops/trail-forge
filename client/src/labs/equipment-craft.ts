import * as THREE from 'three';
import {createGame} from '@shared/create-game.ts';
import {RECIPES} from '@shared/data.ts';
import {addItem} from '@shared/inventory.ts';
import {defaultHeroLook} from '@shared/hero-look.ts';
import {createHeroAdult} from '../actors/hero-adult';
import {craftStyle,craftTool} from '../actors/craft-motion';
import {setAnimationGround} from '../actors/grounding';
import {craftProgressView} from '../render/gfx/craft-progression-art';
import {armorStudy,ARMOR_STUDIES,type ArmorStudy} from '../render/gfx/equipment-art';
import {CraftWorkpiece} from '../render/gfx/craft-workpiece';
import {dismissBoot} from '../ui/art';
import {afterFirstFrame} from '../assets/loader';

/** Isolated local simulation: real craft commands and XP, seeded materials, no network or saved progress. */
export function mountEquipmentCraftLab(){
 const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!;
 document.getElementById('ui-root')?.setAttribute('hidden','');
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x7d9290);
 const sun=new THREE.DirectionalLight(0xffdfb4,2.6);sun.position.set(4,6,4);scene.add(sun,new THREE.HemisphereLight(0xe1edf1,0x6e5c48,1.55));
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(20,20),new THREE.MeshStandardMaterial({color:0x6f795e,roughness:1}));floor.rotation.x=-Math.PI/2;scene.add(floor);
 const bench=new THREE.Group(),wood=new THREE.MeshStandardMaterial({color:0x926b45,roughness:.9});
 const top=new THREE.Mesh(new THREE.BoxGeometry(1.2,.11,.62),wood);top.position.y=.71;bench.add(top);
 for(const x of [-.5,.5])for(const z of [-.23,.23]){const m=new THREE.Mesh(new THREE.BoxGeometry(.10,.66,.10),wood);m.position.set(x,.33,z);bench.add(m);}
 bench.position.z=.62;scene.add(bench);
 const piece=new CraftWorkpiece();piece.root.position.set(0,.78,.62);scene.add(piece.root);
 setAnimationGround({heightAt:()=>0});const rig=createHeroAdult(defaultHeroLook());scene.add(rig.root);
 const cam=new THREE.PerspectiveCamera(39,1,.05,40);
 const game=createGame({seed:9}),s=game.state,p=s.player.position;
 s.builds.push({uid:'art_bench',id:'workbench',mat:'wood',x:p.x+1,y:p.y,z:p.z,rot:0} as never);
 for(const r of RECIPES.filter(r=>['craft_sling','craft_bow','craft_canvas_coat','craft_hide_vest','craft_hammer'].includes(r.id)))for(const [id,n] of Object.entries(r.cost))addItem(s.inventory,id as never,Math.max(1,Number(n))*4);
 game.drainEvents();
 let device=new URLSearchParams(location.search).get('device')==='macbook',angle=.95,grade=0,advanced=false,held='sling',mode:'gear'|'craft'='gear';
 let armor:ArmorStudy|null=null;
 let currentRecipe='',activeRecipe='',lastReceipt='',lastEvent='',lastProgress=0,wasCraft=false;
 function dress(){
  const e=advanced?{head:'field_hat',chest:'canvas_coat',legs:'hide_pants',hands:'work_gloves',feet:'waxed_boots',bag:'canvas_pack'}:{head:'cloth_hat',chest:'hide_vest',legs:'hide_pants',hands:'leather_gloves',feet:'trail_boots',bag:'ranger_bag'};
  const grades=Object.fromEntries(Object.keys(e).map(k=>[k,grade]));
  rig.wearGear?.((armor?{...e,chest:undefined}:e) as never,grades as never);
  if(armor){const socket=rig.root.getObjectByName('gear-vest');if(socket){const model=armorStudy(armor,grade);socket.add(model);}}
 }
 function equip(){mode='gear';rig.setAnim('idle');rig.poser?.setCraft(null);rig.holdTool(held);dress();}
 function craft(id:string){
  if(s.craftQueue?.length)return;
  mode='craft';currentRecipe=id;lastReceipt='';lastEvent='';piece.hide();
  game.command({type:'craftQueue',recipeId:id,qty:1} as never);
 }
 function resize(){const max=device?2304000:950000;renderer.setPixelRatio(Math.min(devicePixelRatio,device?2:1.5,Math.sqrt(max/Math.max(1,innerWidth*innerHeight))));renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/Math.max(1,innerHeight);cam.updateProjectionMatrix();}
 const panel=document.createElement('div');panel.style.cssText='position:fixed;z-index:99999;top:5px;left:5px;right:5px;background:#17261fed;color:white;padding:7px;display:flex;flex-wrap:wrap;gap:5px;align-items:center;font:12px system-ui';document.body.append(panel);
 const btn=(label:string,fn:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.style.minHeight='36px';b.onclick=fn;panel.append(b);};
 btn('Одежда I / II',()=>{armor=null;advanced=!advanced;equip();});btn('Доспехи · концепт',()=>{armor=armor===null?ARMOR_STUDIES[0]!:ARMOR_STUDIES[ARMOR_STUDIES.indexOf(armor)+1]??null;equip();});btn('Качество',()=>{grade=(grade+1)%5;dress();});
 for(const id of ['sling','bow','crossbow'])btn(id,()=>{held=id;equip();});
 for(const id of ['craft_sling','craft_bow','craft_canvas_coat','craft_hide_vest','craft_hammer'])btn(id,()=>craft(id));
 btn('Mac / iPhone',()=>{device=!device;resize();});btn('Orbit',()=>{angle+=Math.PI/4;});
 const status=document.createElement('div');status.style.cssText='position:fixed;bottom:8px;left:8px;right:8px;z-index:99999;background:#17261fed;color:#f6e9cc;padding:9px;font:14px system-ui;white-space:pre-wrap';document.body.append(status);
 const bars=document.createElement('div');bars.style.cssText='position:fixed;z-index:99999;right:12px;top:100px;display:grid;gap:6px;background:#17261fed;color:#f6e9cc;padding:9px;border-radius:8px;width:min(190px,30vw);font:12px system-ui';document.body.append(bars);
 const makeBar=(label:string)=>{const l=document.createElement('label'),b=document.createElement('progress');l.textContent=label;b.max=1;b.value=0;b.style.cssText='width:100%;accent-color:#c5a47c';l.append(b);bars.append(l);return b;};
 const jobBar=makeBar('Изготовление'),xpBar=makeBar('Опыт персонажа'),profBar=makeBar('Опыт профессии');
 const report={mode,device:'',grade,held,recipe:'',receipt:'',event:'',calls:0,triangles:0,p95:0,progression:craftProgressView(s)};
 (window as unknown as {__tfEquipmentCraftLab:unknown}).__tfEquipmentCraftLab=report;
 btn('Copy report',()=>{void navigator.clipboard?.writeText(JSON.stringify(report,null,2));});
 equip();resize();addEventListener('resize',resize);
 let raf=0,last=0,lastReport=0;const times:number[]=[];
 function frame(now:number){
  const dt=last?Math.min(.1,(now-last)/1000):0;if(last){times.push(now-last);if(times.length>120)times.shift();}last=now;
  if(dt>0)game.tick(dt);
  const job=s.craftQueue?.[0],view=craftProgressView(s,currentRecipe||undefined);
  if(job&&mode==='craft'){
   const style=craftStyle(job.recipeId);
   if(activeRecipe!==job.recipeId||!wasCraft){activeRecipe=job.recipeId;piece.begin(RECIPES.find(r=>r.id===job.recipeId)?.output??'');rig.holdTool(craftTool(style));}
   rig.setAnim('craft');rig.poser?.setCraft(style,job.progress,job.duration);rig.poser?.setWork(-1,1,-1);lastProgress=view.progress;wasCraft=true;
  }else if(wasCraft){wasCraft=false;activeRecipe='';rig.poser?.setCraft(null);rig.setAnim('idle');rig.holdTool(null);piece.hide();}
  for(const ev of game.drainEvents()){
   if(ev.type==='toast')lastEvent=ev.key;
   if(mode==='craft'&&piece.confirmed(ev as never)){lastReceipt=String((ev as {args?:Record<string,unknown>}).args?.item??'');}
  }
  piece.update(job?lastProgress:0,dt);
  bench.visible=mode==='craft';piece.root.visible=mode==='craft'&&piece.root.visible;
  const d=mode==='gear'?3.65:4.2;cam.position.set(Math.cos(angle)*d,1.75,Math.sin(angle)*d);cam.lookAt(0,.95,mode==='craft'?.2:0);
  rig.update(dt,cam);renderer.render(scene,cam);
  if(now-lastReport>300){lastReport=now;const sorted=[...times].sort((a,b)=>a-b);
   Object.assign(report,{mode,device:device?'macbook-m2':'iphone',grade,held,recipe:currentRecipe,receipt:lastReceipt,event:lastEvent,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,p95:sorted[Math.floor((sorted.length-1)*.95)]??0,progression:view});
   jobBar.value=view.progress;xpBar.value=view.levelFraction;profBar.value=view.professionFraction??0;profBar.parentElement!.hidden=view.professionFraction===null;
   const prof=view.profession;status.textContent='ЛАБОРАТОРИЯ · локальная симуляция, тестовые материалы\n'+(mode==='gear'?'Экипировка '+(armor?'ДОСПЕХ · ПРОТОТИП '+armor:advanced?'II':'I')+' · '+held+' · качество '+grade:currentRecipe+' · '+Math.round(view.progress*100)+'% · '+(lastReceipt||lastEvent))+'\nУровень '+view.level+' · XP '+view.xp+' / '+view.xpToNext+(prof?' · '+view.professionName+' '+prof.rank+' ('+prof.xp+' / '+(prof.next??'MAX')+')':'')+' · очки навыков '+view.freeSkillPoints+' · стрелок '+view.marksmanRank;
  }
  raf=requestAnimationFrame(frame);
 }
 addEventListener('pagehide',()=>{cancelAnimationFrame(raf);removeEventListener('resize',resize);piece.dispose();floor.geometry.dispose();floor.material.dispose();bench.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});wood.dispose();renderer.dispose();panel.remove();status.remove();bars.remove();},{once:true});
 dismissBoot();afterFirstFrame();raf=requestAnimationFrame(frame);
}
