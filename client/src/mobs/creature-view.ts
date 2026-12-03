import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createAnimalMesh} from '../actors/fauna';
import {TOUCHED,isTouched,faunaPoint,faunaEyes,touchedHeight,type TouchedId,type XYZ} from './touched-model';
import {MOB_IDS,CLIPS,recipe,telegraphSeconds,lod,type MobId,type Clip,type Mode,type Part} from './recipes';
export interface CreatureView {group:THREE.Object3D;sockets:Record<string,THREE.Object3D>;setState(s:Clip,opts?:{speed?:number}):void;setMode(m:Mode):void;setLight(level:number):void;update(dt:number,cam:THREE.Camera):void;dispose():void}
const LIMIT=64; const ZERO=new THREE.Matrix4().makeScale(0,0,0);
const VERT=`
attribute vec3 aTint; attribute vec3 aPivot; attribute vec4 aPart;
attribute vec4 iPose; attribute vec4 iVisual;
varying vec3 vTint; varying vec3 vNormal; varying vec3 vWorld; varying vec4 vVisual; varying float vHide; varying float vGlow; varying float vMist; varying vec3 vLocal; varying float vTouched;
vec2 spin(vec2 v,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*v;}
void main(){
 float t=iPose.x, state=iPose.y, limb=aPart.x, mode=aPart.y; float f=iPose.z; vec3 p=position; vec3 n=normal;
 float motion=state==1.0?.65:state==2.0||state==7.0?1.0:0.0;
 float swing=sin(t*(state==2.0||state==7.0?12.0:7.0)); float angle=0.0;
 if(limb==1.0||limb==2.0) angle=swing*motion*.65*(limb==1.0?1.0:-1.0);
 if(limb==3.0||limb==4.0) angle=-swing*motion*.45*(limb==3.0?1.0:-1.0);
 if(state==3.0 && (limb==3.0||limb==4.0||limb==6.0)) angle=-.7*f;
 if(state==4.0 && (limb==3.0||limb==4.0||limb==6.0)) angle=1.25*sin(f*3.14159);
 if(aPart.w==3.0){float bend=1.0-smoothstep(-.5,.8,position.z);p.x+=sin(t*5.0+position.z*4.0)*.10*bend;}
 if(limb==5.0){p.xz=aPivot.xz+spin(p.xz-aPivot.xz,sin(t*4.0+aPivot.z*3.0)*.24); n.xz=spin(n.xz,sin(t*4.0+aPivot.z*3.0)*.24);}
 else if(limb==3.0||limb==4.0){p.xy=aPivot.xy+spin(p.xy-aPivot.xy,angle);n.xy=spin(n.xy,angle);}
 else {p.yz=aPivot.yz+spin(p.yz-aPivot.yz,angle); n.yz=spin(n.yz,angle);}
 if(limb==7.0) p.y+=sin(t*2.5+aPivot.x*8.0)*.09;
 p.y+=sin(t*3.0)*.025+abs(swing)*motion*.045;
 if(state==3.0){p.z-=f*.12;p.y*=1.0-.12*f;}
 if(state==4.0)p.z+=sin(f*3.14159)*.28;
 if(state==5.0||state==6.0)p.y*=.88+f*.12;
 if(state==9.0){p.y*=.62;p.z+=.12;}
 vHide=(mode>0.5&&iVisual.x>0.0&&abs(mode-iVisual.x)>.1)?1.0:0.0; vGlow=aPart.z;vMist=limb==7.0&&iVisual.z>.5&&aPart.z<.5?1.0:0.0; vTint=aTint; vVisual=iVisual; vLocal=position; vTouched=aPart.w;
 vec4 world=modelMatrix*instanceMatrix*vec4(p,1.0);vWorld=world.xyz;vNormal=normalize(mat3(modelMatrix*instanceMatrix)*n);
 gl_Position=projectionMatrix*viewMatrix*world;
}`;
const FRAG=`
varying vec3 vTint; varying vec3 vNormal; varying vec3 vWorld; varying vec4 vVisual; varying float vHide; varying float vGlow; varying float vMist; varying vec3 vLocal; varying float vTouched;
float hash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
void main(){if(vHide>.5||vVisual.w<=0.0||(vMist>.5&&vTouched>0.0&&vVisual.y>=.999))discard;
 if(hash(floor(vWorld*22.0))>vVisual.w*(vMist>.5&&vVisual.x>0.0? .50*(1.0-vVisual.y*(vTouched>0.0?1.0:.8)):1.0))discard;
 vec3 c=vTint;float lit=.52+.48*max(0.0,dot(normalize(vNormal),normalize(vec3(-.5,.9,.4))));
 float haze=(.5+.5*sin(vWorld.y*7.0+vWorld.x*3.0))*vVisual.z*(1.0-vVisual.y*.8);
 if(vTouched>0.0){
  float k=1.0-vVisual.y;
  if(vTouched<1.5){c=mix(c,vec3(.52,.21,.86),k);c=c*lit+vec3(.36,.16,.66)*k;}
  else if(vMist>.5){c=mix(vec3(.20,.10,.38),vec3(.61,.39,.86),haze);c*=.7+.3*lit;}
  else {
   // Coherent local-space patches, not a screen-wide purple recolour. Fine veins ride the body.
   float pat=sin(vLocal.z*11.0+sin(vLocal.y*17.0)*1.7+vLocal.x*8.0)*.5+.5;
   float pNoise=smoothstep(.34,.86,pat)*smoothstep(.04,.42,vLocal.y);
   float veins=1.0-smoothstep(.035,.14,abs(sin(vLocal.z*18.0+sin(vLocal.x*20.0+vLocal.y*11.0))));
   c=mix(c,vec3(.23,.12,.39),k*(.16+.43*pNoise));c=c*lit+vec3(.19,.10,.34)*veins*pNoise*k*.38;
  }
 }else{c=mix(c,vec3(.31,.16,.63),haze*.48);c=c*lit+vGlow*vec3(.28,.20,.36)*(1.0-vVisual.y*.5);c=mix(c,vec3(.91,.80,.56),vVisual.y*.16);}
 if(vVisual.x<0.0)c=vec3(.018);gl_FragColor=vec4(c,1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function attrs(g:THREE.BufferGeometry,p:Part):THREE.BufferGeometry{
 const a=g.index?g.toNonIndexed():g; if(a!==g)g.dispose();a.deleteAttribute('uv');
 const count=a.getAttribute('position').count, tint=new Float32Array(count*3),pivot=new Float32Array(count*3),part=new Float32Array(count*4),c=new THREE.Color(p.color);
 for(let i=0;i<count;i++){tint.set([c.r,c.g,c.b],i*3);pivot.set(p.pivot??[p.x,p.y+p.h*.35,p.z],i*3);part.set([p.limb,p.mode,p.glow,0],i*4);}
 a.setAttribute('aTint',new THREE.BufferAttribute(tint,3));a.setAttribute('aPivot',new THREE.BufferAttribute(pivot,3));a.setAttribute('aPart',new THREE.BufferAttribute(part,4));return a;
}
function primitive(p:Part):THREE.BufferGeometry{
 const g=p.mesh?new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(p.mesh.positions,3)).setIndex(p.mesh.indices):p.shape==='oval'?new THREE.SphereGeometry(.5,8,5):p.shape==='box'?new THREE.BoxGeometry(1,1,1):new THREE.ConeGeometry(.5,1,8);
 if(p.mesh)g.computeVertexNormals();g.scale(p.w,p.h,p.d);g.rotateX(p.rx);g.rotateZ(p.rz);g.translate(p.x,p.y,p.z);return attrs(g,p);
}
const cached=new Map<MobId,THREE.BufferGeometry>();
const touchedSockets=new Map<TouchedId,Record<string,XYZ>>();
function sourceGeometry(id:TouchedId,height:number):THREE.BufferGeometry{
 // All seven use the same factory as normal wild animals. Preserve the real mesh parts and pivots.
 const src=createAnimalMesh(TOUCHED[id]);src.scale.setScalar(1);src.updateMatrixWorld(true);
 const pieces:{g:THREE.BufferGeometry;mesh:THREE.Mesh;limb:number;pivot:THREE.Vector3}[]=[];
 const box=new THREE.Box3(),v=new THREE.Vector3(),pivot=new THREE.Vector3();
 const originalsG=new Set<THREE.BufferGeometry>(),originalsM=new Set<THREE.Material>();
 const legs=(src.userData.motionLegs??[]) as THREE.Object3D[];
 const head=src.userData.motionHead as THREE.Object3D|undefined;
 const tail=src.userData.motionTail as THREE.Object3D|undefined;
 const wingL=src.userData.wingL as THREE.Object3D|undefined,wingR=src.userData.wingR as THREE.Object3D|undefined;
 src.traverse(o=>{
  if(!(o instanceof THREE.Mesh))return;
  originalsG.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])originalsM.add(m);
  if(Array.isArray(o.material))throw Error('Unsupported multi-material fauna '+id);
  let limb=0;let parent:THREE.Object3D|null=o;let joint:THREE.Object3D=o;
  while(parent&&parent!==src){const li=legs.indexOf(parent);if(li>=0){limb=(li===0||li===3)?1:2;joint=parent;break;}if(parent===head){limb=6;joint=parent;break;}if(parent===tail){limb=5;joint=parent;break;}if(parent===wingL||parent===wingR){limb=parent===wingL?3:4;joint=parent;break;}parent=parent.parent;}
  joint.getWorldPosition(pivot);const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);
  const pos=g.getAttribute('position');for(let i=0;i<pos.count;i++){const p=faunaPoint(id,pos.getX(i),pos.getY(i),pos.getZ(i));pos.setXYZ(i,...p);box.expandByPoint(v.set(...p));}
  if(id==='touched_pike'||id==='touched_eel')g.computeVertexNormals();pieces.push({g,mesh:o,limb,pivot:pivot.clone()});
 });
 const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 if(!pieces.length||!Number.isFinite(size.y)||size.y<.01)throw Error('Missing source fauna '+id);
 const scale=touchedHeight(id,height)/size.y;
 function local(p:XYZ):XYZ{const q=faunaPoint(id,...p);return [-(q[2]-center.z)*scale,(q[1]-box.min.y)*scale,(q[0]-center.x)*scale];}
 const baked:THREE.BufferGeometry[]=[];
 const sourceEye=new THREE.Color(0xd4c840);const surface=id==='touched_eel'?3:2;
 for(const {g,mesh,limb,pivot:p} of pieces){
  g.translate(-center.x,-box.min.y,-center.z);g.rotateY(-Math.PI/2);g.scale(scale,scale,scale);
  const material=mesh.material as THREE.MeshStandardMaterial;
  const a=attrs(g,{shape:'box',x:0,y:0,z:0,w:1,h:1,d:1,color:'#'+material.color.getHexString(),limb,mode:0,glow:0,rx:0,rz:0,pivot:local([p.x,p.y,p.z])});
  const tint=a.getAttribute('aTint'),tag=a.getAttribute('aPart'),vc=a.getAttribute('color');
  for(let i=0;i<tint.count;i++){
   const r=vc?.getX(i)??material.color.r,gr=vc?.getY(i)??material.color.g,b=vc?.getZ(i)??material.color.b;
   const eye=id==='touched_gator'&&Math.abs(r-sourceEye.r)+Math.abs(gr-sourceEye.g)+Math.abs(b-sourceEye.b)<.005;
   tint.setXYZ(i,r,gr,b);tag.setW(i,eye?1:surface);
  }
  for(const k of Object.keys(a.attributes))if(!['position','normal','aTint','aPivot','aPart'].includes(k))a.deleteAttribute(k);baked.push(a);
 }
 const eyes=faunaEyes(id).map(local);const eyeMid:XYZ=[(eyes[0]![0]+eyes[1]![0])*.5,(eyes[0]![1]+eyes[1]![1])*.5,(eyes[0]![2]+eyes[1]![2])*.5];
 function overlay(p:XYZ,w:number,h:number,d:number,color:string,limb:number,tag:number,anchor:XYZ=p){
  const g=new THREE.SphereGeometry(.5,6,4);g.scale(w,h,d);g.translate(...p);
  const a=attrs(g,{shape:'oval',x:p[0],y:p[1],z:p[2],w,h,d,color,limb,mode:0,glow:0,rx:0,rz:0,pivot:anchor});const attr=a.getAttribute('aPart');for(let i=0;i<attr.count;i++)attr.setW(i,tag);baked.push(a);
 }
 if(id!=='touched_gator'){const eyeSize=Math.min(.105,height*.073);const hp=head?.getWorldPosition(new THREE.Vector3());const anchor=hp?local([hp.x,hp.y,hp.z]):eyeMid;for(const p of eyes)overlay(p,eyeSize*.68,eyeSize,eyeSize, '#a78d65',head?6:0,1,anchor);}
 // Three feathered, dithered wisps, merged into the same instanced batch. No transparent sorting / extra calls.
 const back=(box.min.x-center.x)*scale;for(let i=0;i<3;i++){const t=i+1;overlay([Math.sin(t*2.3)*height*.12,Math.max(.06,height*.13)+t*.05,back-.14-t*.18],.17+t*.07,.12+t*.05,.34+t*.10,'#8662bc',7,2);}
 for(const g of originalsG)g.dispose();for(const m of originalsM)m.dispose();
 const g=mergeGeometries(baked,false);for(const p of baked)p.dispose();if(!g)throw Error('G7 source merge '+id);
 if(g.getAttribute('position').count/3>1500){g.dispose();throw Error('G7 fauna budget exceeded '+id);}
 touchedSockets.set(id,{eyes:eyeMid,mouth:[0,Math.max(.03,eyeMid[1]-height*.095),eyeMid[2]+height*.10],tail:[0,height*.2,back],weak_point:[0,height*.55,0]});
 return g;
}
export function geometryFor(id:MobId):THREE.BufferGeometry{
 const existing=cached.get(id);if(existing)return existing;const r=recipe(id);
 if(isTouched(id)){const g=sourceGeometry(id,r.height);cached.set(id,g);return g;}
 const parts=r.parts.map(primitive);const g=mergeGeometries(parts,false);for(const p of parts)p.dispose();if(!g||g.getAttribute('position').count/3>1500){g?.dispose();throw Error('G5 geometry '+id);}cached.set(id,g);return g;
}
class Batch{
 readonly mesh:THREE.InstancedMesh;readonly pose:THREE.InstancedBufferAttribute;readonly visual:THREE.InstancedBufferAttribute;readonly used=new Uint8Array(LIMIT);active=0;
 constructor(scene:THREE.Scene,id:MobId){const g=geometryFor(id).clone();this.pose=new THREE.InstancedBufferAttribute(new Float32Array(LIMIT*4),4).setUsage(THREE.DynamicDrawUsage);this.visual=new THREE.InstancedBufferAttribute(new Float32Array(LIMIT*4),4).setUsage(THREE.DynamicDrawUsage);g.setAttribute('iPose',this.pose);g.setAttribute('iVisual',this.visual);const mat=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG});this.mesh=new THREE.InstancedMesh(g,mat,LIMIT);this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.mesh.frustumCulled=false;this.mesh.count=0;this.mesh.name='g5:'+id;scene.add(this.mesh);}
 acquire():number{const slot=this.used.indexOf(0);if(slot<0)return -1;this.used[slot]=1;this.active++;this.mesh.count=Math.max(this.mesh.count,slot+1);this.mesh.visible=true;return slot;}
 release(slot:number):void{if(slot<0||!this.used[slot])return;this.used[slot]=0;this.active--;this.mesh.setMatrixAt(slot,ZERO);this.visual.setW(slot,0);this.mesh.instanceMatrix.needsUpdate=true;this.visual.needsUpdate=true;while(this.mesh.count>0&&!this.used[this.mesh.count-1])this.mesh.count--;this.mesh.visible=this.active>0;}
 write(slot:number,m:THREE.Matrix4,t:number,clip:number,p:number,mode:number,light:number,touched:number,visible:number){this.mesh.setMatrixAt(slot,m);this.pose.setXYZW(slot,t,clip,p,0);this.visual.setXYZW(slot,mode,light,touched,visible);this.mesh.instanceMatrix.needsUpdate=true;this.pose.needsUpdate=true;this.visual.needsUpdate=true;}
}
const scenes=new WeakMap<THREE.Scene,Map<MobId,Batch>>();
function getBatch(scene:THREE.Scene,id:MobId):Batch{let map=scenes.get(scene);if(!map){map=new Map();scenes.set(scene,map);}let batch=map.get(id);if(!batch){batch=new Batch(scene,id);map.set(id,batch);}return batch;}
export function disposeCreatureScene(scene:THREE.Scene):void{const map=scenes.get(scene);if(!map)return;for(const b of map.values()){scene.remove(b.mesh);b.mesh.geometry.dispose();(b.mesh.material as THREE.Material).dispose();b.mesh.dispose();}scenes.delete(scene);}
class View implements CreatureView{
 readonly group=new THREE.Group();readonly sockets:Record<string,THREE.Object3D>={};private batch:Batch|null=null;private slot=-1;private owner:THREE.Scene|null=null;private t=0;private clip:Clip='idle';private speed=1;private mode:Mode='family';private light=0;private dead=false;private silhouette=false;private cameraPos=new THREE.Vector3();private worldPos=new THREE.Vector3();private id:MobId;
 constructor(id:MobId){this.id=id;this.group.name=id;if(isTouched(id))geometryFor(id);for(const [name,p] of Object.entries(isTouched(id)?touchedSockets.get(id)??recipe(id).sockets:recipe(id).sockets)){const s=new THREE.Object3D();s.position.set(...p);this.group.add(s);this.sockets[name]=s;}}
 setState(s:Clip,opts?:{speed?:number}):void{if(s!==this.clip){this.clip=s;this.t=0;}this.speed=Math.max(.1,Math.min(3,opts?.speed??1));}
 setMode(m:Mode):void{this.mode=m;}setLight(level:number):void{this.light=Math.max(0,Math.min(1,level));}setSilhouette(on:boolean):void{this.silhouette=on;}
 update(dt:number,cam:THREE.Camera):void{if(this.dead)return;let root:THREE.Object3D=this.group;let visible=true;while(root.parent){visible=visible&&root.visible;root=root.parent;}if(!(root instanceof THREE.Scene)){this.detach();return;}if(root!==this.owner){this.detach();this.owner=root;this.batch=getBatch(root,this.id);this.slot=this.batch.acquire();}if(this.slot<0||!this.batch)return;this.group.getWorldPosition(this.worldPos);cam.getWorldPosition(this.cameraPos);const level=lod(this.worldPos.distanceTo(this.cameraPos));if(level===0)this.t+=Math.max(0,Math.min(dt,.1));const dur=this.clip==='telegraph'?telegraphSeconds(this.mode,this.speed):this.clip==='dissolve'?1:.6/this.speed;const progress=Math.min(1,this.t/dur);const fade=this.clip==='dissolve'?1-progress:1;this.batch.write(this.slot,this.group.matrixWorld,this.t*this.speed,CLIPS.indexOf(this.clip),progress,this.silhouette?-1:this.mode==='family'?1:2,this.light,this.id.startsWith('artel_')?0:1,visible&&level!==2?fade:0);}
 private detach(){this.batch?.release(this.slot);this.batch=null;this.slot=-1;this.owner=null;}
 dispose():void{if(this.dead)return;this.dead=true;this.detach();this.group.removeFromParent();}
}
export function createCreatureView(id:string):CreatureView|null{return (MOB_IDS as readonly string[]).includes(id)?new View(id as MobId):null;}
export function setCreatureSilhouette(view:CreatureView,on:boolean):void{if(view instanceof View)view.setSilhouette(on);}
export function creatureTriangles(id:MobId):number{return geometryFor(id).getAttribute('position').count/3;}
