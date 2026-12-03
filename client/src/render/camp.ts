import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintedMaterial,boxProject } from './models.ts';

/** Extracted from terrain.ts. Names used by main's fire/smoke update are preserved. */
export function createCampProps(game:Game):THREE.Group{
 const g=new THREE.Group();g.name='camp-props';const cx=game.state.camp.x,cz=game.state.camp.z,y=game.heightAt(cx,cz);
 const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d')!;
 for(let i=0;i<8;i++){c.fillStyle=i%2?'#e6d3a6':'#c9a468';c.fillRect(i*16,0,16,128);}c.strokeStyle='rgba(70,45,20,.45)';c.lineWidth=2;for(let i=0;i<=8;i++){c.beginPath();c.moveTo(i*16,0);c.lineTo(i*16,128);c.stroke();}for(let j=0;j<128;j+=3){c.fillStyle=`rgba(60,40,20,${.03+(j%6)*.01})`;c.fillRect(0,j,128,1);}
 const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=4;
 const canvas=new THREE.MeshStandardMaterial({map:tex,color:0xffffff,roughness:.88,metalness:.02,side:THREE.DoubleSide});
 const endCloth=new THREE.MeshStandardMaterial({color:0xd9bf8a,roughness:.88,side:THREE.DoubleSide});const wood=paintedMaterial('wood_planks',0xffffff,false),poleMat=paintedMaterial('log_wall',0xe5c8a8,false);
 const bake=(parts:THREE.Mesh[],material:THREE.Material,project=false)=>{const geos=parts.map(m=>{m.updateMatrix();const base=m.geometry.clone();base.applyMatrix4(m.matrix);const flat=base.index?base.toNonIndexed():base;if(flat!==base)base.dispose();for(const k of Object.keys(flat.attributes))if(k!=='position'&&k!=='normal')flat.deleteAttribute(k);return flat;});const merged=mergeGeometries(geos,false)!;for(const q of geos)q.dispose();if(project)boxProject(merged,.9);const mesh=new THREE.Mesh(merged,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;};
 const tent=new THREE.Group();tent.name='camp-tent';
 const wall=(sign:number)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(3.4,2.2,8,5),canvas);m.name=sign<0?'tent-wall-l':'tent-wall-r';m.position.set(sign*1.05,1.05,0);m.rotation.z=sign*-.68;m.castShadow=m.receiveShadow=true;return m;};
 const floor=new THREE.Mesh(boxProject(new THREE.PlaneGeometry(2.2,3.1),1.2),wood);floor.rotation.x=-Math.PI/2;floor.position.set(0,.04,0);floor.name='tent-floor';
 const endGeo=new THREE.BufferGeometry();endGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1.05,0,0,1.05,0,0,0,1.95,0]),3));endGeo.computeVertexNormals();const front=new THREE.Mesh(endGeo,endCloth);front.position.set(0,.05,1.55);const back=front.clone();back.position.z=-1.55;back.rotation.y=Math.PI;
 const ridge=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,3.3,8),poleMat);ridge.rotation.x=Math.PI/2;ridge.position.set(0,1.95,0);const poleL=new THREE.Mesh(new THREE.CylinderGeometry(.035,.04,2.05,8),poleMat);const poleR=poleL.clone();poleL.position.set(-1.05,1,1.5);poleR.position.set(1.05,1,1.5);
 tent.add(wall(-1),wall(1),bake([front,back],endCloth),bake([ridge,poleL,poleR],poleMat,true),floor);tent.position.set(cx,y,cz);tent.rotation.y=.35;
 const ring=new THREE.Mesh(new THREE.RingGeometry(2.2,2.4,32),new THREE.MeshBasicMaterial({color:0xc4a15a,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(cx,y+.05,cz);
 const pier=new THREE.Mesh(boxProject(new THREE.BoxGeometry(2,.2,10),1.4),wood);pier.position.set(game.state.lake.x-70,game.heightAt(game.state.lake.x-70,game.state.lake.z)+.3,game.state.lake.z);pier.receiveShadow=true;
 const fire=new THREE.Group();fire.name='campfire';fire.position.set(cx+2.6,y,cz-1.4);const stoneGeo=new THREE.DodecahedronGeometry(.22,0),stoneMat=paintedMaterial('stone_wall',0xe8e0d4,false);const stones:THREE.Mesh[]=[];
 for(let i=0;i<5;i++){const s=new THREE.Mesh(stoneGeo,stoneMat),a=i/5*Math.PI*2;s.position.set(Math.cos(a)*.55,.08,Math.sin(a)*.55);s.scale.setScalar(.7+i%3*.15);stones.push(s);}fire.add(bake(stones,stoneMat,true));
 const flame=new THREE.Mesh(new THREE.ConeGeometry(.28,.7,6),new THREE.MeshBasicMaterial({color:0xffa028,transparent:true,opacity:.85}));flame.position.y=.45;flame.name='flame';const glow=new THREE.PointLight(0xff9030,1.6,14,2);glow.position.y=.6;glow.castShadow=false;
 const smokeMat=new THREE.MeshBasicMaterial({color:0xc8c8c8,transparent:true,opacity:.22,depthWrite:false});for(let i=0;i<4;i++){const puff=new THREE.Mesh(new THREE.SphereGeometry(.18+i*.04,6,5),smokeMat.clone());puff.position.set(i%2*.08,.9+i*.35,0);puff.name=`smoke-${i}`;fire.add(puff);}fire.add(flame,glow);g.add(tent,ring,pier,fire);return g;
}
