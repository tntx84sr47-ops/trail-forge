import * as THREE from 'three';
import data from '../../../../data/art-manifest/hero-connected-outfit.json';
import tailoring from '../../../../data/art-manifest/hero-outfit-tailoring.json';
import {upperGarmentCut,tailorUpperGarment} from './hero-upper-garment-cut.mjs';
import {refineUpperSilhouette,buildUpperFinish} from './hero-upper-garment-finish.mjs';
import {rebuildUpperCuffs} from './hero-upper-cuffs.mjs';
import {weldFaceNormals} from './hero-facial-performance.ts';
import {makeHeroTextiles} from './hero-textiles.ts';
import {upperMotionDelta,makeUpperMotionState,upperMotionStep} from './hero-upper-motion.mjs';
import type {HeroBodyAnchors} from './hero-fullbody-binding.ts';
/** Isolated connected upper shirt. Original body joints and hand sockets are
 * read-only. The segmented shirt remains the comparison control. */
export function mountHeroUpperGarment(body:THREE.Object3D,a:HeroBodyAnchors,color:string,build:number,contourMotion=false){
 const source=upperGarmentCut(data,tailoring);
 const bySide=(positive:boolean)=>{const l=a.arms.find(r=>(r.upper.position.x>0)===positive);if(!l)throw Error('Missing shirt arm anchor');return [l.upper,l.lower];};
 const sources=[a.torso,...bySide(true),...bySide(false)],pivots=[[0,.92,0],[.3,1.42,0],[.3,1.12,0],[-.3,1.42,0],[-.3,1.12,0]];
 const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}),textiles=makeHeroTextiles(),cache=new Map<string,THREE.BufferGeometry>();
 const motion=makeUpperMotionState();let changed=0,maxDelta=0,frames=0;
 let age=25,finished=false,cuffs=false,patternVertices=0,collarVertices=0,cuffTriangles=0;
 const base=new THREE.Color(color),palette:Record<string,THREE.Color>={placket:base.clone().multiplyScalar(.82),edge:base.clone().multiplyScalar(.62),thread:base.clone().lerp(new THREE.Color('#b8a486'),.36),button:new THREE.Color('#604127')};
 function geometry(detail:boolean){
  const key=String(detail)+':'+String(cuffs);const existing=cache.get(key);if(existing)return existing;
  const rest=tailorUpperGarment(source,build,age),silhouette=detail?refineUpperSilhouette(rest):rest,cuffShape=cuffs?rebuildUpperCuffs(silhouette):null,baseShape=cuffShape??silhouette,cut=detail?buildUpperFinish(baseShape):null,shape=cut??baseShape;
  if(cuffShape)cuffTriangles=cuffShape.newCuffTriangles;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(shape.positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(shape.uv,2));g.setIndex(shape.indices);
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(shape.skinIndices,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(shape.skinWeights,4));
  const colors=new Float32Array(shape.positions.length);for(let i=0;i<shape.shade.length;i++){const t=cut?.tone[i],c=t&&palette[t]?palette[t]!:base;colors.set([c.r*shape.shade[i],c.g*shape.shade[i],c.b*shape.shade[i]],i*3);}
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();weldFaceNormals(g,shape.sourceIds);g.computeBoundingSphere();
  if(contourMotion&&detail){
   const pos=g.getAttribute('position'),norm=g.getAttribute('normal');
   g.morphTargetsRelative=true;g.morphAttributes.position=[];g.morphAttributes.normal=[];
   changed=0;maxDelta=0;const affected=new Set<number>();
   for(let kind=0;kind<4;kind++){
    const delta=new Float32Array(pos.count*3),candidate=Float32Array.from(pos.array);
    for(let i=0;i<pos.count;i++){
     let core=0;for(let j=0;j<4;j++)if(shape.skinIndices[i*4+j]===0)core+=shape.skinWeights[i*4+j];
     const v=upperMotionDelta(pos.getX(i),pos.getY(i),pos.getZ(i),Math.min(1,Math.max(0,core)),kind);
     const len=Math.hypot(...v);if(len>0){affected.add(i);maxDelta=Math.max(maxDelta,len);}
     for(let k=0;k<3;k++){delta[i*3+k]=v[k]!;candidate[i*3+k]+=v[k]!;}
    }
    const tmp=new THREE.BufferGeometry();tmp.setIndex(g.index!.clone());tmp.setAttribute('position',new THREE.BufferAttribute(candidate,3));tmp.computeVertexNormals();weldFaceNormals(tmp,shape.sourceIds);
    const target=tmp.getAttribute('normal'),nd=new Float32Array(pos.count*3);
    for(let j=0;j<nd.length;j++)nd[j]=target.array[j]!-norm.array[j]!;
    const pa=new THREE.BufferAttribute(delta,3),na=new THREE.BufferAttribute(nd,3);pa.name=na.name='upperMotion'+kind;
    g.morphAttributes.position.push(pa);g.morphAttributes.normal.push(na);tmp.dispose();
   }
   changed=affected.size;
  }
  cache.set(key,g);
  if(cut){patternVertices=cut.patternVertices;collarVertices=cut.collarVertices;}return g;
 }
 const mesh=new THREE.SkinnedMesh(geometry(false),mat);mesh.name='art12-continuous-upper-shirt';mesh.castShadow=true;mesh.receiveShadow=true;
 const bones=pivots.map((p,i)=>{const b=new THREE.Bone();b.name=data.boneNames[i]!;b.position.fromArray(p);mesh.add(b);return b;});
 mesh.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton(bones));mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.22,0),1.05);for(const b of bones)b.matrixAutoUpdate=false;
 body.add(mesh);mesh.visible=false;const inv=new THREE.Matrix4();let maps=false;
 function sync(){if(!mesh.visible)return;body.updateWorldMatrix(true,false);inv.copy(body.matrixWorld).invert();for(let i=0;i<bones.length;i++){sources[i]!.updateWorldMatrix(true,false);bones[i]!.matrix.multiplyMatrices(inv,sources[i]!.matrixWorld);bones[i]!.matrixWorldNeedsUpdate=true;}}
 function setAge(v:number){if(v===age)return;age=v;for(const g of cache.values())g.dispose();cache.clear();mesh.geometry=geometry(finished);mesh.updateMorphTargets();}
 function setFinish(on:boolean){if(finished===on)return;finished=on;mesh.geometry=geometry(finished);mesh.updateMorphTargets();}
 function setCuffs(on:boolean){if(cuffs===on)return;cuffs=on;mesh.geometry=geometry(finished);mesh.updateMorphTargets();}
 return {sync,setAge,setFinish,setCuffs,updateMotion(dt:number,anim:string,speed:number,accel:number,contact:boolean){if(!contourMotion||!mesh.visible||!mesh.morphTargetInfluences)return;const w=upperMotionStep(motion,dt,anim,speed,accel,contact,sources[1]!.quaternion.toArray(),sources[3]!.quaternion.toArray());for(let i=0;i<4;i++)mesh.morphTargetInfluences[i]=w[i]!;frames++;},motionMetrics(){return {enabled:contourMotion,changed,maxDelta,frames,weights:[...motion.weights]};},setVisible(on:boolean){if(on&&!maps){maps=true;const t=textiles.get('linen','torso');mat.map=t.map;mat.normalMap=t.normalMap;mat.roughnessMap=t.roughnessMap;mat.roughness=1;mat.normalScale.set(.4,.4);mat.needsUpdate=true;}mesh.visible=on;if(on)sync();},metrics(){return {visible:mesh.visible,vertices:mesh.geometry.getAttribute('position').count,triangles:(mesh.geometry.index?.count??0)/3,bones:bones.length,age,finished,cuffs,cuffTriangles:cuffs?cuffTriangles:0,patternVertices:finished?patternVertices:0,collarVertices:finished?collarVertices:0};},dispose(){mesh.skeleton.dispose();for(const g of cache.values())g.dispose();cache.clear();mat.dispose();textiles.dispose();mesh.removeFromParent();}};
}
