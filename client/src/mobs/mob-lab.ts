import * as THREE from 'three';
import {MOB_IDS,CLIPS,recipe,telegraphSeconds,type Clip,type Mode,type MobId} from './recipes';
import {createCreatureView,creatureTriangles,geometryFor,disposeCreatureScene,setCreatureSilhouette,type CreatureView} from './creature-view';
import {Telegraphs} from './telegraphs';
import {labCells} from './mob-lab-layout';
/** Only imported by the ?moblab=1 hook; standalone preview does not tick the game. */
export function mountMobLab():()=>void{
 if(new URLSearchParams(location.search).get('dungeons')==='1'){let close:(()=>void)|undefined;let cancelled=false;void import('./dungeon-lab').then(m=>{if(!cancelled)close=m.mountDungeonLab();});return()=>{cancelled=true;close?.();};}
 if(new URLSearchParams(location.search).get('bosses')==='1'){let close:(()=>void)|undefined;let cancelled=false;void import('./boss-lab').then(m=>{if(!cancelled)close=m.mountBossLab();});return()=>{cancelled=true;close?.();};}
 const root=document.createElement('section');root.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#182323;color:#f2e2be;display:flex;flex-direction:column;font:14px system-ui;overflow:hidden';document.body.append(root);
 const controls=document.createElement('div');controls.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:4px;padding:4px;max-height:36%;overflow:auto';root.append(controls);
 const status=document.createElement('output');status.style.cssText='padding:4px;white-space:pre-wrap';root.append(status);
 const stage=document.createElement('div');stage.style.cssText='position:relative;flex:1;min-height:0';root.append(stage);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0x243a3d);stage.append(renderer.domElement);renderer.domElement.style.cssText='display:block;width:100%;height:100%';
 const scene=new THREE.Scene();const cam=new THREE.OrthographicCamera(-5,5,3,-3,.1,200);cam.position.set(0,10,18);cam.lookAt(0,0,0);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshBasicMaterial({color:0x304039}));ground.rotation.x=-Math.PI/2;ground.position.y=-.04;scene.add(ground);
 const telegraphs=new Telegraphs(scene);const entries:{id:MobId;view:CreatureView;label:HTMLSpanElement}[]=[];const tmp=new THREE.Vector3();const viewDir=new THREE.Vector3();const bounds=new THREE.Box3();const localView=new THREE.Matrix4();const corners=new THREE.Vector3();
 let mode:Mode='family',clip:Clip='idle',slow=false,small=false,sil=false,light=0,stress=false,selected:MobId|''='';let last=performance.now(),raf=0;
 function button(title:string,fn:()=>void){const b=document.createElement('button');b.textContent=title;b.type='button';b.style.cssText='min-height:44px;padding:4px 10px;background:#4b3a30;color:#f6e7d0;border:1px solid #a4855c;border-radius:7px;touch-action:manipulation';b.onclick=fn;controls.append(b);return b;}
 function build(){for(const e of entries){e.view.dispose();e.label.remove();}entries.length=0;const ids=stress?Array.from({length:20},(_,i)=>MOB_IDS[i%10]!):selected?[selected]:MOB_IDS;for(const id of ids){const view=createCreatureView(id)!;scene.add(view.group);const label=document.createElement('span');label.textContent=id.replaceAll('_',' ');label.title=id;label.style.cssText='position:absolute;pointer-events:none;font-size:10px;white-space:nowrap;transform:translateX(-50%);overflow:hidden;text-overflow:ellipsis;text-align:center;line-height:14px;color:#f9e9c9;text-shadow:0 1px 2px #000';stage.append(label);entries.push({id,view,label});}layout();apply();}
 function layout(){
  const width=Math.max(1,stage.clientWidth||956),height=Math.max(1,stage.clientHeight||300);const cells=labCells(entries.length,width,height);
  // Fixed pixel/world relation; fit actual projected bounds and put each model in its own cell.
  const unit=.025;cam.left=-width*unit/2;cam.right=-cam.left;cam.top=height*unit/2;cam.bottom=-cam.top;
  cam.updateProjectionMatrix();cam.updateMatrixWorld(true);cam.getWorldDirection(viewDir);const sinPitch=Math.max(.2,Math.abs(viewDir.y));renderer.setSize(width,height,false);
  for(let i=0;i<entries.length;i++){
   const e=entries[i]!,cell=cells[i]!;const geo=geometryFor(e.id);geo.computeBoundingBox();const b=geo.boundingBox!;
   // Slight three-quarter turn, so the tail and muzzle remain visible. Reserve breathing/attack margins.
   e.view.group.rotation.y=-.36;localView.makeRotationY(-.36).premultiply(cam.matrixWorldInverse);bounds.makeEmpty();
   for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){corners.set(x,y,z).applyMatrix4(localView);bounds.expandByPoint(corners);}
   const size=bounds.getSize(tmp);const scale=Math.max(.001,Math.min(cell.modelWidth*unit/(size.x+.42),cell.modelHeight*unit/(size.y+.40),small?24*unit/Math.max(.001,size.y):Infinity));
   e.view.group.scale.setScalar(scale);
   // Project origin, offset by the projected centre of the actual model (camera translation cancels).
   const midX=(bounds.min.x+bounds.max.x)/2,midY=(bounds.min.y+bounds.max.y)/2;
   const originY=new THREE.Vector3().applyMatrix4(cam.matrixWorldInverse).y;
   const originX=new THREE.Vector3().applyMatrix4(cam.matrixWorldInverse).x;
   const px=(cell.x-width/2)*unit-(midX-originX)*scale;
   const py=(height/2-(cell.y+cell.modelHeight/2+3))*unit-(midY-originY)*scale;
   e.view.group.position.set(px,0,-py/sinPitch);e.label.style.left=`${cell.x}px`;e.label.style.top=`${cell.labelY}px`;e.label.style.width=`${Math.max(1,cell.width-4)}px`;e.label.style.fontSize=cell.width<120?'10px':'11px';
  }
 }
 function apply(){for(const e of entries){e.view.setMode(mode);e.view.setState(clip);e.view.setLight(light);setCreatureSilhouette(e.view,sil);if(clip==='telegraph'){const r=recipe(e.id).telegraph,p=e.view.group.position;telegraphs.spawn({shape:r.shape,x:p.x,y:p.y,z:p.z,yaw:0,radius:r.radius,length:r.length,angle:r.angle,duration:telegraphSeconds(mode),family:mode==='family'});}}}
 button('Dungeons',()=>{location.href=location.pathname+'?moblab=1&dungeons=1';});
 button('Bosses',()=>{location.href=location.pathname+'?moblab=1&bosses=1';});
 const select=document.createElement('select');select.style.cssText='min-height:44px';for(const id of ['',...MOB_IDS]){const o=document.createElement('option');o.value=id;o.textContent=id||'All mobs';select.append(o);}select.onchange=()=>{selected=select.value as MobId|'';stress=false;build();};controls.append(select);
 for(const name of CLIPS)button(name,()=>{clip=name;for(const e of entries){e.view.setState('idle');}apply();});
 const mb=button('Family',()=>{mode=mode==='family'?'hardcore':'family';mb.textContent=mode;apply();});button('0.25×',()=>{slow=!slow;});button('Silhouette',()=>{sil=!sil;apply();});button('24 px',()=>{small=!small;layout();});button('Light',()=>{light=1-light;apply();});button('20 mobs / 10 types',()=>{stress=!stress;selected='';select.value='';build();});
 button('Copy report',()=>{const report=JSON.stringify({mode,clip,small,sil,light,stress,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,mobs:entries.map(e=>({id:e.id,triangles:creatureTriangles(e.id),bones:0}))},null,2);void navigator.clipboard?.writeText(report).catch(()=>{status.textContent=report;});});
 const observer=new ResizeObserver(layout);observer.observe(stage);build();
 function frame(now:number){const dt=Math.min(.1,Math.max(0,(now-last)/1000))*(slow?.25:1);last=now;for(const e of entries)e.view.update(dt,cam);telegraphs.update(dt);renderer.render(scene,cam);status.textContent=`${entries.length} mobs | ${renderer.info.render.triangles} tris | ${renderer.info.render.calls} calls | 0 bones | ${mode} | ${clip}`;raf=requestAnimationFrame(frame);}
 raf=requestAnimationFrame(frame);return ()=>{cancelAnimationFrame(raf);observer.disconnect();for(const e of entries)e.view.dispose();telegraphs.dispose();disposeCreatureScene(scene);ground.geometry.dispose();(ground.material as THREE.Material).dispose();renderer.dispose();root.remove();};
}
