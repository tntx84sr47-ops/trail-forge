import * as THREE from 'three';
import {frontBinding,shirtPattern} from './hero-shirt-pattern.mjs';
type Point={x:number;y:number;offset:number;tone:string;angle?:number};
type Binding={ids:number[];weights:number[]};
export function makeHeroShirtPattern(source:THREE.Mesh,color:string){
 const pattern=shirtPattern(),rest=Array.from(source.geometry.getAttribute('position').array),idx=Array.from(source.geometry.index!.array);
 const bindings:({point:Point;bind:Binding})[]=[],remap=new Map<number,number>();
 pattern.points.forEach((point:Point,i:number)=>{const bind=frontBinding(point.x,point.y,rest,idx,point.angle??0);if(bind){remap.set(i,bindings.length);bindings.push({point,bind});}});
 const indices:number[]=[];for(let i=0;i<pattern.indices.length;i+=3){const a=remap.get(pattern.indices[i]!),b=remap.get(pattern.indices[i+1]!),c=remap.get(pattern.indices[i+2]!);if(a!==undefined&&b!==undefined&&c!==undefined)indices.push(a,b,c);}
 const g=new THREE.BufferGeometry(),p=new THREE.Float32BufferAttribute(new Float32Array(bindings.length*3),3).setUsage(THREE.DynamicDrawUsage),colors=new Float32Array(bindings.length*3);
 const base=new THREE.Color(color),palette:Record<string,THREE.Color>={cloth:base.clone().multiplyScalar(.86),edge:base.clone().multiplyScalar(.65),thread:base.clone().lerp(new THREE.Color('#bba98b'),.32),button:new THREE.Color('#62452d')};
 bindings.forEach(({point},i)=>{const c=palette[point.tone]!;colors.set(c.toArray(),i*3);});
 g.setAttribute('position',p);g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.setIndex(indices);
 const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,side:THREE.DoubleSide}));mesh.name='art-hero-shirt-pattern';mesh.visible=false;mesh.receiveShadow=true;mesh.frustumCulled=false;source.add(mesh);
 const v=new THREE.Vector3(),point=new THREE.Vector3();let last='';
 function sync(){
  if(!mesh.visible)return;
  const attr=source.geometry.getAttribute('position') as THREE.BufferAttribute,key=attr.version+':'+(source.morphTargetInfluences??[]).join(',');if(key===last)return;last=key;
  for(let i=0;i<bindings.length;i++){const row=bindings[i]!;point.set(0,0,0);for(let j=0;j<3;j++){source.getVertexPosition(row.bind.ids[j]!,v);point.addScaledVector(v,row.bind.weights[j]!);}const a=row.point.angle??0;point.x+=Math.sin(a)*row.point.offset;point.z+=Math.cos(a)*row.point.offset;p.setXYZ(i,point.x,point.y,point.z);}
  p.needsUpdate=true;g.computeVertexNormals();
 }
 return {mesh,setVisible(on:boolean){mesh.visible=on&&bindings.length===pattern.points.length;if(mesh.visible)sync();},sync,metrics(){return {points:bindings.length,expected:pattern.points.length,triangles:indices.length/3};},dispose(){mesh.removeFromParent();g.dispose();mesh.material.dispose();}};
}
