import * as THREE from 'three';
import { TextureLoaderAdapter } from '../assets/loader';
import { skillEffects, type PlacedBuild, type GameState } from '@shared/index.ts';
import { FARM_CFG } from '@shared/data.ts';
import type { BuildId, BuildMat } from '../data/buildables';
import { BUILDABLES } from '../data/buildables';
import { BUILD_DRAW_DIST, BUILD_DRAW_MAX } from './lod.ts';
import { createFarImpostor, createMidBuilding, type BuildLod } from './build-lod.ts';
import { disposeLodHolder, isLodHolder, lodHolder, showLod } from './build-lod-cache.ts'; // ==== WORLD ==== W20 keep built LOD levels // WORLD W-A1: buildLodLevel → bandLevel
import { bandKeep, bandLevel } from './lod-band.ts'; // ==== WORLD ==== W-A1
import { BUILD_LOD_MID, BUILD_LOD_NEAR } from './build-lod-budget.ts'; // ==== WORLD ==== W-A1
import { WorkshopArtLive } from './workshop-art-live.ts'; // ==== LEAD ==== workshop art in the game
import { createNativeBuildingMesh, setFallbackVillageNight } from './village-meshes.ts';
import { regionalVillageMesh } from './regional-village-live.ts'; // ==== L4 ==== regional village art preview (?regionart=1)
import { loadModelKit, modelKitReady, paintedMaterial, boxProject, bakeBuildColors, setVillageNight, VILLAGE_MODEL_META, type BuildingModel, type PaintedId } from '../render/models.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { attachBuiltFire } from '../render/campfire-fx'; // ==== LIVEOPS ==== GFX-BUILT-FIRE

const mats = new Map<PaintedId,THREE.MeshStandardMaterial>();
function material(id:PaintedId){let m=mats.get(id);if(!m){m=paintedMaterial(id);mats.set(id,m);}return m;}
function materialId(id:BuildId,mat:BuildMat):PaintedId{
  if(id==='farm_plot')return 'tilled_soil';
  if(id==='furnace'||id==='campfire')return 'stone_wall';
  if(mat==='stone')return id==='foundation'||id==='stairs'?'cobblestone':'stone_wall';
  if(mat==='metal')return 'metal_sheet';
  if(id==='cabin')return 'log_wall';
  if(id==='roof')return 'wood_shingles';
  if(id==='tent')return 'thatch';
  return 'wood_planks';
}
function makeBoxes(id:BuildId,size:readonly number[],frame=false):THREE.BufferGeometry{
  const [w,h,d]=size as [number,number,number];const list:THREE.BufferGeometry[]=[];
  const box=(x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{const g=new THREE.BoxGeometry(Math.max(.01,sx),Math.max(.01,sy),Math.max(.01,sz));g.translate(x,y,z);list.push(g);};
  if(frame){const b=Math.min(.14,w/5,d/5);box(0,-h/2+.08,0,w,.16,d);for(const x of [-w/2+b/2,w/2-b/2])for(const z of [-d/2+b/2,d/2-b/2])box(x,0,z,b,h,b);for(const z of [-d/2+b/2,d/2-b/2])box(0,h/2-b/2,z,w,b,b);for(const x of [-w/2+b/2,w/2-b/2])box(x,h/2-b/2,0,b,b,d);}
  else if(id==='window') {const edge=w*.17,rail=h*.20;box(-w/2+edge/2,0,0,edge,h,d);box(w/2-edge/2,0,0,edge,h,d);box(0,-h/2+rail/2,0,w-2*edge,rail,d);box(0,h/2-rail/2,0,w-2*edge,rail,d);}
  else if(id==='stairs'){for(let i=0;i<5;i++){const top=h*(i+1)/5;box(0,-h/2+top/2,-d/2+d*(i+.5)/5,w,top,d/5);}}
  else if(id==='crate'){box(0,0,0,w*.91,h*.90,d*.91);box(0,h*.43,0,w,h*.14,d);box(0,-h*.43,0,w,h*.14,d);}
  else if(id==='workbench'||id==='workbench_2'||id==='workbench_3'){box(0,h*.38,0,w,h*.24,d);for(const x of [-w*.38,w*.38])for(const z of [-d*.35,d*.35])box(x,-h*.1,z,w*.1,h*.8,d*.12);}
  else if(id==='bed'){
    // G153: sleeping mat (Rust bag) — flat roll + thin pad, not a tall bunk
    box(0,-h*.35,0,w*.98,h*.22,d*.98);
    box(0,-h*.12,0,w*.9,h*.18,d*.88);
    const roll=new THREE.CylinderGeometry(h*.28,h*.28,d*.92,10);roll.rotateZ(Math.PI/2);roll.translate(-w*.38,h*.05,0);list.push(roll);
  }
  else if(id==='pen'){for(const x of [-w*.46,w*.46])for(const z of [-d*.46,d*.46])box(x,0,z,.12,h,.12);for(const y of [-h*.25,h*.25]){for(const z of [-d*.46,d*.46])box(0,y,z,w,.11,.10);for(const x of [-w*.46,w*.46])box(x,y,0,.10,.11,d);}}
  else if(id==='tent') {
    // G152: real A-frame with depth (roof quads + poles + floor) — not two floating slabs
    const a=w*.48,b=h*.9,th=Math.atan2(b,a),l=Math.hypot(a,b);
    for(const sign of [-1,1] as const){
      const g=new THREE.BoxGeometry(l,.06,d*.96);g.rotateZ(-sign*th);g.translate(sign*a/2,-h/2+b/2,0);list.push(g);
    }
    box(0,-h/2+.04,0,w*.94,.08,d*.95); // floor
    box(0,-h/2+b-.02,0,.07,.07,d*.98); // ridge
    for(const z of [-d*.42,d*.42]) for(const sign of [-1,1] as const){
      const p=new THREE.CylinderGeometry(.04,.05,l,8);p.rotateZ(-sign*th);p.translate(sign*a/2,-h/2+b/2,z);list.push(p);
    }
    // closed back triangle as thin slab pair
    for(const sign of [-1,1] as const){
      const e=new THREE.BoxGeometry(l*.55,.045,d*.08);e.rotateZ(-sign*th);e.translate(sign*a*.28,-h/2+b*.45,-d*.46);list.push(e);
    }
  }
  else if(id==='cabin') {
    const e=Math.min(.16,w*.08,d*.08),wh=h*.73;box(0,-h/2+.08,0,w,.16,d);
    for(const x of [-w/2+e/2,w/2-e/2])box(x,-h/2+wh/2,0,e,wh,d);
    box(0,-h/2+wh/2,-d/2+e/2,w-2*e,wh,e);
    for(const x of [-w*.34,w*.34])box(x,-h/2+wh/2,d/2-e/2,w*.32,wh,e);
    box(0,-h/2+wh-.15,d/2-e/2,w,.3,e);
    const rise=h*.22,run=w*.49,angle=Math.atan2(rise,run);
    for(const sign of [-1,1]){const g=new THREE.BoxGeometry(Math.hypot(run,rise),.07,d*.98);g.rotateZ(-sign*angle);g.translate(sign*run/2,-h/2+wh+rise/2,0);list.push(g);}
  }
  else if(id==='furnace') {
    const g=new THREE.CylinderGeometry(w*.41,w*.49,h*.82,12);g.translate(0,-h*.08,0);list.push(g);
    const cap=new THREE.CylinderGeometry(w*.24,w*.40,h*.18,12);cap.translate(0,h*.40,0);list.push(cap);
    box(0,-h*.13,d*.42,w*.48,h*.27,d*.12);
  }
  else if(id==='campfire') {
    for(let i=0;i<8;i++){const a=i*Math.PI/4,g=new THREE.BoxGeometry(w*.24,h*.55,d*.20);g.rotateY(-a);g.translate(Math.cos(a)*w*.36,-h*.20,Math.sin(a)*d*.36);list.push(g);}
    for(const a of [-.65,.65]){const g=new THREE.BoxGeometry(w*.68,h*.19,d*.15);g.rotateY(a);g.translate(0,h*.10,0);list.push(g);}
  }
  else if(id==='cart') {
    box(0,-h*.04,0,w*.94,h*.15,d*.68);for(const z of [-d*.30,d*.30])box(0,h*.20,z,w*.94,h*.38,d*.10);box(-w*.43,h*.20,0,w*.09,h*.38,d*.68);
    for(const z of [-d*.43,d*.43]){const g=new THREE.CylinderGeometry(h*.34,h*.34,d*.10,12);g.rotateX(Math.PI/2);g.translate(0,-h*.13,z);list.push(g);}
  }
  // ==== ITEMS ==== C2-4 bench attachments (plain boxes, read-only look)
  else if(id==='vice'){box(0,-h*.3,0,w*.5,h*.4,d*.9);box(-w*.28,h*.15,0,w*.16,h*.5,d*.9);box(w*.28,h*.15,0,w*.16,h*.5,d*.9);box(0,h*.42,0,w*.9,h*.1,d*.3);}
  else if(id==='grindstone'){box(0,-h*.35,0,w*.8,h*.3,d*.9);const wheel=new THREE.CylinderGeometry(h*.34,h*.34,d*.35,14);wheel.rotateX(Math.PI/2);wheel.translate(0,h*.1,0);list.push(wheel);}
  else if(id==='tanning_rack'){for(const x of [-w*.46,w*.46])box(x,0,0,w*.08,h,d*.6);box(0,h*.42,0,w,h*.08,d*.5);box(0,0,0,w*.8,h*.08,d*.3);box(0,-h*.35,0,w*.8,h*.08,d*.3);}
  else if(id==='ward_cabinet'){box(0,0,0,w*.85,h*.88,d*.88);box(0,h*.44,0,w,h*.12,d);for(const x of [-w*.32,w*.32])box(x,-h*.43,0,w*.13,h*.14,d*.8);box(w*.22,0,d*.47,w*.09,h*.09,d*.06);}
  else box(0,0,0,w,h,d);
  const g=mergeGeometries(list,false)!;for(const q of list)q.dispose();return g;
}
function playerMesh(b:PlacedBuild):THREE.Mesh {
  const def=BUILDABLES.find(x=>x.id===b.id)!;const partial=b.stage==='plan'||b.stage==='foundation'||b.stage==='frame';
  let g:THREE.BufferGeometry;
  if(b.stage==='plan'||b.stage==='foundation'){g=new THREE.BoxGeometry(def.size[0],.16,def.size[2]);g.translate(0,-def.size[1]/2+.08,0);}else g=makeBoxes(b.id,def.size,partial);
  boxProject(g);bakeBuildColors(g,b.uid,b.rot,b.mat==='stone');const m=new THREE.Mesh(g,material(partial?'wood_planks':materialId(b.id,b.mat)));m.receiveShadow=true;attachBuiltFire(m,b,partial);return m; // ==== LIVEOPS ==== GFX-BUILT-FIRE: attachBuiltFire
}
function nativeScaffold(b:PlacedBuild):THREE.Object3D {
  const def=BUILDABLES.find(x=>x.id===b.id)!;const g=new THREE.Group();
  const size=b.villageBuildingType==='hall'?[6,3,4.8]:b.villageBuildingType==='warehouse'||b.villageBuildingType==='market'?[4.8,2.7,4]:b.villageBuildingType==='tower'?[3,4.5,3]:[Math.max(3.8,def.size[0]),2.5,Math.max(3.2,def.size[2])];
  const geo=b.stage==='frame'?makeBoxes(b.id,size,true):new THREE.BoxGeometry(size[0]!, .18,size[2]!);
  boxProject(geo);bakeBuildColors(geo,b.uid,b.rot,true);const mesh=new THREE.Mesh(geo,material(b.stage==='frame'?'wood_planks':'stone_wall'));mesh.position.y=b.stage==='frame'?size[1]!/2:.09;g.add(mesh);return g;
}
export class BuildView {
  readonly group=new THREE.Group();
  readonly ghost=new THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({transparent:true,opacity:.27,color:0x7dba6a,emissive:0x7dba6a,emissiveIntensity:.22,depthWrite:false,side:THREE.DoubleSide}));
  private ghostEdges=new THREE.LineSegments(new THREE.EdgesGeometry(this.ghost.geometry),new THREE.LineBasicMaterial({color:0x7dba6a,transparent:true,opacity:.8,depthWrite:false}));
  private grid=new THREE.GridHelper(6,6,0x7dba6a,0x7dba6a);
  private ghostId:BuildId|null=null;
  private meshes=new Map<string,THREE.Object3D>();
  private workshopArt=new WorkshopArtLive(); // ==== LEAD ====
  private knownStages=new Map<string,string>();
  private seenWorld=false;
  private wardRing:THREE.Mesh;
  private wardRadius=18;
  private dustGeo=new THREE.BufferGeometry();
  private dustPositions=new Float32Array(48*3);
  private dustLife=new Float32Array(48);
  private dustVelocity=new Float32Array(48*3);
  private dust:THREE.Points;
  private dustIndex=0;
  private lastTime=0;
  private villageDecor:VillageDecor|null=null;
  private cropView:CropView|null=null;
  private decorBudget=true; private budgetAt=0;
  constructor(){
    void loadModelKit();this.ghost.visible=false;this.ghost.add(this.ghostEdges);this.ghostEdges.raycast=()=>{};this.group.add(this.ghost);this.grid.visible=false;this.grid.raycast=()=>{};this.group.add(this.grid);
    const gm=this.grid.material as THREE.LineBasicMaterial;gm.transparent=true;gm.opacity=.45;gm.depthWrite=false;
    this.wardRing=new THREE.Mesh(new THREE.RingGeometry(17.5,18,64),new THREE.MeshBasicMaterial({color:0x7dba6a,transparent:true,opacity:.35,side:THREE.DoubleSide}));this.wardRing.rotation.x=-Math.PI/2;this.wardRing.visible=false;this.group.add(this.wardRing);
    this.dustGeo.setAttribute('position',new THREE.BufferAttribute(this.dustPositions,3).setUsage(THREE.DynamicDrawUsage));this.dustGeo.setAttribute('life',new THREE.BufferAttribute(this.dustLife,1).setUsage(THREE.DynamicDrawUsage));
    const dm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},vertexShader:'attribute float life; varying float vLife; void main(){vLife=life; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=clamp(30./max(1.,-p.z),2.,12.);}',fragmentShader:'varying float vLife; void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.)*vLife*.4; if(a<.005)discard; gl_FragColor=vec4(.73,.59,.42,a);}' });this.dust=new THREE.Points(this.dustGeo,dm);this.dust.frustumCulled=false;this.dust.raycast=()=>{};this.dust.visible=false;this.group.add(this.dust);
  }
  setGhost(id:BuildId|null,x:number,y:number,z:number,rot:number,ok:boolean,mat:BuildMat){
    if(!id){this.ghost.visible=this.grid.visible=false;return;}const def=BUILDABLES.find(b=>b.id===id)!;
    if(id!==this.ghostId){this.ghost.geometry.dispose();this.ghostEdges.geometry.dispose();this.ghost.geometry=makeBoxes(id,def.size);this.ghostEdges.geometry=new THREE.EdgesGeometry(this.ghost.geometry,30);this.ghostId=id;}
    const color=ok?0x78d698:0xe17d67;this.ghost.material.color.setHex(color);this.ghost.material.emissive.setHex(color);this.ghostEdges.material.color.setHex(color);(this.grid.material as THREE.LineBasicMaterial).color.setHex(color);
    this.ghost.position.set(x,y+def.size[1]/2,z);this.ghost.rotation.y=rot;this.ghost.visible=true;this.grid.position.set(x,y+.025,z);this.grid.scale.setScalar(def.snap||1);this.grid.visible=true;void mat;
  }
  private drop(id:string,m:THREE.Object3D){this.workshopArt.release(id); /* ==== LEAD ==== */this.group.remove(m);if(isLodHolder(m))disposeLodHolder(m);/* ==== WORLD ==== W20 */else if(!m.userData.sharedGeometry)m.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh)mesh.geometry?.dispose();});this.meshes.delete(id);}
  private puff(b:PlacedBuild){for(let j=0;j<12;j++){const i=this.dustIndex++%48,k=i*3,a=j*Math.PI*2/12;this.dustPositions[k]=b.x+Math.cos(a)*.3;this.dustPositions[k+1]=b.y+.18;this.dustPositions[k+2]=b.z+Math.sin(a)*.3;this.dustVelocity[k]=Math.cos(a)*1.2;this.dustVelocity[k+1]=.5+j*.03;this.dustVelocity[k+2]=Math.sin(a)*1.2;this.dustLife[i]=1;}}
  private tickDust(dt:number){let active=false;for(let i=0;i<48;i++){if(this.dustLife[i]!<=0)continue;const k=i*3;this.dustLife[i]=Math.max(0,this.dustLife[i]!-dt*2.3);for(let j=0;j<3;j++)this.dustPositions[k+j]=this.dustPositions[k+j]!+this.dustVelocity[k+j]!*dt;active=active||this.dustLife[i]!>0;}this.dust.visible=active;if(active){this.dustGeo.attributes.position!.needsUpdate=true;this.dustGeo.attributes.life!.needsUpdate=true;}}
  sync(builds:PlacedBuild[],wardOn:boolean,camp:{x:number;y:number;z:number},radius:number,focus?:{x:number;z:number},state?:GameState,heightAt?:(x:number,z:number)=>number,previousCalls=0){
    const now=performance.now()/1000,dt=this.lastTime?Math.min(.1,Math.max(0,now-this.lastTime)):0;this.lastTime=now;
    const fx=focus?.x??camp.x,fz=focus?.z??camp.z;
    const near=bandKeep(builds.map(b=>({b,id:b.uid,d:Math.hypot(b.x-fx,b.z-fz)})),new Set(this.meshes.keys()),BUILD_DRAW_DIST,BUILD_DRAW_MAX);const keep=new Set(near.map(x=>x.b.uid)); // ==== WORLD ==== W-A1 sticky draw set (no strobe at 160 m / rank 28)
    const liveIds=new Set(builds.map(b=>b.uid));for(const id of this.knownStages.keys())if(!liveIds.has(id))this.knownStages.delete(id);
    for(const {b,d} of near){
      const stage=b.stage??'done';const prev=this.knownStages.get(b.uid);const changed=this.seenWorld&&prev!==stage;
      const lod=bandLevel(this.meshes.get(b.uid)?.userData.lod as number|undefined,d,[BUILD_LOD_NEAR,BUILD_LOD_MID]) as BuildLod; // ==== WORLD ==== W-A1 LOD hysteresis ±12 % (was buildLodLevel(d))
      let m=this.meshes.get(b.uid);
      // G166: rebuild when stage/mat/kit OR LOD band changes (full ↔ mid ↔ far)
      // ==== WORLD ==== W20 (P0 S-d4892d5): rebuild only when the building changes; a LOD band switch shows a kept level
      if(m&&(m.userData.stage!==b.stage||m.userData.mat!==b.mat||(m.userData.fallback&&modelKitReady()))){this.drop(b.uid,m);m=undefined;}
      if(!m){m=lodHolder();m.userData.stage=b.stage;m.userData.mat=b.mat;if(changed){m.userData.g3Born=now;this.puff(b);}this.meshes.set(b.uid,m);this.group.add(m);}
      if(showLod(m,lod,()=>{const partial=stage==='plan'||stage==='foundation'||stage==='frame';const o=lod===2?createFarImpostor(b):lod===1?createMidBuilding(b):b.native&&b.villageBuildingType?(partial?nativeScaffold(b):(regionalVillageMesh(b)??createNativeBuildingMesh(b.villageBuildingType,b.uid,b.stage,b.mat)))/* ==== L4 ==== ?regionart=1 */:playerMesh(b);o.traverse(q=>{const mesh=q as THREE.Mesh;if(mesh.isMesh)mesh.receiveShadow=true;});return o;}))m.userData.g3NearShadow=undefined; // ==== WORLD ==== W20 end
      const shadows=lod===0&&d<24;if(m.userData.g3NearShadow!==shadows){m.userData.g3NearShadow=shadows;m.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh)mesh.castShadow=shadows;});}
      const def=BUILDABLES.find(x=>x.id===b.id)!;const lift=(lod>0||(b.native&&b.villageBuildingType))?0:def.size[1]/2;
      const born=m.userData.g3Born as number|undefined;const q=born===undefined?1:Math.min(1,(now-born)/.28);const bounce=q<1?Math.sin(q*Math.PI)*.10:0;
      m.position.set(b.x,b.y+lift+bounce,b.z);m.rotation.y=b.rot+(b.id==='door'&&b.open?Math.PI/2:0);m.visible=true;
    }
    for(const [id,m] of this.meshes)if(!keep.has(id))this.drop(id,m);
    this.workshopArt.sync(near,this.meshes,state,previousCalls); // ==== LEAD ==== workshop art layer
    for(const b of builds)this.knownStages.set(b.uid,b.stage??'done');this.seenWorld=true;
    this.wardRing.visible=wardOn&&radius>.4;this.wardRing.position.set(camp.x,camp.y+.08,camp.z);if(radius!==this.wardRadius&&radius>.4){this.wardRadius=radius;this.wardRing.geometry.dispose();this.wardRing.geometry=new THREE.RingGeometry(radius-.4,radius,64);}this.tickDust(dt);
    if(state&&heightAt){
      setVillageNight(state.timeOfDay);setFallbackVillageNight(state.timeOfDay);
      if(!this.villageDecor)this.villageDecor=new VillageDecor(this.group);
      if(!this.cropView)this.cropView=new CropView(this.group);
      if(previousCalls>=145){this.decorBudget=false;this.budgetAt=now+3;}
      else if(previousCalls<=125&&now>=this.budgetAt)this.decorBudget=true;
      this.villageDecor.sync(near,this.meshes,state,now,heightAt,this.decorBudget);
      this.cropView.sync(state,fx,fz,now,heightAt);
    }
  }
}

/** Decorative instances only, independent of collision and game state. */
class VillageDecor {
  private pools:THREE.InstancedMesh[]=[];
  private dummy=new THREE.Object3D();
  private key='';
  private smokeGeo=new THREE.BufferGeometry();
  private smokePositions=new Float32Array(36*3);
  private smokeLife=new Float32Array(36);
  private smoke:THREE.Points;
  private chimneys:Array<{x:number;y:number;z:number;seed:number}>=[];
  constructor(parent:THREE.Group){
    const barrel=new THREE.CylinderGeometry(.32,.28,.65,10);barrel.translate(0,.325,0);
    const crate=new THREE.BoxGeometry(.60,.55,.60);crate.translate(0,.275,0);
    const fenceParts:THREE.BufferGeometry[]=[];
    for(const x of [-.8,.8]){const g=new THREE.BoxGeometry(.10,1.0,.12);g.translate(x,.5,0);fenceParts.push(g);}
    for(const y of [.35,.75]){const g=new THREE.BoxGeometry(1.75,.10,.08);g.translate(0,y,0);fenceParts.push(g);}
    const fence=mergeGeometries(fenceParts,false)!;for(const g of fenceParts)g.dispose();
    const lanternPole=new THREE.BoxGeometry(.13,1.75,.13);lanternPole.translate(0,.875,0);
    const lanternGlass=new THREE.BoxGeometry(.25,.28,.25);lanternGlass.translate(0,1.62,0);
    const lampMat=new THREE.MeshStandardMaterial({color:0xc7a76c,emissive:0xffb64e,emissiveIntensity:.1,roughness:.5});
    for(const g of [barrel,crate,fence,lanternPole]){boxProject(g,1.0);bakeBuildColors(g,'village-prop');this.pools.push(new THREE.InstancedMesh(g,material('wood_planks'),6));}
    this.pools.push(new THREE.InstancedMesh(lanternGlass,lampMat,6));
    for(const p of this.pools){p.count=0;p.frustumCulled=false;p.castShadow=false;p.receiveShadow=true;p.raycast=()=>{};parent.add(p);}
    this.smokeGeo.setAttribute('position',new THREE.BufferAttribute(this.smokePositions,3).setUsage(THREE.DynamicDrawUsage));this.smokeGeo.setAttribute('life',new THREE.BufferAttribute(this.smokeLife,1).setUsage(THREE.DynamicDrawUsage));
    this.smoke=new THREE.Points(this.smokeGeo,new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'attribute float life; varying float vLife; void main(){vLife=life;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp((10.+life*16.)*12./max(1.,-p.z),2.,28.);}',fragmentShader:'varying float vLife; void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.)*sin(vLife*3.14159)*.23; if(a<.005)discard;gl_FragColor=vec4(.76,.73,.68,a);}' }));this.smoke.frustumCulled=false;this.smoke.raycast=()=>{};this.smoke.visible=false;parent.add(this.smoke);
  }
  sync(near:ReadonlyArray<{b:PlacedBuild;d:number}>,meshes:Map<string,THREE.Object3D>,state:GameState,now:number,heightAt:(x:number,z:number)=>number,enabled:boolean){
    const chosen=enabled?near.filter(({b})=>b.native&&(b.stage??'done')==='done'&&!!meshes.get(b.uid)?.userData.g3Model).slice(0,state.batterySaver||state.quality==='low'?3:6):[];
    const key=chosen.map(({b})=>`${b.uid}:${b.x}:${b.y}:${b.z}:${b.rot}:${meshes.get(b.uid)?.userData.g3Model}`).join('|');
    if(key!==this.key){this.key=key;this.chimneys.length=0;let n=0;
      for(const {b} of chosen){const name=meshes.get(b.uid)?.userData.g3Model as BuildingModel;const meta=VILLAGE_MODEL_META[name];const co=Math.cos(b.rot),si=Math.sin(b.rot);
        const place=(pool:number,lx:number,lz:number)=>{const x=b.x+co*lx+si*lz,z=b.z-si*lx+co*lz;this.dummy.position.set(x,heightAt(x,z),z);this.dummy.rotation.set(0,b.rot,0);this.dummy.scale.setScalar(1);this.dummy.updateMatrix();this.pools[pool]!.setMatrixAt(n,this.dummy.matrix);};
        place(0,meta.w/2+.65,-meta.d*.24);place(1,-meta.w/2-.65,-meta.d*.30);place(2,0,-meta.d/2-1.0);place(3,meta.w/2+.60,meta.d/2+.50);place(4,meta.w/2+.60,meta.d/2+.50);
        if(meta.chimney){const [x,y,z]=meta.chimney;this.chimneys.push({x:b.x+co*x+si*z,y:b.y+y,z:b.z-si*x+co*z,seed:n*.173});}n++;
      }
      for(const p of this.pools){p.count=n;p.instanceMatrix.needsUpdate=true;}
    }
    (this.pools[4]!.material as THREE.MeshStandardMaterial).emissiveIntensity=state.timeOfDay<.23||state.timeOfDay>.77?.85:.06;
    let k=0;
    if(!state.batterySaver&&state.quality!=='low')for(const ch of this.chimneys)for(let j=0;j<6;j++){
      const t=(now*.33+j/6+ch.seed)%1,i=k*3;this.smokePositions[i]=ch.x+t*.5*state.wind;this.smokePositions[i+1]=ch.y+t*2.4;this.smokePositions[i+2]=ch.z+Math.sin(t*5+ch.seed)*.12;this.smokeLife[k]=t;k++;
    }
    this.smoke.visible=k>0;this.smokeGeo.setDrawRange(0,k);if(k){this.smokeGeo.attributes.position!.needsUpdate=true;this.smokeGeo.attributes.life!.needsUpdate=true;}
  }
}
/** Game is authoritative; readiness, not a local animation timer, selects ripe. */
export function cropStage(remaining:number,duration:number,ready:boolean):0|1|2|3 {
  if(ready)return 3;const progress=1-THREE.MathUtils.clamp(remaining/Math.max(.01,duration),0,1);return progress<1/3?0:progress<2/3?1:2;
}
class CropView {
  private beds:THREE.InstancedMesh;
  private sprites:THREE.InstancedMesh[]=[];
  private dummy=new THREE.Object3D();
  private next=0;
  private durations=new Map<string,{duration:number;last:number;ready:boolean}>();
  constructor(parent:THREE.Group){
    const geo=new THREE.BoxGeometry(1.82,.09,1.82);geo.translate(0,.045,0);boxProject(geo,.9);bakeBuildColors(geo,'farm');this.beds=new THREE.InstancedMesh(geo,material('tilled_soil'),12);this.beds.count=0;this.beds.frustumCulled=false;this.beds.raycast=()=>{};parent.add(this.beds);
    const loader=new TextureLoaderAdapter();
    for(let s=0;s<4;s++){
      const tex=loader.load(`./assets/painted/crops/fiber_stage_${s}.png`);tex.colorSpace=THREE.SRGBColorSpace;
      let g:THREE.BufferGeometry;
      if(s===0){g=new THREE.PlaneGeometry(1.5,1.5);g.rotateX(-Math.PI/2);g.translate(0,.12,0);}
      else {const a=new THREE.PlaneGeometry(1.55,1.17);const uv=a.attributes.uv!;for(let i=0;i<uv.count;i++)uv.setY(i,.24+.76*uv.getY(i));a.translate(0,.12+1.17/2,0);const b=a.clone();b.rotateY(Math.PI/2);g=mergeGeometries([a,b],false)!;a.dispose();b.dispose();}
      const m=new THREE.MeshStandardMaterial({map:tex,alphaTest:.38,side:THREE.DoubleSide,roughness:.95,depthWrite:true});const inst=new THREE.InstancedMesh(g,m,12);inst.count=0;inst.frustumCulled=false;inst.raycast=()=>{};inst.castShadow=false;parent.add(inst);this.sprites.push(inst);
    }
  }
  sync(state:GameState,fx:number,fz:number,now:number,heightAt:(x:number,z:number)=>number){
    if(now<this.next)return;this.next=now+.25;const active=new Set(state.farms.map(f=>f.id));for(const k of this.durations.keys())if(!active.has(k))this.durations.delete(k);
    const total=FARM_CFG.growSeconds*(1-skillEffects(state).farmCut);
    for(const f of state.farms){let d=this.durations.get(f.id);if(!d||(d.ready&&!f.ready)||f.growT>d.last+.5){d={duration:Math.max(total,f.growT),last:f.growT,ready:f.ready};this.durations.set(f.id,d);}d.last=f.growT;d.ready=f.ready;}
    const near=state.farms.map(f=>({f,d:Math.hypot(f.x-fx,f.z-fz)})).filter(x=>x.d<50).sort((a,b)=>a.d-b.d).slice(0,state.batterySaver?6:12);
    const counts=[0,0,0,0];let n=0;
    for(const {f} of near){const st=cropStage(f.growT,this.durations.get(f.id)!.duration,f.ready);this.dummy.position.set(f.x,heightAt(f.x,f.z)+.025,f.z);this.dummy.rotation.set(0,0,0);this.dummy.scale.setScalar(1);this.dummy.updateMatrix();this.beds.setMatrixAt(n++,this.dummy.matrix);const index=counts[st]!;this.sprites[st]!.setMatrixAt(index,this.dummy.matrix);counts[st]=index+1;}
    this.beds.count=n;this.beds.instanceMatrix.needsUpdate=true;for(let i=0;i<4;i++){this.sprites[i]!.count=counts[i]!;this.sprites[i]!.instanceMatrix.needsUpdate=true;}
  }
}
