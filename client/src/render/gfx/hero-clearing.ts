import * as THREE from 'three';
import {clearingLayout,clearingGroundColor,clearingCell} from './hero-clearing-study.mjs';
/** Isolated, deterministic context for character review, not a world renderer.
 * Batched vegetation, flat foot plane, no collision or streaming. */
export function makeHeroClearing(){
 const root=new THREE.Group();root.name='hero-review-clearing';root.visible=false;
 const resources:THREE.BufferGeometry[]=[],materials:THREE.Material[]=[];
 const geo=<T extends THREE.BufferGeometry>(g:T)=>{resources.push(g);return g;};
 const mat=(p:THREE.MeshStandardMaterialParameters)=>{const m=new THREE.MeshStandardMaterial(p);materials.push(m);return m;};
 const terrain=geo(new THREE.PlaneGeometry(24,24,80,80));terrain.rotateX(-Math.PI/2);
 const p=terrain.getAttribute('position'),color=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++)color.set(clearingGroundColor(p.getX(i),p.getZ(i)),i*3);
 terrain.setAttribute('color',new THREE.BufferAttribute(color,3));
 const soil=new THREE.Mesh(terrain,mat({vertexColors:true,roughness:.98}));soil.position.y=-.012;soil.receiveShadow=true;root.add(soil);
 const layout=clearingLayout(),dummy=new THREE.Object3D(),tint=new THREE.Color();
 const blade=geo(new THREE.BufferGeometry()),positions:number[]=[],indices:number[]=[];
 for(let i=0;i<3;i++){
  const a=i*Math.PI*2/3,c=Math.cos(a),s=Math.sin(a),k=positions.length/3;
  positions.push(-s*.035,0,c*.035,s*.035,0,-c*.035,c*.09-s*.016,.55,s*.09+c*.016,c*.09+s*.016,.55,s*.09-c*.016,c*.17,1,s*.17);
  indices.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
 }
 blade.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));blade.setIndex(indices);blade.computeVertexNormals();
 const grass=new THREE.InstancedMesh(blade,mat({color:'#ffffff',roughness:.94,side:THREE.DoubleSide}),layout.grass.length);
 layout.grass.forEach(([x,z,h,a,v]:number[],i:number)=>{dummy.position.set(x,0,z);dummy.rotation.set(0,a,0);dummy.scale.set(.75,h,.75);dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix);tint.set('#667440').lerp(new THREE.Color('#9c9e62'),v);grass.setColorAt(i,tint);});
 grass.instanceMatrix.needsUpdate=true;grass.receiveShadow=true;root.add(grass);
 const shrub=new THREE.InstancedMesh(geo(new THREE.IcosahedronGeometry(1,1)),mat({color:'#65754a',roughness:.95}),layout.shrubs.length);
 layout.shrubs.forEach(([x,z,h,a]:number[],i:number)=>{dummy.position.set(x,h*.45,z);dummy.rotation.set(0,a,0);dummy.scale.set(h*.85,h*.6,h*.73);dummy.updateMatrix();shrub.setMatrixAt(i,dummy.matrix);});
 root.add(shrub);
 const trunk=new THREE.InstancedMesh(geo(new THREE.CylinderGeometry(.62,1,1,7)),mat({color:'#61503b',roughness:1}),layout.trees.length);
 const crown=new THREE.InstancedMesh(geo(new THREE.IcosahedronGeometry(1,1)),mat({color:'#58683d',roughness:.95}),layout.trees.length*3);
 layout.trees.forEach(([x,z,h,r]:number[],i:number)=>{
  dummy.position.set(x,h*.40,z);dummy.rotation.set(0,0,0);dummy.scale.set(r,h*.8,r);dummy.updateMatrix();trunk.setMatrixAt(i,dummy.matrix);
  for(let j=0;j<3;j++){const a=j*Math.PI*2/3+i*.7;dummy.position.set(x+Math.cos(a)*h*.15,h*(.72+j*.085),z+Math.sin(a)*h*.15);dummy.rotation.set(0,a,0);dummy.scale.set(h*.28,h*.26,h*.24);dummy.updateMatrix();crown.setMatrixAt(i*3+j,dummy.matrix);crown.setColorAt(i*3+j,tint.set('#ffffff').multiplyScalar(.77+.10*j));}
 });root.add(trunk,crown);
 const rocks=new THREE.InstancedMesh(geo(new THREE.DodecahedronGeometry(1,0)),mat({color:'#79786d',roughness:.93}),layout.stones.length);
 layout.stones.forEach(([x,z,r,a]:number[],i:number)=>{dummy.position.set(x,r*.22,z);dummy.rotation.set(.14,a,.08);dummy.scale.set(r,r*.42,r*.75);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);});rocks.receiveShadow=true;root.add(rocks);
 for(const m of [grass,shrub,trunk,crown,rocks]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere();}
 return {root,setVisible(on:boolean){root.visible=on;},center(x:number,z:number){const c=clearingCell(x,z);root.position.set(c[0],0,c[1]);},counts:{grass:layout.grass.length,shrubs:layout.shrubs.length,trees:layout.trees.length,stones:layout.stones.length,batches:6},dispose(){root.removeFromParent();for(const g of resources)g.dispose();for(const m of materials)m.dispose();}};
}
