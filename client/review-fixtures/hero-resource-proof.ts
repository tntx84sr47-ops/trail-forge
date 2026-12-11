import * as THREE from 'three';
import {createHeroAdult,disposeRig} from '../src/actors/hero-adult.ts';
import {attachHeroArt,releaseHeroArt,syncHeroArt,heroArtStats} from '../src/actors/hero-art-live.ts';
import {setArtLite} from '../src/actors/art-lite.ts';
import {defaultHeroLook} from '../../shared/hero-look.ts';
const scene=new THREE.Scene();scene.background=new THREE.Color('#3d4146');scene.add(new THREE.HemisphereLight('#ffffff','#aaa099',2));
const key=new THREE.DirectionalLight('#fff0df',1.6);key.position.set(2,4,3);scene.add(key);
const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(640,440);renderer.setPixelRatio(1);document.body.append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(36,640/440,.05,20);camera.position.set(2.1,1.3,3.1);camera.lookAt(0,.95,0);
const look={...defaultHeroLook(),top:'long' as const};
let rig:ReturnType<typeof createHeroAdult>|null=null;let before={geometries:0,textures:0,programs:0};
const observed=new Set<string>();
function memory(){return {geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,programs:renderer.info.programs?.length??0};}
function render(){if(rig)syncHeroArt(rig,1/60);renderer.render(scene,camera);return memory();}
function active(){const s=heroArtStats;return [s.authoredActive,s.regionalHairActive,s.neckActive,s.neckRootActive,s.atlasActive,s.eyeOpticsActive,s.upperActive,s.lowerActive,s.upperMotionActive];}
function begin(){if(rig)throw Error('previous rig not disposed');setArtLite(false);before=render();rig=createHeroAdult(look);scene.add(rig.root);attachHeroArt(rig,look);return render();}
function inspect(){
 if(!rig)throw Error('no rig');
 // Capture one snapshot after actual rendering allocated bone textures.
 const rows=new Map<string,{object:any;kind:string;owners:Set<string>;disposed:number;prior:boolean;handler:()=>void}>();
 const add=(o:any,kind:string,owner:string)=>{
  if(!o||typeof o.addEventListener!=='function'||typeof o.uuid!=='string')return;
  const k=kind+':'+o.uuid;let row=rows.get(k);
  if(!row){row={object:o,kind,owners:new Set(),disposed:0,prior:observed.has(k),handler:()=>{}};const entry=row;row.handler=()=>entry.disposed++;rows.set(k,row);observed.add(k);o.addEventListener('dispose',row.handler);}
  row.owners.add(owner);
 };
 rig.root.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const name=o.name||'(unnamed mesh)';add(o.geometry,'geometry',name);
  if(o instanceof THREE.SkinnedMesh)add(o.skeleton.boneTexture,'texture',name+':boneTexture');
  for(const m of Array.isArray(o.material)?o.material:[o.material]){add(m,'material',name);for(const [k,v] of Object.entries(m)){if(v instanceof THREE.Texture)add(v,'texture',name+':'+k);}}
 });
 const mounted=memory();const current=active();const old=rig;releaseHeroArt(old);old.root.removeFromParent();disposeRig(old);rig=null;const after=render();
 const results=[...rows.values()].map(q=>{q.object.removeEventListener('dispose',q.handler);return {kind:q.kind,id:q.object.uuid,owners:[...q.owners].sort(),prior:q.prior,disposed:q.disposed};});
 return {before,mounted,after,activeBefore:current,activeAfter:active(),resources:results,stats:{authoredError:heroArtStats.authoredError,upperError:heroArtStats.upperError,lowerError:heroArtStats.lowerError,neckError:heroArtStats.neckError,atlasError:heroArtStats.atlasError}};
}
function tier(lite:boolean){if(!rig)throw Error('no rig');setArtLite(lite);return render();}
function gear(boots:boolean){if(!rig)throw Error('no rig');rig.wearGear?.(boots?{feet:'trail_boots'}:{});return render();}
function snapshot(){if(!rig)throw Error('no rig');let meshes=0;rig.root.traverse(o=>{if(o instanceof THREE.Mesh)meshes++;});return {memory:render(),active:active(),meshes,atlas:heroArtStats.atlasStatus};}
(window as any).__resourceProof={begin,tier,gear,snapshot,step:()=>({memory:render(),active:active(),atlas:heroArtStats.atlasStatus}),inspect};
render();
