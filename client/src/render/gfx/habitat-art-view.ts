/** Batched habitat preview / host adapter. Rebuild only when terrain chunk or quality changes.
 * Shares existing wind shader; no new wind simulation or shadow pass.
 */
import * as THREE from 'three';
import {applyWind} from '../wind';
import {habitatPatch,KINDS,LIMITS,type HabitatInput,type PlantKind,type HabitatPoint} from './habitat-art-data.mjs';
import {habitatPlantGeometry} from './habitat-plant-art';
import {budgetPoints} from '../habitat-budget'; // ==== LIVEOPS ==== PERF-HABITAT-BUDGET: per-quality triangle budget (docs/perf/PERF-ATTRIB-2026-12-13.md)

const WIND:Record<PlantKind,[number,number]>={bunchgrass:[.50,.16],wildflower:[.60,.12],palmetto:[.70,.075],fern:[.50,.08],sapling:[1.55,.10],deadwood:[1,0],sedge:[.60,.16],cattail:[1.5,.14],reed:[1.5,.20],scrub:[.85,.065],dunegrass:[.75,.22],lilypad:[1,0]};
export class HabitatArtView{
 readonly root=new THREE.Group();
 readonly stats={instances:0,meshes:0,triangles:0,rebuilds:0,rebuildMs:0};
 private groups=new Map<PlantKind,THREE.InstancedMesh>();
 private key='';private disposed=false;
 private readonly dummy=new THREE.Object3D();
 private readonly color=new THREE.Color();
 private readonly cap:number;constructor(cap:number=LIMITS.ultra){this.cap=cap;this.root.name='habitat-art-candidate';}
 rebuild(key:string,input:HabitatInput){
  if(this.disposed||this.key===key)return;
  // ==== LIVEOPS ==== PERF-HABITAT-BUDGET: the patch (nearest first) is trimmed to the quality's triangle budget below
  const start=performance.now(),points=budgetPoints(habitatPatch(input).slice(0,this.cap),input.quality,habitatPlantGeometry),groups=new Map<PlantKind,HabitatPoint[]>();
  for(const p of points){const list=groups.get(p.kind)??[];list.push(p);groups.set(p.kind,list);}
  for(const [kind,mesh] of this.groups){mesh.count=0;mesh.visible=groups.has(kind);}
  let total=0,calls=0,tris=0;
  for(const kind of KINDS){
   const ps=groups.get(kind);if(!ps?.length)continue;
   let mesh=this.groups.get(kind);
   if(!mesh||mesh.instanceMatrix.count<ps.length){
    if(mesh){this.root.remove(mesh);mesh.geometry.dispose();(mesh.material as THREE.Material).dispose();mesh.dispose();}
    const geo=habitatPlantGeometry(kind),mat=new THREE.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:.93,side:THREE.DoubleSide});
    const [height,amp]=WIND[kind];if(amp>0)applyWind(mat,{height,amp,grass:false});
    mesh=new THREE.InstancedMesh(geo,mat,Math.min(this.cap,Math.max(32,2**Math.ceil(Math.log2(ps.length)))));
    mesh.name='habitat:'+kind;mesh.castShadow=false;mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.groups.set(kind,mesh);this.root.add(mesh);
   }
   mesh.visible=true;mesh.count=ps.length;
   for(let i=0;i<ps.length;i++){
    const p=ps[i]!,d=this.dummy;
    d.position.set(p.x,p.y,p.z);d.rotation.set(0,p.yaw,0);
    d.scale.set(p.scale,p.scale*(.92+p.variant*.08),p.scale);d.updateMatrix();
    mesh.setMatrixAt(i,d.matrix);
    const tone=.88+p.variant*.10;this.color.setRGB(tone,tone,tone*.97);mesh.setColorAt(i,this.color);
   }
   mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   mesh.computeBoundingSphere();if(mesh.boundingSphere)mesh.boundingSphere.radius+=WIND[kind][1]*2;
   total+=ps.length;calls++;tris+=ps.length*mesh.geometry.getAttribute('position').count/3;
  }
  this.key=key;Object.assign(this.stats,{instances:total,meshes:calls,triangles:tris,rebuilds:this.stats.rebuilds+1,rebuildMs:performance.now()-start});
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.root.removeFromParent();for(const m of this.groups.values()){m.geometry.dispose();(m.material as THREE.Material).dispose();m.dispose();}this.groups.clear();this.root.clear();}
}
