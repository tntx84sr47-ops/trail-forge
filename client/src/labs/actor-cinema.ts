import * as THREE from 'three';
import {CINEMA_SCENES,cinemaFrame,validateCinema} from '../render/gfx/cinema-art-data.mjs';
import {createPerformanceStudy} from '../render/gfx/actor-performance-study';
import type {PerformanceMode} from '../render/gfx/actor-performance-data.mjs';
import {dismissBoot} from '../ui/art';
import {afterFirstFrame} from '../assets/loader';

export function mountActorCinemaLab(){
 const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!;
 document.getElementById('ui-root')?.setAttribute('hidden','');
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,1,.05,100);
 scene.background=new THREE.Color(0x899b9d);
 const sun=new THREE.DirectionalLight(0xffdfb7,2.1);sun.position.set(3,7,5);scene.add(sun,new THREE.HemisphereLight(0xc9e2f4,0x79684f,1.55));
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(50,50),new THREE.MeshStandardMaterial({color:0x777e60,roughness:1}));ground.rotation.x=-Math.PI/2;scene.add(ground);
 let si=0,time=0,paused=false,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,lang:'ru'|'en'='ru',desktop=new URLSearchParams(location.search).get('device')==='macbook';
 let studies:ReturnType<typeof createPerformanceStudy>[]=[];
 function build(){
  studies.forEach(s=>s.dispose());studies=[];
  for(const a of CINEMA_SCENES[si]!.actors){
   const s=createPerformanceStudy(a.id,a.role);s.root.position.set(...a.at);s.root.rotation.y=a.yaw;scene.add(s.root);studies.push(s);
  }
  time=0;
 }
 function resize(){
  const cap=desktop?2304000:950000;
  renderer.setPixelRatio(Math.min(devicePixelRatio,desktop?2:1.5,Math.sqrt(cap/Math.max(1,innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();
 }
 const panel=document.createElement('div');panel.style.cssText='position:fixed;z-index:99999;top:5px;left:5px;right:5px;padding:6px;display:flex;gap:5px;align-items:center;flex-wrap:wrap;background:#17221feb;color:#fff;font:12px system-ui';document.body.append(panel);
 const button=(s:string,f:()=>void)=>{const b=document.createElement('button');b.textContent=s;b.style.minHeight='36px';b.onclick=f;panel.append(b);};
 button('Next scene',()=>{si=(si+1)%CINEMA_SCENES.length;build();});
 button('Replay',build);button('Pause / play',()=>{paused=!paused;});button('Reduced motion',()=>{reduced=!reduced;});
 button('Mac / iPhone',()=>{desktop=!desktop;resize();});button('RU / EN',()=>{lang=lang==='ru'?'en':'ru';});
 const status=document.createElement('span');panel.append(status);
 const subtitle=document.createElement('div');subtitle.style.cssText='position:fixed;z-index:99999;bottom:5%;left:10%;right:10%;padding:10px;text-align:center;color:#fff;background:#131c1ad9;font:500 clamp(16px,2vw,24px) Georgia,serif;pointer-events:none';document.body.append(subtitle);
 const verification=CINEMA_SCENES.map(s=>({id:s.id,issues:validateCinema(s)}));
 const report={verification,scene:'',shot:0,beat:'',time:0,device:'',calls:0,triangles:0,p95:0,pixels:0};
 (window as unknown as {__tfActorCinemaLab:unknown}).__tfActorCinemaLab=report;
 button('Copy report',()=>{void navigator.clipboard?.writeText(JSON.stringify(report,null,2));});
 function key(e:KeyboardEvent){if(e.code==='Space'){paused=!paused;e.preventDefault();}else if(e.key==='ArrowRight'){si=(si+1)%CINEMA_SCENES.length;build();}else if(e.key==='Escape'){paused=true;}}
 addEventListener('keydown',key);addEventListener('resize',resize);resize();build();
 let raf=0,last=0,lastReport=0;const samples:number[]=[];
 function frame(now:number){
  const dt=last?Math.min(.1,(now-last)/1000):0;if(last){samples.push(now-last);if(samples.length>120)samples.shift();}last=now;
  const s=CINEMA_SCENES[si]!;if(!paused)time=Math.min(s.duration,time+dt);
  const f=cinemaFrame(s,time,reduced);
  camera.position.set(...f.position);camera.lookAt(...f.target);if(camera.fov!==f.fov){camera.fov=f.fov;camera.updateProjectionMatrix();}
  for(let i=0;i<studies.length;i++){
   const a=s.actors[i]!,mode:PerformanceMode=f.beat.speaker===a.id?'talk':f.beat.speaker?'listen':'idle';
   studies[i]!.step(paused||time>=s.duration?0:dt,mode,f.beat.emotion,i===0?.12:-.12);
  }
  subtitle.textContent=f.beat[lang]??'';subtitle.style.visibility=subtitle.textContent?'visible':'hidden';
  renderer.render(scene,camera);
  if(now-lastReport>300){
   lastReport=now;const sorted=[...samples].sort((a,b)=>a-b),size=renderer.getDrawingBufferSize(new THREE.Vector2());
   Object.assign(report,{scene:s.id,shot:f.shot,beat:f.beat.action,time,device:desktop?'macbook-m2':'iphone',calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,p95:sorted[Math.floor((sorted.length-1)*.95)]??0,pixels:size.x*size.y});
   status.textContent=s.title[lang]+' | '+time.toFixed(1)+' / '+s.duration+' s | '+report.calls+' calls | '+report.p95.toFixed(1)+' ms';
  }
  raf=requestAnimationFrame(frame);
 }
 addEventListener('pagehide',()=>{cancelAnimationFrame(raf);removeEventListener('resize',resize);removeEventListener('keydown',key);studies.forEach(s=>s.dispose());ground.geometry.dispose();ground.material.dispose();renderer.dispose();panel.remove();subtitle.remove();},{once:true});
 dismissBoot();afterFirstFrame();raf=requestAnimationFrame(frame);
}
