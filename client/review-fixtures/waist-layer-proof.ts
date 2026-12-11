import * as THREE from 'three';
import data from '../../data/art-manifest/hero-connected-outfit.json';
import tailoring from '../../data/art-manifest/hero-outfit-tailoring.json';
import {mountHeroUpperGarment} from '../src/render/gfx/hero-upper-garment-binding.ts';
import {mountHeroTrousers} from '../src/render/gfx/hero-trouser-binding.ts';
import {upperGarmentCut,tailorUpperGarment} from '../src/render/gfx/hero-upper-garment-cut.mjs';
import {refineUpperSilhouette,buildUpperFinish} from '../src/render/gfx/hero-upper-garment-finish.mjs';
import {rebuildUpperCuffs} from '../src/render/gfx/hero-upper-cuffs.mjs';
import {trouserCut} from '../src/render/gfx/hero-trouser-cut.mjs';
import {connectedCuffFit} from '../src/render/gfx/hero-cuff-fit.mjs';
import {heroWaistBelt} from '../src/render/gfx/hero-fullbody-model.ts';
import {anatomicalMesh} from '../src/render/gfx/anatomy-mesh.ts';
const scene=new THREE.Scene();scene.background=new THREE.Color('#3d4146');
const body=new THREE.Group();scene.add(body);const torso=new THREE.Group();torso.position.y=.92;body.add(torso);
const arms=[1,-1].map(side=>{const upper=new THREE.Group(),lower=new THREE.Group();upper.position.set(side*.3,.5,0);lower.position.y=-.3;torso.add(upper);upper.add(lower);return {upper,lower,oldUpper:[],oldLower:[]};});
const legs=[1,-1].map(side=>{const upper=new THREE.Group(),lower=new THREE.Group();upper.position.set(side*.1,.9,0);lower.position.y=-.4;body.add(upper);upper.add(lower);return {upper,lower,oldUpper:[],oldLower:[]};});
const feet=legs.map(l=>{const pivot=new THREE.Group();pivot.position.y=-.4;l.lower.add(pivot);return {pivot,old:[]};});
const anchors={torso,oldTorso:[],arms,legs,feet};
const shirt=mountHeroUpperGarment(body,anchors,'#315d86',.5);shirt.setFinish(true);shirt.setCuffs(true);shirt.setVisible(true);
const trousers=mountHeroTrousers(body,anchors,'#514237',.5);trousers.setVisible(true);
const belt=anatomicalMesh(heroWaistBelt({skin:'#b58d75',hair:'#382820',top:'#315d86',bottom:'#514237',build:.5,female:false,age:'young'},'near'),.87);torso.add(belt);
const upper=body.getObjectByName('art12-continuous-upper-shirt') as THREE.SkinnedMesh;
const lower=body.getObjectByName('art-hero-continuous-trousers') as THREE.SkinnedMesh;
const source=upperGarmentCut(data,tailoring),finished=buildUpperFinish(rebuildUpperCuffs(refineUpperSilhouette(tailorUpperGarment(source,.5,25))));
const cut=connectedCuffFit(trouserCut(data,tailoring,.5)!);
const upperIds=new Set(source.loops.waist.ids),lowerIds=new Set(cut.waist);
function indices(ids:Set<number>,sourceIds:number[]){const found=new Set<number>();return sourceIds.flatMap((id,i)=>{if(!ids.has(id)||found.has(id))return [];found.add(id);return [i];});}
const hi=indices(upperIds,finished.sourceIds),lo=indices(lowerIds,cut.sourceIds);
if(hi.length!==38||lo.length!==38||upper.geometry.getAttribute('position').count!==finished.sourceIds.length||lower.geometry.getAttribute('position').count!==cut.sourceIds.length)throw Error('boundary mapping mismatch');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(960,640);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;document.body.append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(33,1.5,.05,20);
const hemi=new THREE.HemisphereLight('#e5efff','#8b7760',1.15),key=new THREE.DirectionalLight('#fff0df',1.65),fill=new THREE.DirectionalLight('#e8efff',.6);key.position.set(2,4,3);fill.position.set(-3,2,-2);scene.add(hemi,key,fill);
const ray=new THREE.Raycaster(),v=new THREE.Vector3(),center=new THREE.Vector3(),dir=new THREE.Vector3();
function boundary(mesh:THREE.SkinnedMesh,list:number[]){
 const rows=list.map(index=>{
  mesh.getVertexPosition(index,v);mesh.localToWorld(v);torso.worldToLocal(v);
  const x=v.x,y=v.y,z=v.z,radius=Math.hypot(x,z);
  center.set(0,y,0);torso.localToWorld(center);dir.set(x,0,z).normalize().transformDirection(torso.matrixWorld);ray.set(center,dir);
  const hit=ray.intersectObject(belt,false)[0];
  return {index,x,y,z,radius,beltRadius:hit?.distance??null,clearance:hit?hit.distance-radius:null};
 });
 const hits=rows.filter(q=>q.clearance!==null);
 return {count:rows.length,yMin:Math.min(...rows.map(q=>q.y)),yMax:Math.max(...rows.map(q=>q.y)),below:rows.filter(q=>q.y<.080-1e-6).length,above:rows.filter(q=>q.y>.121+1e-6).length,misses:rows.length-hits.length,outside:hits.filter(q=>q.clearance!<0).length,minClearance:hits.length?Math.min(...hits.map(q=>q.clearance!)):null,rows};
}
function pose(p:string){
 const k=p==='rest'?0:p==='stride-a'?1:-1;
 torso.rotation.set(.10*Math.abs(k),.14*k,.04*k);
 for(let i=0;i<2;i++){const s=i===0?1:-1;arms[i]!.upper.rotation.set(.6*s*k,0,.12*s*Math.abs(k));arms[i]!.lower.rotation.x=-.6*Math.abs(k);legs[i]!.upper.rotation.x=-.55*s*k;legs[i]!.lower.rotation.x=.5*Math.abs(k);feet[i]!.pivot.rotation.x=-.2*Math.abs(k);}
 shirt.sync();trousers.sync();scene.updateMatrixWorld(true);upper.skeleton.update();lower.skeleton.update();
}
function sample(p:string,mode:string,angle:number){
 upper.visible=lower.visible=belt.visible=true;pose(p);
 const side=belt.material.side;belt.material.side=THREE.DoubleSide;
 const u=boundary(upper,hi),l=boundary(lower,lo);belt.material.side=side;
 if(mode==='no-belt')belt.visible=false;
 if(mode==='shirt-only')lower.visible=belt.visible=false;
 if(mode==='trousers-only')upper.visible=belt.visible=false;
 if(mode==='belt-only')upper.visible=lower.visible=false;
 const at=new THREE.Vector3(0,1.02,0);camera.position.set(Math.sin(angle)*1.12,1.09,Math.cos(angle)*1.12);camera.lookAt(at);
 renderer.render(scene,camera);
 return {pose:p,mode,angle,upper:u,lower:l,visibility:[upper.visible,lower.visible,belt.visible],triangles:renderer.info.render.triangles};
}
(window as any).__waistProof={sample};sample('rest','all',Math.PI);
