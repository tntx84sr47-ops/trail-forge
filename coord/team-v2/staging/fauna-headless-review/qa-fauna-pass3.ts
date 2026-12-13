import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FaunaView } from './src/actors/fauna';
import { createGame } from '@shared/create-game.ts';
const game=createGame({seed:42,mapId:'moontrail',worldV:2});
const seeded=game.state.animals.filter(a=>a.kind==='deer').slice(0,2);
if(seeded.length<2) throw Error('fixture needs two existing deer');
const original=seeded.map(a=>({...a}));
const sampler=new FaunaView(), scene=new T.Scene();
scene.background=new T.Color(0xa6b6a3);
const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
render.setSize(956,440);render.outputColorSpace=T.SRGBColorSpace;
document.body.append(render.domElement);
const camera=new T.PerspectiveCamera(37,956/440,.05,100);
scene.add(new T.HemisphereLight(0xfff4df,0x37443c,2.35));
const sun=new T.DirectionalLight(0xffe7bd,2.55);sun.position.set(-5,7,6);scene.add(sun,sampler.group);
const y0=game.heightAt(original[0].x,original[0].z);
const floor=new T.Mesh(new T.PlaneGeometry(12,12),new T.MeshStandardMaterial({color:0x666e53,roughness:1}));
floor.rotation.x=-Math.PI/2; floor.position.set(original[0].x,y0,original[0].z);scene.add(floor);
function current(idx:number){return sampler.group.children[idx] as T.Group|undefined;}
function skinsOf(r:T.Object3D){
 const skins:T.SkinnedMesh[]=[]; if(r.visible)r.traverseVisible(o=>{if((o as T.SkinnedMesh).isSkinnedMesh)skins.push(o as T.SkinnedMesh)});return skins;
}
const states=original.map((a,i)=>({...a,x:original[0].x-i*3,z:original[0].z,y:i===0?y0:game.heightAt(original[0].x-3,original[0].z),yaw:0,fear:0}));
function step(n:number, distance=2, speed=0, budget=0, count=1){
 sampler.pressure=budget;
 for(let j=0;j<n;j++){
   const a=states[0]; a.z+=speed*.05; a.y=game.heightAt(a.x,a.z);
   sampler.sync(states.slice(0,count),[],[],.05,{x:a.x+distance,z:a.z});
 }
 scene.updateMatrixWorld(true);
}
function observe(){
 const r=current(0)!;const skin=skinsOf(r)[0]; const pos=r.position;
 const active=skin?.skeleton.bones.map(b=>[b.name,...b.position.toArray(),...b.quaternion.toArray()]);
 let bounds=null;
 if(skin){
   // exact posed vertices: SkinnedMesh.getVertexPosition applies skinning before machine/world transform.
   skin.skeleton.update();const p=new T.Vector3(),b=new T.Box3();
   for(let i=0;i<skin.geometry.attributes.position.count;i++) b.expandByPoint(skin.getVertexPosition(i,p).applyMatrix4(skin.matrixWorld));
   const head=skin.skeleton.bones.find(b=>b.name==='head'), hips=skin.skeleton.bones.find(b=>b.name==='pelvis');
   bounds={floorGap:b.min.y-states[0].y,height:b.max.y-b.min.y,headForward:head&&hips?head.getWorldPosition(new T.Vector3()).z-hips.getWorldPosition(new T.Vector3()).z:null, meshTriangles:skin.geometry.index?skin.geometry.index.count/3:skin.geometry.attributes.position.count/3};
 }
 return {skinCount:skinsOf(r).length,active,bounds,dir:states[0].yaw,visibleChildCount:r.children.filter(c=>c.visible).length,
 root:[pos.x,pos.y,pos.z],ids:states.map(a=>a.id),simMap:game.state.mapId,simWorld:game.state.worldV};
}
function picture(){
 const p=current(0)!.position;camera.position.set(p.x+4.5,p.y+2.12,p.z+2.85);
 camera.lookAt(p.x,p.y+.91,p.z);floor.position.y=states[0].y;floor.position.z=p.z;
 render.render(scene,camera);
 return {...render.info.render};
}
async function rabbit(path:string,clipName:string){
 const g=await new GLTFLoader().loadAsync(path);
 let mesh:T.SkinnedMesh|null=null;g.scene.traverse(o=>{if((o as T.SkinnedMesh).isSkinnedMesh)mesh=o as T.SkinnedMesh;});
 if(!mesh)throw Error('no rabbit skin');
 const m=mesh as T.SkinnedMesh;const mixer=new T.AnimationMixer(g.scene),clip=g.animations.find(c=>c.name===clipName);
 if(!clip)throw Error('missing rabbit clip');
 mixer.clipAction(clip).play();mixer.setTime(0);
 const a=m.skeleton.bones.map(b=>[...b.position.toArray(),...b.quaternion.toArray()]);
 mixer.setTime(Math.min(.27,clip.duration*.65));g.scene.updateMatrixWorld(true);
 const b=m.skeleton.bones.map(b=>[...b.position.toArray(),...b.quaternion.toArray()]);
 const mat=m.material as T.MeshStandardMaterial;
 const group=sampler.group;group.visible=false;scene.add(g.scene);
 g.scene.position.set(states[0].x,y0,states[0].z+3.8);
 camera.position.copy(g.scene.position).add(new T.Vector3(.95,.65,1.15));camera.lookAt(g.scene.position.clone().add(new T.Vector3(0,.21,0)));
 floor.position.y=y0;floor.position.z=g.scene.position.z;render.render(scene,camera);
 const material=[mat.map,mat.normalMap,mat.roughnessMap].map(t=>({loaded:!!t?.image,sizes:t?.image?[t.image.width,t.image.height]:[]}));
 const result={bones:m.skeleton.bones.length,changed:a.filter((v,i)=>v.some((x,j)=>Math.abs(x-b[i][j])>1e-6)).length,material,clips:g.animations.map(c=>c.name),calls:render.info.render.calls,
 triangles:m.geometry.index?m.geometry.index.count/3:m.geometry.attributes.position.count/3};
 return result;
}
Object.assign(window,{qa:{step,observe,picture,rabbit,
 count:()=>sampler.group.children.map(c=>skinsOf(c).length),
 loaded:()=>!!current(0)&&(current(0)!.children.some(c=>{let has=false;c.traverse(o=>{if((o as T.SkinnedMesh).isSkinnedMesh)has=true;});return has;})),
 stamp:()=>performance.now()}});
