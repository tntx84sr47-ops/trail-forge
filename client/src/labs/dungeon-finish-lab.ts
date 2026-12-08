import * as THREE from 'three';
import { DUNGEON_IDS,type DungeonId } from '../mobs/dungeon-recipes.ts';
import { DungeonRoom,type PlacedModule } from '../mobs/dungeon-view.ts';
import { installDungeonFinish } from '../render/gfx/dungeon-finish.ts';
import { buildDungeonRelief,disposeDungeonRelief } from '../render/gfx/dungeon-relief.ts';

const placed:PlacedModule[]=[
 {id:'wall',x:-1,y:0,z:-1,yaw:0},{id:'wall',x:1,y:0,z:-1,yaw:0},
 {id:'floor',x:-1,y:0,z:0,yaw:0},{id:'floor',x:1,y:0,z:0,yaw:0},
 {id:'floor',x:-1,y:0,z:2,yaw:0},{id:'floor',x:1,y:0,z:2,yaw:0}
];
/** Exact original DungeonRoom module and atlas vs same module plus finish/joints.
 * Isolated from gameplay; fixed paired camera, identical lighting. */
export function mountDungeonFinishLab():()=>void{
 const host=document.createElement('section');host.style.cssText='position:fixed;inset:0;background:#242b28;color:white;display:flex;flex-direction:column;font:13px system-ui;z-index:10000';
 const bar=document.createElement('div');bar.style.cssText='display:flex;flex-wrap:wrap;gap:8px;padding:8px;align-items:center';
 const select=document.createElement('select');
 for(const id of DUNGEON_IDS){const o=document.createElement('option');o.value=id;o.textContent=id;select.append(o);}
 const button=(label:string)=>{const b=document.createElement('button');b.textContent=label;return b;};
 const turn=button('Turn'),save=button('PNG'),close=button('Close');
 bar.append('Dungeon',select,turn,save,close);
 const labels=document.createElement('div');labels.style.cssText='display:flex;justify-content:space-around;padding:4px';labels.append('Original painted atlas','Finish + shallow wall relief');
 const canvas=document.createElement('canvas');canvas.style.cssText='flex:1;width:100%;min-height:0;display:block';
 const info=document.createElement('div');info.style.cssText='padding:5px';
 host.append(bar,labels,canvas,info);document.body.append(host);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,3));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.info.autoReset=false;
 const scene=()=>{const s=new THREE.Scene();s.background=new THREE.Color('#303632');s.add(new THREE.HemisphereLight('#d6e2db','#6e6654',1.8));const d=new THREE.DirectionalLight('#ffe7ca',2.2);d.position.set(-3,5,4);s.add(d);return s;};
 const left=scene(),right=scene();const camera=new THREE.PerspectiveCamera(39,1,.05,40);
 let rooms:DungeonRoom[]=[],relief:THREE.Group|undefined,angle=.20,closed=false;
 function release(){if(relief)disposeDungeonRelief(relief);relief=undefined;for(const r of rooms)r.dispose();rooms=[];}
 function rebuild(){release();const id=select.value as DungeonId;const a=new DungeonRoom(id,placed),b=new DungeonRoom(id,placed);installDungeonFinish(b.group,id);relief=buildDungeonRelief(id,placed);b.group.add(relief);left.add(a.group);right.add(b.group);rooms=[a,b];draw();}
 function draw(){if(closed||rooms.length!==2)return;const w=Math.max(2,canvas.clientWidth),h=Math.max(2,canvas.clientHeight),half=Math.floor(w/2);
 renderer.setSize(w,h,false);camera.aspect=half/h;const d=Math.max(6,6.2/Math.max(.8,camera.aspect));camera.position.set(Math.sin(angle)*d,3.2,Math.cos(angle)*d);camera.lookAt(0,.85,.25);camera.updateProjectionMatrix();
 renderer.info.reset();renderer.setScissorTest(true);renderer.setViewport(0,0,half,h);renderer.setScissor(0,0,half,h);renderer.render(left,camera);const calls=renderer.info.render.calls,tris=renderer.info.render.triangles;
 renderer.setViewport(half,0,w-half,h);renderer.setScissor(half,0,w-half,h);renderer.render(right,camera);renderer.setScissorTest(false);
 info.textContent='Original '+calls+' draws / '+tris+' tris | Enhanced '+(renderer.info.render.calls-calls)+' draws / '+(renderer.info.render.triangles-tris)+' tris | same atlas and light';}
 const ro=new ResizeObserver(draw);ro.observe(canvas);
 select.addEventListener('change',rebuild);turn.addEventListener('click',()=>{angle=angle>.3?-.3:angle+.2;draw();});
 save.addEventListener('click',()=>{draw();const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download='dungeon-finish-before-after.png';a.click();});
 function finish(){if(closed)return;closed=true;ro.disconnect();release();renderer.dispose();renderer.forceContextLoss();host.remove();}
 close.addEventListener('click',finish);rebuild();
 // Atlas loads asynchronously; redraw when ready without running a second frame loop.
 const refresh=window.setInterval(()=>{if(!closed)draw();},500);
 window.setTimeout(()=>window.clearInterval(refresh),5000);
 return ()=>{window.clearInterval(refresh);finish();};
}
