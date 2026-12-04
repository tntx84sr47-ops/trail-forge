import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintedMaterial,boxProject } from './models.ts';
import {createStarterShelter} from './gfx/starter-shelter';

/** Extracted from terrain.ts. Names used by main's fire/smoke update are preserved. */
export function createCampProps(game:Game):THREE.Group{
 const g=new THREE.Group();g.name='camp-props';const cx=game.state.camp.x,cz=game.state.camp.z,y=game.heightAt(cx,cz);
 const wood=paintedMaterial('wood_planks',0xffffff,false);
 const bake=(parts:THREE.Mesh[],material:THREE.Material,project=false)=>{const geos=parts.map(m=>{m.updateMatrix();const base=m.geometry.clone();base.applyMatrix4(m.matrix);const flat=base.index?base.toNonIndexed():base;if(flat!==base)base.dispose();for(const k of Object.keys(flat.attributes))if(k!=='position'&&k!=='normal')flat.deleteAttribute(k);return flat;});const merged=mergeGeometries(geos,false)!;for(const q of geos)q.dispose();if(project)boxProject(merged,.9);const mesh=new THREE.Mesh(merged,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;};
 const tent=createStarterShelter();tent.position.set(cx,y,cz);tent.rotation.y=.35;
 const pier=new THREE.Mesh(boxProject(new THREE.BoxGeometry(2,.2,10),1.4),wood);pier.position.set(game.state.lake.x-70,game.heightAt(game.state.lake.x-70,game.state.lake.z)+.3,game.state.lake.z);pier.receiveShadow=true;
 const fire=new THREE.Group();fire.name='campfire';fire.position.set(cx+2.6,game.heightAt(cx+2.6,cz-1.4),cz-1.4);const stoneGeo=new THREE.DodecahedronGeometry(.22,0),stoneMat=paintedMaterial('stone_wall',0xe8e0d4,false);const stones:THREE.Mesh[]=[];
 for(let i=0;i<10;i++){const s=new THREE.Mesh(stoneGeo,stoneMat),a=i/10*Math.PI*2;s.position.set(Math.cos(a)*.55,.08,Math.sin(a)*.55);s.scale.setScalar(.7+i%3*.15);stones.push(s);}fire.add(bake(stones,stoneMat,true));
 const logs:THREE.Mesh[]=[];const logMat=paintedMaterial('log_wall',0x765237,false);
 for(let i=0;i<3;i++){const log=new THREE.Mesh(new THREE.CylinderGeometry(.10,.13,.84,8),logMat);log.rotation.set(Math.PI/2,0,i*Math.PI/3);log.position.y=.13+i*.07;logs.push(log);}
 fire.add(bake(logs,logMat,true));for(const log of logs)log.geometry.dispose();stoneGeo.dispose();
 const flame=new THREE.Mesh(new THREE.ConeGeometry(.28,.7,6),new THREE.MeshBasicMaterial({color:0xffa028,transparent:true,opacity:.85}));flame.position.y=.45;flame.name='flame';const glow=new THREE.PointLight(0xff9030,1.6,14,2);glow.position.y=.6;glow.castShadow=false;
 const smokeMat=new THREE.MeshBasicMaterial({color:0xc8c8c8,transparent:true,opacity:.22,depthWrite:false});for(let i=0;i<4;i++){const puff=new THREE.Mesh(new THREE.SphereGeometry(.18+i*.04,6,5),smokeMat.clone());puff.position.set(i%2*.08,.9+i*.35,0);puff.name=`smoke-${i}`;fire.add(puff);}fire.add(flame,glow);g.add(tent,pier,fire);return g;
}
