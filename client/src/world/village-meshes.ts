import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuildStage, VillageBuildingType } from '@shared/villages/types.ts';
import type { BuildMat } from '../data/buildables';
import { buildingModel, modelKitReady, paintedMaterial, boxProject, bakeBuildColors, villageNightFactor, type BuildingModel, type PaintedId } from '../render/models.ts';

const WALL_HEX=[0xe2cfa8,0xd8b98a,0xe8d8b8,0xc9a273,0xdcc49c,0xcdb48c];
const mats=new Map<string,THREE.MeshStandardMaterial>();
const WIN=new THREE.MeshStandardMaterial({color:0x283c46,emissive:0xffc46f,emissiveIntensity:.04,roughness:.4,side:THREE.DoubleSide});
export function setFallbackVillageNight(tod:number):void { WIN.emissiveIntensity=.04+.8*villageNightFactor(tod); }
function mat(id:PaintedId,color=0xffffff){const key=`${id}:${color}`;let m=mats.get(key);if(!m){m=paintedMaterial(id,color,true);m.side=THREE.DoubleSide;mats.set(key,m);}return m;}
function uidHash(uid:string){let h=0;for(let i=0;i<uid.length;i++)h=(h*31+uid.charCodeAt(i))|0;return Math.abs(h);}
function flags(stage?:BuildStage){const s=stage??'done';return {walls:s==='walls'||s==='roof'||s==='done',roof:s==='roof'||s==='done',frame:s==='frame'};}
function mesh(g:THREE.BufferGeometry,m:THREE.Material,uid:string,stone=false){boxProject(g);bakeBuildColors(g,uid,0,stone);return new THREE.Mesh(g,m);}
function box(w:number,h:number,d:number,x:number,y:number,z:number){const b=new THREE.BoxGeometry(w,h,d);b.translate(x,y,z);return b;}
function merged(list:THREE.BufferGeometry[]){const g=mergeGeometries(list,false)!;for(const p of list)p.dispose();return g;}
function gableRoof(w:number,d:number,rise:number,uid:string){const a=w/2,b=d/2;const p=new Float32Array([
 -a,0,b,a,0,b,a,rise,0,-a,0,b,a,rise,0,-a,rise,0,
 a,0,-b,-a,0,-b,-a,rise,0,a,0,-b,-a,rise,0,a,rise,0,
 -a,0,-b,-a,0,b,-a,rise,0,a,0,b,a,0,-b,a,rise,0]);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.computeVertexNormals();return mesh(g,mat('wood_shingles'),uid);}
function facade(z:number,w:number,uid:string){const g=new THREE.Group();const door=box(.85,1.55,.08,0,.78,z);const frameList=[door,box(.12,1.7,.09,-.5,.85,z),box(.12,1.7,.09,.5,.85,z),box(1.1,.12,.09,0,1.68,z)];
 const winList:THREE.BufferGeometry[]=[];for(const x of [-w*.32,w*.32]){winList.push(box(.5,.58,.04,x,1.55,z+.02));frameList.push(box(.65,.08,.10,x,1.87,z),box(.65,.08,.10,x,1.23,z),box(.08,.64,.10,x-.30,1.55,z),box(.08,.64,.10,x+.30,1.55,z));}
 g.add(mesh(merged(frameList),mat('wood_planks'),uid),new THREE.Mesh(merged(winList),WIN));return g;}
function cottage(uid:string,stage:BuildStage|undefined,w:number,d:number,h:number,rise:number,material:BuildMat){const g=new THREE.Group();g.name='village-house';const f=flags(stage);const base=mesh(box(w+.2,.20,d+.2,0,.10,0),mat('stone_wall'),uid,true);g.add(base);
 if(f.frame){const b:THREE.BufferGeometry[]=[];for(const x of [-w*.47,w*.47])for(const z of [-d*.47,d*.47])b.push(box(.14,h,.14,x,h/2,z));for(const z of [-d*.47,d*.47])b.push(box(w,.14,.14,0,h,z));g.add(mesh(merged(b),mat('wood_planks'),uid));}
 if(f.walls){const id:PaintedId=material==='stone'?'stone_wall':material==='metal'?'metal_sheet':'plaster';g.add(mesh(box(w,h,d,0,h/2+.15,0),mat(id,WALL_HEX[uidHash(uid)%WALL_HEX.length]!),uid,id==='stone_wall'),facade(d/2+.05,w,uid));}
 if(f.roof){const r=gableRoof(w+.8,d+.9,rise,uid);r.position.y=h+.15;g.add(r);}return g;}
function hearth(uid:string){const g=new THREE.Group();const base=mesh(new THREE.CylinderGeometry(1.4,1.5,.35,8),mat('stone_wall'),uid,true);base.position.y=.18;const fire=new THREE.Mesh(new THREE.ConeGeometry(.35,.55,6),new THREE.MeshBasicMaterial({color:0xffa030,transparent:true,opacity:.9}));fire.position.y=.45;const lean=mesh(box(2.8,.12,2.2,0,0,0),mat('thatch'),uid);lean.position.set(0,2.55,-.4);lean.rotation.x=-.35;g.add(base,fire,lean);return g;}
function tower(uid:string,stage?:BuildStage){const g=new THREE.Group(),f=flags(stage);const base=mesh(new THREE.CylinderGeometry(1.55,1.75,.45,8),mat('stone_wall'),uid,true);base.position.y=.22;g.add(base);if(f.walls){const shaft=mesh(new THREE.CylinderGeometry(1.35,1.45,4.5,8),mat('stone_wall'),uid,true);shaft.position.y=2.45;g.add(shaft);}if(f.roof){const cap=mesh(new THREE.ConeGeometry(1.55,1.4,8),mat('wood_shingles'),uid);cap.position.y=5.2;g.add(cap);}return g;}
function field(uid:string){const g=new THREE.Group();g.add(mesh(box(4.2,.08,4.2,0,.04,0),mat('tilled_soil'),uid));const parts:THREE.BufferGeometry[]=[];for(const x of [-2,2])for(const z of [-2,2])parts.push(box(.12,1.1,.12,x,.55,z));g.add(mesh(merged(parts),mat('wood_planks'),uid));return g;}
function glbForType(t:VillageBuildingType,uid:string):BuildingModel|null{switch(t){case 'house':return (['house_a','house_b','house_c'] as const)[uidHash(uid)%3]!;case 'warehouse':case 'market':return 'barn';case 'hall':return 'hall';case 'workshop':case 'forge':return 'workshop';case 'tower':return 'tower';default:return null;}}
export function createNativeBuildingMesh(villageType:VillageBuildingType|undefined,uid:string,stage:BuildStage|undefined,material:BuildMat):THREE.Object3D{
 const t=villageType??'house',kind=glbForType(t,uid);
 if(kind&&flags(stage).roof&&modelKitReady()){const g=buildingModel(kind,WALL_HEX[uidHash(uid)%WALL_HEX.length]!);if(g)return g;}
 let g:THREE.Group;switch(t){case 'house':g=cottage(uid,stage,3.8,3.2,2.5,1.55,material);break;case 'warehouse':case 'market':g=cottage(uid,stage,4.8,4,2.7,1.35,material);break;case 'hall':g=cottage(uid,stage,6,4.8,3,2,material);break;case 'workshop':case 'forge':g=cottage(uid,stage,4,3.4,2.2,1.1,material);break;case 'tower':g=tower(uid,stage);break;case 'hearth':g=hearth(uid);break;case 'field':g=field(uid);break;default:g=cottage(uid,stage,2.2,2.2,2,.85,material);}
 g.userData.fallback=kind!==null&&flags(stage).roof;return g;
}
