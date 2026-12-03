import {assetUrl} from '../ui/art';
import {dungeonSurface,lanternCrystal} from './art-e-recipes';
import * as THREE from 'three';
import {PALETTE,dungeonModules,lanternRecipe,lanternLight,propRecipe,type PropId,type DungeonId,type DungeonModule,type ModulePart,type LanternId,type LanternState,type Shape} from './dungeon-recipes';
const shapes:Shape[]=['box','cylinder','cone'];
function shapeGeometry(s:Shape):THREE.BufferGeometry{return s==='box'?new THREE.BoxGeometry(1,1,1):s==='cone'?new THREE.ConeGeometry(.5,1,8):new THREE.CylinderGeometry(.5,.5,1,8);}
// Shared 1024² painted atlas. Loaded on the first room/lantern only, not at boot.
let atlas:THREE.Texture|null=null;
function surfaces():THREE.Texture {
 if(atlas)return atlas;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d');if(ctx){ctx.fillStyle='#ffffff';ctx.fillRect(0,0,1,1);}
 const texture:THREE.Texture=new THREE.CanvasTexture(canvas);texture.generateMipmaps=false;texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearFilter;
 atlas=texture;
 // Replace the image of the shared texture in place; existing shader uniforms stay valid.
 new THREE.ImageLoader().load(assetUrl('g7/dungeon-surfaces.jpg'),image=>{
  texture.image=image;texture.needsUpdate=true;
 },undefined,()=>{ /* white texture is a safe fallback for missing assets */ });
 return texture;
}
function material():THREE.MeshStandardMaterial{
 const bytes=new Uint8Array(16*4);for(let i=0;i<16;i++){const c=PALETTE[i]!.slice(1);bytes[i*4]=parseInt(c.slice(0,2),16);bytes[i*4+1]=parseInt(c.slice(2,4),16);bytes[i*4+2]=parseInt(c.slice(4,6),16);bytes[i*4+3]=255;}
 const tex=new THREE.DataTexture(bytes,16,1);tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=tex.minFilter=THREE.NearestFilter;tex.needsUpdate=true;
 const mat=new THREE.MeshStandardMaterial({roughness:.88,metalness:.02});mat.userData.palette=tex;
 mat.onBeforeCompile=shader=>{
  THREE.Material.prototype.onBeforeCompile.call(mat,shader,undefined as never);
  shader.uniforms.g5Palette={value:tex};shader.uniforms.g7Atlas={value:surfaces()};
  shader.vertexShader=`attribute float iPalette; attribute float iSurface; varying float vG5Palette; varying float vG7Surface; varying vec3 vG7Pos; varying vec3 vG7Normal;
`+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vG5Palette=iPalette; vG7Surface=iSurface;
 vG7Pos=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vG7Normal=normal;`);
  shader.fragmentShader=`uniform sampler2D g5Palette; uniform sampler2D g7Atlas; varying float vG5Palette; varying float vG7Surface; varying vec3 vG7Pos; varying vec3 vG7Normal;
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 diffuseColor.rgb*=texture2D(g5Palette,vec2((vG5Palette+.5)/16.,.5)).rgb;
 vec3 g7n=abs(normalize(vG7Normal));
 vec2 g7uv=g7n.y>=max(g7n.x,g7n.z)?vG7Pos.xz:(g7n.x>g7n.z?vG7Pos.zy:vG7Pos.xy);
 vec2 g7tile=vec2(mod(vG7Surface,4.),3.-floor(vG7Surface/4.));
 vec3 g7paint=texture2D(g7Atlas,(g7tile+mix(vec2(.018),vec2(.982),fract(g7uv*.74)))/4.).rgb;
 diffuseColor.rgb*=mix(vec3(1.),g7paint,.62);`);
 };
 mat.customProgramCacheKey=()=> 'g7-dungeon-painted-v1';return mat;
}
export interface PlacedModule{id:string;x:number;y:number;z:number;yaw:number;}
/** One instanced mesh per primitive shape per visible room. Layout belongs to B1/W1. */
export class DungeonRoom{
 readonly group=new THREE.Group();private readonly mats:THREE.MeshStandardMaterial[]=[];private readonly meshes:THREE.InstancedMesh[]=[];
 constructor(id:DungeonId,placed:readonly PlacedModule[],extra:readonly DungeonModule[]=[]){const defs=new Map([...dungeonModules(id),...extra].map(m=>[m.id,m]));const tmp=new THREE.Object3D(),base=new THREE.Matrix4(),local=new THREE.Matrix4(),q=new THREE.Quaternion(),pos=new THREE.Vector3(),scale=new THREE.Vector3(),e=new THREE.Euler();for(const s of shapes){const all:{m:PlacedModule;p:ModulePart}[]=[];for(const m of placed){const def=defs.get(m.id);if(!def)continue;for(const p of def.parts)if(p.shape===s)all.push({m,p});}if(!all.length)continue;const geo=shapeGeometry(s);const pal=new THREE.InstancedBufferAttribute(new Float32Array(all.length),1);geo.setAttribute('iPalette',pal);const surf=new THREE.InstancedBufferAttribute(new Float32Array(all.length),1);geo.setAttribute('iSurface',surf);const mat=material(),mesh=new THREE.InstancedMesh(geo,mat,all.length);for(let i=0;i<all.length;i++){const {m,p}=all[i]!;tmp.position.set(m.x,m.y,m.z);tmp.rotation.set(0,m.yaw,0);tmp.updateMatrix();base.copy(tmp.matrix);pos.set(...p.pos);scale.set(...p.size);q.setFromEuler(e.set(...p.rotation));local.compose(pos,q,scale);base.multiply(local);mesh.setMatrixAt(i,base);pal.setX(i,p.palette);surf.setX(i,dungeonSurface(id,m.id,p));}mesh.instanceMatrix.needsUpdate=true;pal.needsUpdate=true;surf.needsUpdate=true;mesh.computeBoundingSphere();this.meshes.push(mesh);this.mats.push(mat);this.group.add(mesh);}this.group.name='g5-room:'+id;}
 setVisible(on:boolean):void{this.group.visible=on;}
 dispose():void{this.group.removeFromParent();for(const m of this.meshes){m.geometry.dispose();m.dispose();}for(const m of this.mats){(m.userData.palette as THREE.DataTexture).dispose();m.dispose();}}
}
export function createDungeonModulePreview(id:DungeonId,module:DungeonModule){return new DungeonRoom(id,[{id:module.id,x:0,y:0,z:0,yaw:0}]);}
export interface LanternView{group:THREE.Group;setState(s:LanternState):void;update(dt:number):void;light:number;radius:number;dispose():void;}
/** No PointLight here: caller feeds light and radius to common lighting system. */
export function createLantern(id:LanternId,radius=6):LanternView{const group=new THREE.Group(),mat=material(),meshes:THREE.InstancedMesh[]=[],recipe=lanternRecipe(id),tmp=new THREE.Object3D();for(const shape of shapes){const parts=recipe.filter(p=>p.shape===shape);if(!parts.length)continue;const geo=shapeGeometry(shape),attr=new THREE.InstancedBufferAttribute(new Float32Array(parts.length),1);geo.setAttribute('iPalette',attr);const surf=new THREE.InstancedBufferAttribute(new Float32Array(parts.length),1);geo.setAttribute('iSurface',surf);const mesh=new THREE.InstancedMesh(geo,mat,parts.length);for(let i=0;i<parts.length;i++){const p=parts[i]!;tmp.position.set(...p.pos);tmp.scale.set(...p.size);tmp.rotation.set(...p.rotation);tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);attr.setX(i,p.palette);surf.setX(i,p.palette===0||p.palette===1||p.palette===2||p.palette===6?(id==='forest'?2:1):p.palette===9?3:id==='heart'?7:0);}mesh.instanceMatrix.needsUpdate=true;attr.needsUpdate=true;surf.needsUpdate=true;mesh.computeBoundingSphere();meshes.push(mesh);group.add(mesh);}const crystalGeo=new THREE.OctahedronGeometry(.32,0),crystalMat=new THREE.MeshStandardMaterial({color:0xc8b9e0,emissive:0xe8c67d,emissiveIntensity:0,roughness:.4}),crystal=new THREE.Mesh(crystalGeo,crystalMat);const c=lanternCrystal(id);crystal.position.set(...c.position);crystal.scale.set(...c.size);group.add(crystal);let state:LanternState='off',t=0;const view:LanternView={group,light:0,radius,setState(s){if(s!==state){state=s;t=0;}},update(dt){t+=Math.max(0,Math.min(.1,dt));view.light=lanternLight(state,t);crystalMat.color.set(state==='murk'?0x6e5a92:0xc8b9e0);crystalMat.emissive.set(state==='murk'?0x7b5fd1:0xe8c67d);crystalMat.emissiveIntensity=state==='murk'?.18:view.light*.9;crystal.rotation.y+=dt*.35;},dispose(){group.removeFromParent();for(const m of meshes){m.geometry.dispose();m.dispose();}crystalGeo.dispose();crystalMat.dispose();(mat.userData.palette as THREE.DataTexture).dispose();mat.dispose();}};return view;}

export function createDungeonProp(id:PropId){const r=propRecipe(id),room=new DungeonRoom('moon_glade',[{id:r.id,x:0,y:0,z:0,yaw:0}],[r]);return {group:room.group,setState(value:number){const v=Math.max(0,Math.min(1,value));if(id==='moon_mirror')room.group.rotation.y=v*Math.PI*2;else if(id==='lever')room.group.rotation.z=-v*.25;else if(id==='glow_mushroom')room.group.scale.setScalar(.15+.85*v);else if(id==='moon_plate')room.group.scale.y=1-v*.15;else if(id==='rope_net')room.group.scale.y=1-v*.7;else if(id==='bait'||id==='dart')room.group.visible=v<1;},dispose(){room.dispose();}};}
