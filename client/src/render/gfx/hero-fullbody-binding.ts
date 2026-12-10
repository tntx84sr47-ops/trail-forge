import * as THREE from 'three';
import {anatomicalMesh} from './anatomy-mesh.ts';
import {heroClothedLimb,heroJointWeight,HERO_JOINT_Y,heroTunic,heroPelvis,heroWaistBelt,heroNeck,heroBoot,heroBootSole,heroLeatherBoot,heroLeatherSole,type HeroLimb} from './hero-fullbody-model.ts';
import type {HumanSculpt} from './human-anatomy-model.ts';
import {GarmentMorphArt,morph} from './actor-morph-art.ts';
import {neckWarp,breathingWarp} from './hero-body-life.mjs';
import {neckBridge,matchNeckNormals} from './hero-neck-bridge.mjs';
import {skinToneRatios,bridgeEdgeColors} from './hero-neck-calibration.mjs';
import {HeroArticulatedHand} from './hero-articulated-hand.ts';
import {makeHeroTextiles} from './hero-textiles.ts';
import {makeGarmentConstruction} from './hero-garment-detail.ts';
import {foldWeights,jointFold} from './hero-joint-folds.mjs';
import {ageBodyWeights,ageBodyWarp} from './hero-age-body.mjs';
import {shoulderWeights,shoulderAnchorQuaternion} from './hero-shoulder-anchor.mjs';
import {shoulderLift,clavicleWarp} from './hero-clavicle-study.mjs';
import {postureWarp,makePostureState,postureStep} from './hero-posture-study.mjs';
import {makeHeroShirtPattern} from './hero-shirt-pattern-binding.ts';
import {makeHeroBootFinish} from './hero-boot-finish.ts';
import {cuffWeight,segmentedCuffPoint} from './hero-cuff-fit.mjs';
/** Existing animation pivots are authoritative. Internal bones copy the
 * actual child-joint quaternion, preserving IK and tools/gear transforms. */
export class HeroWeightedLimb {
 readonly mesh:THREE.SkinnedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
 private readonly lower=new THREE.Bone();
 private readonly source:THREE.Object3D;
 private readonly anchor=new THREE.Bone();private readonly shoulderSource:THREE.Object3D|null;private anchored=true;private readonly footSource:THREE.Object3D|null;private cuffOn=false;private cuffIndex=-1;private baseWeights:Float32Array|null=null;private cuffWeights:Float32Array|null=null;
 private readonly foldIndices:number[];private folds=false;private amount=0;private lastQ='';private lastShoulder='';private syncCount=0;
 constructor(kind:HeroLimb,o:HumanSculpt,source:THREE.Object3D,detail:'near'|'mid'='near',roundedSide=0,foot:THREE.Object3D|null=null){
   this.source=source;this.footSource=kind==='leg'?foot:null;this.shoulderSource=roundedSide?source.parent:null;
   const m=anatomicalMesh(heroClothedLimb(o,kind,detail,roundedSide),.85,'linen',detail),g=m.geometry,p=g.getAttribute('position');
   const ids=new Uint16Array(p.count*4),weights=new Float32Array(p.count*4);
   for(let i=0;i<p.count;i++){const w=heroJointWeight(p.getY(i),kind),q=shoulderWeights(p.getY(i),w,!!roundedSide);ids[i*4+1]=1;ids[i*4+2]=2;weights.set(q,i*4);}
   g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
   const upper=new THREE.Bone();this.lower.position.y=HERO_JOINT_Y[kind];upper.add(this.lower);
   if(this.footSource){this.anchor.position.y=-.4;this.lower.add(this.anchor);this.baseWeights=weights.slice();this.cuffWeights=weights.slice();for(let i=0;i<p.count;i++){const q=cuffWeight(p.getY(i)),w=weights[i*4+1]!;this.cuffWeights[i*4+1]=w*(1-q);this.cuffWeights[i*4+2]=w*q;}}else upper.add(this.anchor);
   this.mesh=new THREE.SkinnedMesh(g,m.material);this.mesh.name='art-hero-weighted-'+kind;this.mesh.add(upper);
   this.mesh.updateMatrixWorld(true);this.mesh.bind(new THREE.Skeleton([upper,this.lower,this.anchor]));
   this.mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,-.3,0),1.05);
   this.mesh.castShadow=true;this.mesh.receiveShadow=true;
   this.foldIndices=[1,-1].map(side=>morph(this.mesh,'artJointFold'+side,(x,y,z)=>jointFold(kind,side,x,y,z),true));
   if(this.footSource)this.cuffIndex=morph(this.mesh,'artCuffFit',(x,y,z)=>segmentedCuffPoint(x,y,z),true);
 }
 sync(force=false){if(!force&&!this.mesh.visible)return;const key=this.source.quaternion.toArray().join(',');if(force||key!==this.lastQ){this.lastQ=key;this.lower.quaternion.copy(this.source.quaternion);this.applyFolds();this.syncCount++;}this.syncAnchor();}
 metrics(){return this.syncCount;}
 private syncAnchor(){if(this.footSource){const key=this.cuffOn?this.footSource.quaternion.toArray().join(','):'off';if(key!==this.lastShoulder){this.lastShoulder=key;if(this.cuffOn)this.anchor.quaternion.copy(this.footSource.quaternion);else this.anchor.quaternion.identity();}return;}const key=this.anchored&&this.shoulderSource?this.shoulderSource.quaternion.toArray().join(','):'off';if(key===this.lastShoulder)return;this.lastShoulder=key;if(this.anchored&&this.shoulderSource)this.anchor.quaternion.fromArray(shoulderAnchorQuaternion(this.shoulderSource.quaternion.toArray()));else this.anchor.quaternion.identity();}
 setAnchor(on:boolean){this.anchored=on;this.syncAnchor();}
 setCuffFit(on:boolean){if(!this.footSource||this.cuffIndex<0||this.cuffOn===on)return;this.cuffOn=on;const w=this.mesh.geometry.getAttribute('skinWeight');(w.array as Float32Array).set((on?this.cuffWeights:this.baseWeights)!);w.needsUpdate=true;const m=this.mesh.morphTargetInfluences;if(m)m[this.cuffIndex]=on?1:0;this.syncAnchor();}
 private applyFolds(){const w=foldWeights(this.source.quaternion.toArray());this.amount=Math.max(...w);const influences=this.mesh.morphTargetInfluences;if(influences)for(let i=0;i<2;i++)influences[this.foldIndices[i]!]=this.folds?w[i]!:0;}
 setFolds(on:boolean){this.folds=on;this.applyFolds();}
 foldAmount(){return this.mesh.visible?this.amount:0;}
 dispose(){this.mesh.skeleton.dispose();this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.removeFromParent();}
}
interface LimbAnchors{upper:THREE.Object3D;lower:THREE.Object3D;oldUpper:readonly THREE.Object3D[];oldLower:readonly THREE.Object3D[]}
export interface HeroBodyAnchors{torso:THREE.Object3D;oldTorso:readonly THREE.Object3D[];arms:readonly LimbAnchors[];legs:readonly LimbAnchors[];feet?:readonly {pivot:THREE.Object3D;old:readonly THREE.Object3D[]}[];shoeColor?:string}
/** Only the adult full-length clothing pilot. Explicit old mesh refs, never
 * touches gear sockets. Retain foot pivots, tool and head geometry in owner rig. */
export function mountHeroFullBody(a:HeroBodyAnchors,o:HumanSculpt,detail:'near'|'mid'='near'){
 const hidden=new Map<THREE.Object3D,boolean>(),parts:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]=[],limbs:HeroWeightedLimb[]=[],roundedArms:HeroWeightedLimb[]=[],baseArms:HeroWeightedLimb[]=[],hands:HeroArticulatedHand[]=[];
 const hide=(parent:THREE.Object3D,old:readonly THREE.Object3D[])=>{for(const m of old)if(m.parent===parent){hidden.set(m,m.visible);m.visible=false;}};
 const add=(parent:THREE.Object3D,m:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>)=>{parent.add(m);parts.push(m);return m;};
 hide(a.torso,a.oldTorso);
 const tunic=add(a.torso,anatomicalMesh(heroTunic(o,detail),.85,'linen',detail));
 const pelvis=add(a.torso,anatomicalMesh(heroPelvis(o,detail),.85,'linen',detail));
 const neck=add(a.torso,anatomicalMesh(heroNeck(o),.65,'skin',detail));
 const bridge=new THREE.Mesh(new THREE.BufferGeometry(),neck.material.clone());bridge.name='art-hero-neck-bridge';bridge.visible=false;bridge.frustumCulled=false;bridge.castShadow=true;bridge.receiveShadow=true;a.torso.add(bridge);
 let bridgeLast:number[]|null=null,bridgeBase=new THREE.Color(o.skin).toArray();let edgeMaterial=false,anatomyStrength=0;
 function setNeckBridge(opening:{reference:number[][];top:number[][];topNormals:number[][];topColors:number[][]|null}|null,on:boolean,normalMatch=true,edgeMatch=true,anatomy=false){
  if(!on||!opening){anatomyStrength=0;bridgeLast=null;bridge.visible=false;neck.visible=true;return false;}
  const key=[...opening.reference.flat(),...opening.top.flat(),...opening.topNormals.flat(),Number(normalMatch),Number(edgeMatch),Number(anatomy),...(edgeMatch?opening.topColors?.flat()??[]:[]),...bridgeBase];
  if(bridgeLast&&key.length===bridgeLast.length&&key.every((v,i)=>Math.abs(v-bridgeLast![i]!)<1e-7)){bridge.visible=true;neck.visible=false;return true;}
  const data=neckBridge(opening.reference,opening.top,8,anatomy);if(!data){bridge.visible=false;neck.visible=true;return false;}
  const g=bridge.geometry,old=g.getAttribute('position');
  if(!old||old.count!==data.positions.length/3){
   g.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3).setUsage(THREE.DynamicDrawUsage));
   g.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));g.setIndex(data.indices);
   const color=new THREE.Color(o.skin),rgb=new Float32Array(data.positions.length);for(let i=0;i<rgb.length;i+=3)rgb.set([color.r,color.g,color.b],i);
   g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  }else{(old.array as Float32Array).set(data.positions);old.needsUpdate=true;}
  const edge=edgeMatch&&opening.topColors?bridgeEdgeColors(bridgeBase,opening.topColors,data.steps):null;
  const c=g.getAttribute('color');if(edge&&edge.length===c.array.length){(c.array as Float32Array).set(edge);}else{const color=new THREE.Color(o.skin);for(let i=0;i<c.count;i++)c.setXYZ(i,color.r,color.g,color.b);}c.needsUpdate=true;
  const useEdge=!!edge&&edge.length===c.array.length;
  if(useEdge!==edgeMaterial){edgeMaterial=useEdge;bridge.material.copy(neck.material);if(useEdge){bridge.material.color.set(0xffffff);bridge.material.map=null;bridge.material.roughness=.84;bridge.material.normalScale.set(.14,.14);}bridge.material.needsUpdate=true;}
  g.computeVertexNormals();const n=g.getAttribute('normal'),v=new THREE.Vector3(),w=new THREE.Vector3();
  for(let i=0;i<=data.steps;i++){const first=i*(data.count+1),last=first+data.count;v.fromBufferAttribute(n,first);w.fromBufferAttribute(n,last);v.add(w).normalize();n.setXYZ(first,v.x,v.y,v.z);n.setXYZ(last,v.x,v.y,v.z);}
  const matched=normalMatch?matchNeckNormals(Array.from(n.array),opening.topNormals,data.count,data.steps):Array.from(n.array);if(!matched){bridge.visible=false;neck.visible=true;return false;}
  (n.array as Float32Array).set(matched);n.needsUpdate=true;
  anatomyStrength=data.anatomyStrength??0;bridgeLast=key;bridge.visible=true;neck.visible=false;return true;
 }
 const hem=new GarmentMorphArt(tunic),breathIndex=morph(tunic,'artBreath',breathingWarp,true);
 const fittedTunic=add(a.torso,anatomicalMesh(heroTunic(o,detail,true),.85,'linen',detail));
 const fittedPelvis=add(a.torso,anatomicalMesh(heroPelvis(o,detail,true),.85,'linen',detail));
 const fittedBelt=add(a.torso,anatomicalMesh(heroWaistBelt(o,detail),.87));
 const fittedBreath=morph(fittedTunic,'artBreath',breathingWarp,true);
 const roundedTunic=add(a.torso,anatomicalMesh(heroTunic(o,detail,true,true),.85,'linen',detail));
 const roundedBreath=morph(roundedTunic,'artBreath',breathingWarp,true);
 const clavicles=a.arms.map((l,i)=>{const side=l.upper.position.x<0?-1:1;return {source:l.upper,side,index:morph(roundedTunic,'artClavicle'+i,(x,y,z)=>clavicleWarp(x,y,z,side),true)};});
 let clavicleOn=false;const clavicleWeights=[0,0];
 function syncClavicles(){const weights=roundedTunic.morphTargetInfluences;if(!weights)return;for(let i=0;i<clavicles.length;i++){const c=clavicles[i]!,w=clavicleOn?shoulderLift(c.source.quaternion.toArray(),c.side):0;weights[c.index]=w;clavicleWeights[i]=w;}}
 const postureState=makePostureState();let postureSample=postureStep(postureState,0,'idle',0,0,25,false),postureOn=false;
 const postureIndices=[1,-1].map(sign=>morph(roundedTunic,'artPosture'+sign,(x,y,z)=>postureWarp(x,y,z,sign),true));
 function syncPosture(){const w=roundedTunic.morphTargetInfluences;if(w)for(let i=0;i<2;i++)w[postureIndices[i]!]=postureOn?postureSample.weights[i]!:0;}
 let fitted=false,rounded=false,outfitVisible=true,trouserOverlay=false,upperOverlay=false;
 const np=neck.geometry.getAttribute('position') as THREE.BufferAttribute,nn=neck.geometry.getAttribute('normal') as THREE.BufferAttribute;
 const restP=Array.from(np.array),restN=Array.from(nn.array);
 np.setUsage(THREE.DynamicDrawUsage);nn.setUsage(THREE.DynamicDrawUsage);
 neck.frustumCulled=false; // lab-only, conservative while dynamic bounds remain unmeasured
 const q=new THREE.Quaternion(),identity=new THREE.Quaternion(),lastQ=new THREE.Quaternion(),lastPivot=new THREE.Vector3();
 const rotation=new THREE.Matrix3(),rotation4=new THREE.Matrix4();let neckApplied=false;
 function setLife(head:THREE.Object3D,weight:number,on:boolean){
  if(tunic.morphTargetInfluences)tunic.morphTargetInfluences[breathIndex]=on?Math.max(0,Math.min(1,weight)):0;
  if(fittedTunic.morphTargetInfluences)fittedTunic.morphTargetInfluences[fittedBreath]=on?Math.max(0,Math.min(1,weight)):0;
  if(roundedTunic.morphTargetInfluences)roundedTunic.morphTargetInfluences[roundedBreath]=on?Math.max(0,Math.min(1,weight)):0;shirtPattern.sync();
  if(!on||head.parent!==a.torso){if(neckApplied){np.array.set(restP);nn.array.set(restN);np.needsUpdate=nn.needsUpdate=true;neckApplied=false;}return;}
  q.copy(head.quaternion).normalize();const angle=identity.angleTo(q);if(angle>.30)q.copy(identity).slerp(head.quaternion,.30/angle).normalize();
  if(neckApplied&&lastQ.angleTo(q)<1e-7&&lastPivot.distanceToSquared(head.position)<1e-12)return;
  lastQ.copy(q);lastPivot.copy(head.position);rotation.setFromMatrix4(rotation4.makeRotationFromQuaternion(q));
  const pivot=head.position.toArray(),r=rotation.elements;
  for(let i=0;i<np.count;i++){const k=i*3,v=neckWarp(restP.slice(k,k+3),restN.slice(k,k+3),pivot,r);
   np.setXYZ(i,v.p[0],v.p[1],v.p[2]);nn.setXYZ(i,v.n[0],v.n[1],v.n[2]);}
  np.needsUpdate=nn.needsUpdate=true;neckApplied=true;
 }
 // Retain a simple belt with its own material; no claim that it is equipped gear.
 const belt=new THREE.Mesh(new THREE.TorusGeometry(.16,.012,8,36),new THREE.MeshStandardMaterial({color:'#473023',roughness:.86}));
 belt.rotation.x=Math.PI/2;belt.position.y=.07;belt.scale.set(.88+o.build*.3,.74,1);add(a.torso,belt);
 for(const [kind,rows] of [['arm',a.arms],['leg',a.legs]] as const){
   for(const l of rows){hide(l.upper,l.oldUpper);hide(l.lower,l.oldLower);
     const foot=kind==='leg'?a.feet?.find(f=>f.pivot.parent===l.lower)?.pivot??null:null;
     const m=new HeroWeightedLimb(kind,o,l.lower,detail,0,foot);l.upper.add(m.mesh);limbs.push(m);
     if(kind==='arm'){baseArms.push(m);const alt=new HeroWeightedLimb(kind,o,l.lower,detail,l.upper.position.x<0?-1:1);l.upper.add(alt.mesh);roundedArms.push(alt);limbs.push(alt);const hand=new HeroArticulatedHand(o.skin,l.upper.position.x<0?-1:1,detail);l.lower.add(hand.mesh);hands.push(hand);}
   }
 }
 const oldBoots:THREE.Object3D[]=[],leatherBoots:THREE.Object3D[]=[],bootUppers:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]=[];
 for(const f of a.feet??[]){hide(f.pivot,f.old);oldBoots.push(add(f.pivot,anatomicalMesh(heroBoot(a.shoeColor??'#4a3020',detail),.76)),add(f.pivot,anatomicalMesh(heroBootSole(detail),.9)));const upper=add(f.pivot,anatomicalMesh(heroLeatherBoot(a.shoeColor??'#4a3020',detail),.79));bootUppers.push(upper);leatherBoots.push(upper,add(f.pivot,anatomicalMesh(heroLeatherSole(detail),.92)));}
 const bootFinish=makeHeroBootFinish(bootUppers);
 function setBoots(on:boolean){for(const m of oldBoots)m.visible=!on;for(const m of leatherBoots)m.visible=on;}setBoots(false);
 const ageRows=[...([tunic,fittedTunic,roundedTunic] as const).map(mesh=>({mesh,part:'torso'})),...limbs.map(l=>({mesh:l.mesh,part:l.mesh.name.endsWith('arm')?'arm':'leg'}))].map(({mesh,part})=>({mesh,indices:['child','mature'].map(stage=>morph(mesh,'artAgeBody'+stage,(x,y,z)=>ageBodyWarp(part,stage,x,y,z),true))}));
 function setAgeBody(age:number,on:boolean){for(const h of hands)h.setAge(on?age:25);bootFinish.setAge(on?age:25);const weights=on?ageBodyWeights(age):[0,0];for(const {mesh,indices} of ageRows){const w=mesh.morphTargetInfluences;if(w)for(let i=0;i<2;i++)w[indices[i]!]=weights[i]!;}shirtPattern.sync();}
 const shirtPattern=makeHeroShirtPattern(roundedTunic,o.top);let constructionOn=false,patternOn=true;
 const syncPattern=()=>shirtPattern.setVisible(outfitVisible&&!upperOverlay&&fitted&&rounded&&constructionOn&&patternOn);
 const textiles=makeHeroTextiles();
 const construction=[...([tunic,fittedTunic,roundedTunic] as const).map(m=>makeGarmentConstruction(m,'torso')),...([pelvis,fittedPelvis] as const).map(m=>makeGarmentConstruction(m,'pelvis')),...limbs.map(l=>makeGarmentConstruction(l.mesh,l.mesh.name.endsWith('arm')?'arm':'leg'))];
 function setConstruction(on:boolean){constructionOn=on;for(const c of construction)c.set(on);syncPattern();}
 const textileRows=[...([tunic,fittedTunic,roundedTunic] as const).map(m=>({m:m.material,part:'torso' as const,kind:'linen' as const})),...([pelvis,fittedPelvis] as const).map(m=>({m:m.material,part:'pelvis' as const,kind:'twill' as const})),...limbs.map(l=>({m:l.mesh.material,part:l.mesh.name.endsWith('arm')?'arm' as const:'leg' as const,kind:l.mesh.name.endsWith('arm')?'linen' as const:'twill' as const}))];
 const textileDefaults=textileRows.map(({m})=>({map:m.map,normalMap:m.normalMap,roughnessMap:m.roughnessMap,normalScale:m.normalScale.clone(),roughness:m.roughness}));
 let textileOn=false;
 function setTextiles(on:boolean){if(textileOn===on)return;textileOn=on;for(let i=0;i<textileRows.length;i++){const {m,part,kind}=textileRows[i]!,d=textileDefaults[i]!;const maps=on?textiles.get(kind,part):d;m.map=maps.map;m.normalMap=maps.normalMap;m.roughnessMap=maps.roughnessMap;m.normalScale.copy(d.normalScale);if(on)m.normalScale.set(.40,.40);m.roughness=on?1:d.roughness;m.needsUpdate=true;}}
 const base=new THREE.Color(o.skin),materials=[neck.material,...hands.map(h=>h.mesh.material)];
 const defaults=materials.map(m=>({color:m.color.clone(),map:m.map,roughness:m.roughness,normalScale:m.normalScale.clone()}));
 let lastReference:readonly number[]|null|undefined;
 let matched=false;
 const setSkinReference=(reference:readonly number[]|null)=>{
  if(reference===lastReference)return matched;
  lastReference=reference;
  const q=reference?skinToneRatios(reference,[base.r,base.g,base.b]):null;
  matched=!!q;bridgeBase=q&&reference?[...reference]:new THREE.Color(o.skin).toArray();bridgeLast=null;
  for(let i=0;i<materials.length;i++){
   const m=materials[i]!,d=defaults[i]!;
   m.color.copy(d.color);m.map=d.map;m.roughness=d.roughness;m.normalScale.copy(d.normalScale);
   if(q){m.color.setRGB(q[0],q[1],q[2]);m.map=null;m.roughness=.84;m.normalScale.set(.14,.14);}
   m.needsUpdate=true;
  }
  if(!edgeMaterial){bridge.material.copy(neck.material);bridge.material.needsUpdate=true;}
  return matched;
 };
 function syncOutfit(){const useRounded=fitted&&rounded;belt.visible=outfitVisible&&!fitted;tunic.visible=outfitVisible&&!fitted&&!upperOverlay;pelvis.visible=outfitVisible&&!fitted&&!trouserOverlay;fittedTunic.visible=outfitVisible&&fitted&&!useRounded&&!upperOverlay;roundedTunic.visible=outfitVisible&&useRounded&&!upperOverlay;fittedBelt.visible=outfitVisible&&fitted;fittedPelvis.visible=outfitVisible&&fitted&&!trouserOverlay;for(const l of limbs)l.mesh.visible=outfitVisible&&(!trouserOverlay||!l.mesh.name.endsWith('leg'));for(const l of baseArms)l.mesh.visible=outfitVisible&&!useRounded&&!upperOverlay;for(const l of roundedArms)l.mesh.visible=outfitVisible&&useRounded&&!upperOverlay;for(const l of limbs)if(l.mesh.visible)l.sync();syncPattern();}
 syncOutfit();
 return {setSkinReference,setLife,setNeckBridge,neckMetrics(){return {strength:anatomyStrength};},setTextiles,setConstruction,setBoots,setAgeBody,setHandDetail(on:boolean){for(const h of hands)h.setDetail(on);},setConnectedHands(on:boolean){for(const h of hands)h.setConnected(on);},handMetrics(){return hands.map(h=>h.metrics());},setCuffFit(on:boolean){for(const l of limbs)l.setCuffFit(on);},setBootDetail(on:boolean){bootFinish.setDetail(on);},setShirtPattern(on:boolean){patternOn=on;syncPattern();},shirtPatternMetrics(){return shirtPattern.metrics();},setShoulderAnchor(on:boolean){for(const l of roundedArms)l.setAnchor(on);},setClavicle(on:boolean){clavicleOn=on;syncClavicles();shirtPattern.sync();},setPosture(on:boolean){postureOn=on;syncPosture();shirtPattern.sync();},samplePosture(dt:number,anim:string,speed:number,accel:number,age:number,contact:boolean){postureSample=postureStep(postureState,dt,anim,speed,accel,age,contact);syncPosture();},resetPosture(){postureState.amount=0;postureSample=postureStep(postureState,0,'excluded',0,0,25,true);syncPosture();},postureMetrics(){return {...postureSample,enabled:postureOn};},syncUpperVisual(){for(const l of limbs)l.sync();if(roundedTunic.visible){syncClavicles();syncPosture();shirtPattern.sync();}},clavicleMetrics(){return {weights:[...clavicleWeights],enabled:clavicleOn,potential:Math.max(0,...clavicles.map(c=>shoulderLift(c.source.quaternion.toArray(),c.side)))};},setFolds(on:boolean){for(const l of limbs)l.setFolds(on);},foldAmount(){return Math.max(0,...limbs.map(l=>l.foldAmount()));},limbSyncMetrics(){return {visible:limbs.filter(l=>l.mesh.visible).length,total:limbs.length,updates:limbs.reduce((s,l)=>s+l.metrics(),0)};},setShoulderFit(on:boolean){rounded=on;syncOutfit();},setWaistFit(on:boolean){fitted=on;syncOutfit();},setOutfitVisible(on:boolean){outfitVisible=on;syncOutfit();},setTrouserOverlay(on:boolean){trouserOverlay=on;syncOutfit();},setUpperOverlay(on:boolean){upperOverlay=on;syncOutfit();},
 update(dt:number,speed:number,acceleration:number,turn:number,phase:number,grip=0){for(const l of limbs)l.sync();if(roundedTunic.visible&&clavicleOn){syncClavicles();shirtPattern.sync();}for(const hand of hands)hand.update(dt,grip,speed);hem.update(dt,speed,acceleration,turn,phase);},
 dispose(){bootFinish.dispose();shirtPattern.dispose();textiles.dispose();bridge.geometry.dispose();bridge.material.dispose();bridge.removeFromParent();for(const hand of hands)hand.dispose();for(const l of limbs)l.dispose();for(const p of parts){p.geometry.dispose();p.material.dispose();p.removeFromParent();}for(const [m,v] of hidden)m.visible=v;}};
}
