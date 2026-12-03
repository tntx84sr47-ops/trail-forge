import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createAnimalMesh} from '../actors/fauna';
import {MOB_IDS,CLIPS,recipe,telegraphSeconds,lod,type MobId,type Clip,type Mode,type Part} from './recipes';
export interface CreatureView {group:THREE.Object3D;sockets:Record<string,THREE.Object3D>;setState(s:Clip,opts?:{speed?:number}):void;setMode(m:Mode):void;setLight(level:number):void;update(dt:number,cam:THREE.Camera):void;dispose():void}
const LIMIT=64; const ZERO=new THREE.Matrix4().makeScale(0,0,0);
const VERT=`
attribute vec3 aTint; attribute vec3 aPivot; attribute vec4 aPart;
attribute vec4 iPose; attribute vec4 iVisual;
varying vec3 vTint; varying vec3 vNormal; varying vec3 vWorld; varying vec4 vVisual; varying float vHide; varying float vGlow; varying float vMist;
vec2 spin(vec2 v,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*v;}
void main(){
 float t=iPose.x, state=iPose.y, limb=aPart.x, mode=aPart.y; float f=iPose.z; vec3 p=position; vec3 n=normal;
 float motion=state==1.0?.65:state==2.0||state==7.0?1.0:0.0;
 float swing=sin(t*(state==2.0||state==7.0?12.0:7.0)); float angle=0.0;
 if(limb==1.0||limb==2.0) angle=swing*motion*.65*(limb==1.0?1.0:-1.0);
 if(limb==3.0||limb==4.0) angle=-swing*motion*.45*(limb==3.0?1.0:-1.0);
 if(state==3.0 && (limb==3.0||limb==4.0||limb==6.0)) angle=-.7*f;
 if(state==4.0 && (limb==3.0||limb==4.0||limb==6.0)) angle=1.25*sin(f*3.14159);
 if(limb==5.0){p.xz=aPivot.xz+spin(p.xz-aPivot.xz,sin(t*4.0+aPivot.z*3.0)*.24); n.xz=spin(n.xz,sin(t*4.0+aPivot.z*3.0)*.24);}
 else if(limb==3.0||limb==4.0){p.xy=aPivot.xy+spin(p.xy-aPivot.xy,angle);n.xy=spin(n.xy,angle);}
 else {p.yz=aPivot.yz+spin(p.yz-aPivot.yz,angle); n.yz=spin(n.yz,angle);}
 if(limb==7.0) p.y+=sin(t*2.5+aPivot.x*8.0)*.09;
 p.y+=sin(t*3.0)*.025+abs(swing)*motion*.045;
 if(state==3.0){p.z-=f*.12;p.y*=1.0-.12*f;}
 if(state==4.0)p.z+=sin(f*3.14159)*.28;
 if(state==5.0||state==6.0)p.y*=.88+f*.12;
 if(state==9.0){p.y*=.62;p.z+=.12;}
 vHide=(mode>0.5&&iVisual.x>0.0&&abs(mode-iVisual.x)>.1)?1.0:0.0; vGlow=aPart.z;vMist=limb==7.0&&iVisual.z>.5&&aPart.z<.5?1.0:0.0; vTint=aTint; vVisual=iVisual;
 vec4 world=modelMatrix*instanceMatrix*vec4(p,1.0);vWorld=world.xyz;vNormal=normalize(mat3(modelMatrix*instanceMatrix)*n);
 gl_Position=projectionMatrix*viewMatrix*world;
}`;
const FRAG=`
varying vec3 vTint; varying vec3 vNormal; varying vec3 vWorld; varying vec4 vVisual; varying float vHide; varying float vGlow; varying float vMist;
float hash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
void main(){if(vHide>.5||vVisual.w<=0.0)discard;
 if(hash(floor(vWorld*22.0))>vVisual.w*(vMist>.5&&vVisual.x>0.0? .50*(1.0-vVisual.y*.8):1.0))discard;
 vec3 c=vTint;float lit=.52+.48*max(0.0,dot(normalize(vNormal),normalize(vec3(-.5,.9,.4))));
 float haze=(.5+.5*sin(vWorld.y*7.0+vWorld.x*3.0))*vVisual.z*(1.0-vVisual.y*.8);
 c=mix(c,vec3(.31,.16,.63),haze*.48);c=c*lit+vGlow*vec3(.28,.20,.36)*(1.0-vVisual.y*.5);c=mix(c,vec3(.91,.80,.56),vVisual.y*.16);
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
function sourceGeometry(kind:string,height:number):THREE.BufferGeometry[]|null{
 const src=createAnimalMesh(kind);src.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(src);const h=box.max.y-box.min.y;if(!Number.isFinite(h)||h<=.01)return null;
 const pieces:THREE.BufferGeometry[]=[];let triangles=0;
 src.traverse(o=>{if(!(o instanceof THREE.Mesh)||Array.isArray(o.material))return;const mesh=o as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;const g=mesh.geometry.clone();g.applyMatrix4(mesh.matrixWorld);g.translate(-(box.min.x+box.max.x)/2,-box.min.y,-(box.min.z+box.max.z)/2);g.rotateY(-Math.PI/2);g.scale(height/h,height/h,height/h);const color=g.getAttribute('color');const p:Part={shape:'box',x:0,y:0,z:0,w:1,h:1,d:1,color:mesh.material.color?.getHexString()?'#'+mesh.material.color.getHexString():'#776483',limb:0,mode:0,glow:0,rx:0,rz:0};const a=attrs(g,p);const vertexColor=a.getAttribute('color')??color; if(vertexColor&&vertexColor.count===a.getAttribute('position').count){const tint=a.getAttribute('aTint');for(let i=0;i<tint.count;i++)tint.setXYZ(i,vertexColor.getX(i),vertexColor.getY(i),vertexColor.getZ(i));}a.deleteAttribute('color');for(const k of Object.keys(a.attributes))if(!['position','normal','aTint','aPivot','aPart'].includes(k))a.deleteAttribute(k);triangles+=a.getAttribute('position').count/3;pieces.push(a);});
 src.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();if(!Array.isArray(o.material))o.material.dispose();}});
 if(triangles>1100||!pieces.length){for(const g of pieces)g.dispose();return null;}return pieces;
}
export function geometryFor(id:MobId):THREE.BufferGeometry{
 const existing=cached.get(id);if(existing)return existing;const r=recipe(id);const reused=r.reuse?sourceGeometry(r.reuse,r.height*.8):null;
 const parts=reused?[...reused,...r.parts.filter(p=>p.glow||p.limb===5||p.limb===1||p.limb===2||p.limb===7).map(primitive)]:r.parts.map(primitive);
 let g=mergeGeometries(parts,false);for(const p of parts)p.dispose();if(!g||g.getAttribute('position').count/3>1500){g?.dispose();const fallback=r.parts.map(primitive);g=mergeGeometries(fallback,false);for(const p of fallback)p.dispose();}if(!g)throw Error('G5 geometry '+id);cached.set(id,g);return g;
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
 constructor(id:MobId){this.id=id;this.group.name=id;for(const [name,p] of Object.entries(recipe(id).sockets)){const s=new THREE.Object3D();s.position.set(...p);this.group.add(s);this.sockets[name]=s;}}
 setState(s:Clip,opts?:{speed?:number}):void{if(s!==this.clip){this.clip=s;this.t=0;}this.speed=Math.max(.1,Math.min(3,opts?.speed??1));}
 setMode(m:Mode):void{this.mode=m;}setLight(level:number):void{this.light=Math.max(0,Math.min(1,level));}setSilhouette(on:boolean):void{this.silhouette=on;}
 update(dt:number,cam:THREE.Camera):void{if(this.dead)return;let root:THREE.Object3D=this.group;let visible=true;while(root.parent){visible=visible&&root.visible;root=root.parent;}if(!(root instanceof THREE.Scene)){this.detach();return;}if(root!==this.owner){this.detach();this.owner=root;this.batch=getBatch(root,this.id);this.slot=this.batch.acquire();}if(this.slot<0||!this.batch)return;this.group.getWorldPosition(this.worldPos);cam.getWorldPosition(this.cameraPos);const level=lod(this.worldPos.distanceTo(this.cameraPos));if(level===0)this.t+=Math.max(0,Math.min(dt,.1));const dur=this.clip==='telegraph'?telegraphSeconds(this.mode,this.speed):this.clip==='dissolve'?1:.6/this.speed;const progress=Math.min(1,this.t/dur);const fade=this.clip==='dissolve'?1-progress:1;this.batch.write(this.slot,this.group.matrixWorld,this.t*this.speed,CLIPS.indexOf(this.clip),progress,this.silhouette?-1:this.mode==='family'?1:2,this.light,this.id.startsWith('artel_')?0:1,visible&&level!==2?fade:0);}
 private detach(){this.batch?.release(this.slot);this.batch=null;this.slot=-1;this.owner=null;}
 dispose():void{if(this.dead)return;this.dead=true;this.detach();this.group.removeFromParent();}
}
export function createCreatureView(id:string):CreatureView|null{return (MOB_IDS as readonly string[]).includes(id)?new View(id as MobId):null;}
export function setCreatureSilhouette(view:CreatureView,on:boolean):void{if(view instanceof View)view.setSilhouette(on);}
export function creatureTriangles(id:MobId):number{return geometryFor(id).getAttribute('position').count/3;}
