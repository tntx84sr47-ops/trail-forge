import * as THREE from 'three';
import {createLantern,type LanternView} from '../mobs/dungeon-view.ts';
import {createRidgeArtLantern} from '../render/gfx/ridge-shrine-view.ts';
import type {LanternState} from '../mobs/dungeon-recipes.ts';
/** Actual original and replacement factories in matching camera/light. */
export function mountRidgeShrineLab():()=>void{
 const root=document.createElement('section');root.style.cssText='position:fixed;inset:0;z-index:10000;background:#242c2c;color:#eee;display:flex;flex-direction:column;font:13px system-ui';
 const bar=document.createElement('div');bar.style.cssText='padding:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap';
 const state=document.createElement('select');for(const s of ['off','lighting','lit','murk']){const o=document.createElement('option');o.value=s;o.textContent=s;state.append(o);}state.value='lit';
 const button=(s:string)=>{const b=document.createElement('button');b.textContent=s;return b;};const turn=button('Turn'),save=button('PNG'),close=button('Close');
 bar.append('Ridge /',state,turn,save,close);
 const labels=document.createElement('div');labels.style.cssText='display:flex;justify-content:space-around;padding:4px';labels.append('Original ridge shrine','Rebuilt architectural shell');
 const canvas=document.createElement('canvas');canvas.style.cssText='flex:1;min-height:0;width:100%;display:block';
 const info=document.createElement('div');info.style.cssText='padding:5px';root.append(bar,labels,canvas,info);document.body.append(root);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,3));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.info.autoReset=false;
 const scene=()=>{const s=new THREE.Scene();s.background=new THREE.Color('#394347');s.add(new THREE.HemisphereLight('#e5e9e4','#655c4d',1.6));const d=new THREE.DirectionalLight('#ffe5bd',2.8);d.position.set(4,7,5);s.add(d);return s;};
 const scenes=[scene(),scene()],views:LanternView[]=[createLantern('ridge'),createRidgeArtLantern()];views.forEach((v,i)=>scenes[i]!.add(v.group));
 const camera=new THREE.PerspectiveCamera(36,1,.05,40);let angle=.48,closed=false,frame=0,last=0;
 const change=()=>{for(const v of views)v.setState(state.value as LanternState);};change();state.addEventListener('change',change);
 const draw=(now:number)=>{if(closed)return;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;for(const v of views)v.update(dt);
 const w=Math.max(2,canvas.clientWidth),h=Math.max(2,canvas.clientHeight),half=Math.floor(w/2);renderer.setSize(w,h,false);camera.aspect=half/h;
 const d=Math.max(7.5,6.2/Math.max(.55,camera.aspect));camera.position.set(Math.sin(angle)*d,3.1,Math.cos(angle)*d);camera.lookAt(0,1.99,0);camera.updateProjectionMatrix();
 renderer.info.reset();renderer.setScissorTest(true);renderer.setViewport(0,0,half,h);renderer.setScissor(0,0,half,h);renderer.render(scenes[0]!,camera);
 const calls=renderer.info.render.calls,tris=renderer.info.render.triangles;
 renderer.setViewport(half,0,w-half,h);renderer.setScissor(half,0,w-half,h);renderer.render(scenes[1]!,camera);renderer.setScissorTest(false);
 info.textContent='Original '+calls+' draws / '+tris+' tris | Rebuilt '+(renderer.info.render.calls-calls)+' draws / '+(renderer.info.render.triangles-tris)+' tris';
 frame=requestAnimationFrame(draw);};
 turn.onclick=()=>{angle+=Math.PI/4;};save.onclick=()=>{const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download='ridge-shrine-before-after.png';a.click();};
 const finish=()=>{if(closed)return;closed=true;cancelAnimationFrame(frame);for(const v of views)v.dispose();renderer.dispose();renderer.forceContextLoss();root.remove();};close.onclick=finish;frame=requestAnimationFrame(draw);return finish;
}
