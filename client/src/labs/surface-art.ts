import * as THREE from 'three';
import {MATERIALS,type SurfaceKind} from '../render/gfx/surface-art-data.mjs';
import {makeSurfaceArt,surfaceArtStats,type SurfaceArt,type SurfaceArtQuality} from '../render/gfx/surface-art';
import {ARCHITECTURE,buildRegionalHouse,type ArchitectureArt,type ArchitectureRegion} from '../render/gfx/regional-architecture-art';
import {dismissBoot} from '../ui/art';
import {afterFirstFrame} from '../assets/loader';

const KINDS=Object.keys(MATERIALS) as SurfaceKind[],REGIONS=Object.keys(ARCHITECTURE) as ArchitectureRegion[];
const LIGHT=[
 {name:'morning',sky:0xb6c6d2,sun:0xffd09b,hemi:0xcbdfff,ground:0x7e755f,intensity:2.1,ambient:1.25,dir:[-5,3,4]},
 {name:'noon',sky:0xc6d9de,sun:0xfff1dc,hemi:0xd4e7ff,ground:0x73815f,intensity:2.7,ambient:1.7,dir:[4,11,5]},
 {name:'dusk',sky:0xc2a397,sun:0xffad79,hemi:0x9eb2da,ground:0x77605a,intensity:1.8,ambient:1.1,dir:[7,2,-4]},
 {name:'overcast',sky:0x87989c,sun:0xdde5ea,hemi:0xd7e6ed,ground:0x6a766e,intensity:.45,ambient:2.1,dir:[3,8,4]},
] as const;
/** Opt-in single-renderer material/architecture comparison. No network or save. */
export function mountSurfaceArtLab(){
 const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!;
 const ui=document.querySelector<HTMLElement>('#ui-root');if(ui)ui.hidden=true;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=THREE.PCFShadowMap;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(39,1,.05,100);
 const sun=new THREE.DirectionalLight(0xfff1dc,2.7),hemi=new THREE.HemisphereLight(0xd4e7ff,0x73815f,1.7);
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
 Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.1,far:45});sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.normalBias=.035;scene.add(sun,hemi);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.MeshStandardMaterial({color:0x747a66,roughness:1}));
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 let mode:'materials'|'houses'='materials',region=0,age=.5,quality:SurfaceArtQuality='medium',wet=0,targetWet=0,light=1,angle=1.10;
 const samples: {mesh:THREE.Mesh;art:SurfaceArt;kind:SurfaceKind}[]=[];
 let house:ArchitectureArt|null=null;
 function clear(){for(const s of samples){s.mesh.removeFromParent();s.mesh.geometry.dispose();s.art.dispose();}samples.length=0;house?.dispose();house=null;}
 function rebuild(){
  clear();
  if(mode==='houses'){house=buildRegionalHouse(REGIONS[region]!,quality,age);scene.add(house.root);house.setWet(wet);}
  else KINDS.forEach((kind,i)=>{
   const art=makeSurfaceArt(kind,quality,age),g=new THREE.BoxGeometry(1.15,1.15,1.15,1,1,1);
   const m=new THREE.Mesh(g,art.material);m.position.set((i%4-1.5)*1.55,.72,(Math.floor(i/4)-.5)*1.75);
   m.rotation.y=.22;m.castShadow=true;m.receiveShadow=true;
   art.setWet(wet);scene.add(m);samples.push({mesh:m,art,kind});
  });
 }
 function updateLight(){const l=LIGHT[light]!;scene.background=new THREE.Color(l.sky);sun.color.setHex(l.sun);hemi.color.setHex(l.hemi);hemi.groundColor.setHex(l.ground);
  sun.intensity=l.intensity;hemi.intensity=l.ambient;sun.position.set(l.dir[0],l.dir[1],l.dir[2]);}
 const panel=document.createElement('div');
 panel.style.cssText='position:fixed;top:5px;left:5px;right:5px;z-index:99999;background:#16231fed;color:white;padding:7px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;font:12px system-ui';
 document.body.append(panel);
 const button=(t:string,f:()=>void)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;panel.append(b);};
 button('Materials',()=>{mode='materials';rebuild();});
 button('House',()=>{mode='houses';rebuild();});
 button('Next region',()=>{region=(region+1)%REGIONS.length;mode='houses';rebuild();});
 button('Age',()=>{age=age===1?0:age+.5;rebuild();});
 const qs:SurfaceArtQuality[]=['low','medium','high','ultra'];
 button('Quality',()=>{quality=qs[(qs.indexOf(quality)+1)%qs.length]!;rebuild();});
 button('Rain / dry',()=>{targetWet=targetWet===0?1:0;});
 button('Light',()=>{light=(light+1)%LIGHT.length;updateLight();});
 button('Orbit',()=>{angle+=Math.PI/4;});
 const report={mode,region:REGIONS[region],age,quality,wet,light:LIGHT[light]!.name,tiles:0,estimatedBytes:0,calls:0,triangles:0,p95:0,houseTriangles:0,houseMeshes:0};
 (window as unknown as {__tfSurfaceArtLab:unknown}).__tfSurfaceArtLab=report;
 button('Copy report',()=>{void navigator.clipboard?.writeText(JSON.stringify(report,null,2));});
 const status=document.createElement('span');panel.append(status);
 const legend=document.createElement('div');legend.style.cssText='position:fixed;bottom:5px;left:5px;color:white;background:#16231fe8;padding:6px;z-index:99999;font:12px system-ui';document.body.append(legend);
 function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();}
 resize();addEventListener('resize',resize);rebuild();updateLight();
 let raf=0,last=0,lastReport=0,lastWet=-1;const times:number[]=[];
 function frame(now:number){
  const dt=last?Math.min(.1,(now-last)/1000):0;
  if(last){times.push(now-last);if(times.length>120)times.shift();}last=now;
  wet=targetWet+(wet-targetWet)*Math.exp(-dt*(targetWet>.5?.45:.18));
  if(Math.abs(lastWet-wet)>.01){lastWet=wet;for(const s of samples)s.art.setWet(wet);house?.setWet(wet);}
  const d=mode==='houses'?12.5:10.0;camera.position.set(Math.cos(angle)*d,mode==='houses'?6.5:5,Math.sin(angle)*d);
  camera.lookAt(0,mode==='houses'?2.25:.6,0);renderer.render(scene,camera);
  if(now-lastReport>300){lastReport=now;
   const sorted=[...times].sort((a,b)=>a-b);
   Object.assign(report,{mode,region:REGIONS[region],age,quality,wet,light:LIGHT[light]!.name,...surfaceArtStats,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,p95:sorted[Math.floor((sorted.length-1)*.95)]??0,houseTriangles:house?.triangles??0,houseMeshes:house?.meshes??0});
   status.textContent=quality+' / '+LIGHT[light]!.name+' / age '+age+' / wet '+Math.round(wet*100)+'% | '+report.calls+' calls | '+report.triangles+' tris | p95 '+report.p95.toFixed(1)+' ms';
   legend.textContent=mode==='materials'?KINDS.join(' · '):REGIONS[region]+' | '+ARCHITECTURE[REGIONS[region]!].frame+' / '+ARCHITECTURE[REGIONS[region]!].roofShape;
  }
  raf=requestAnimationFrame(frame);
 }
 addEventListener('pagehide',()=>{cancelAnimationFrame(raf);removeEventListener('resize',resize);clear();floor.geometry.dispose();(floor.material as THREE.Material).dispose();renderer.dispose();panel.remove();legend.remove();},{once:true});
 dismissBoot();afterFirstFrame();raf=requestAnimationFrame(frame);
}
