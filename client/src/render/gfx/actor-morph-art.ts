import * as THREE from 'three';
import {faceSignals,ClothMotion,type FaceInput} from './actor-motion-study.ts';
import {gauss} from './anatomy-surface.ts';
type Mesh=THREE.Mesh<THREE.BufferGeometry,THREE.Material>;
type Warp=(x:number,y:number,z:number)=>[number,number,number];
/** Relative morphs with matching normal deltas; created once, no per-frame
 * vertex allocation. Never attach to shared or already-morphed geometry. */
export function morph(mesh:Mesh,name:string,warp:Warp,preserveBaselineNormals=false):number{
 const g=mesh.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal');
 if(!n)throw new Error('anatomy morph requires normals');
 const base=g.clone(),dst=base.getAttribute('position'),delta=new Float32Array(p.count*3);
 // New opt-in channels must not introduce a normal delta merely because the
 // original UV seam was split after its normals were computed.
 const reference=preserveBaselineNormals?g.clone():null;reference?.computeVertexNormals();
 const rn=reference?.getAttribute('normal')??n;
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),v=warp(x,y,z);
   dst.setXYZ(i,...v);delta.set([v[0]-x,v[1]-y,v[2]-z],i*3);
 }
 base.computeVertexNormals();const normal=base.getAttribute('normal'),nd=new Float32Array(n.count*3);
 for(let i=0;i<n.count;i++)nd.set([normal.getX(i)-rn.getX(i),normal.getY(i)-rn.getY(i),normal.getZ(i)-rn.getZ(i)],i*3);
 reference?.dispose();base.dispose();g.morphTargetsRelative=true;
 const a=new THREE.Float32BufferAttribute(delta,3),b=new THREE.Float32BufferAttribute(nd,3);a.name=b.name=name;
 (g.morphAttributes.position??=[]).push(a);(g.morphAttributes.normal??=[]).push(b);
 mesh.updateMorphTargets();return mesh.morphTargetDictionary![name]!;
}
const weight=(m:Mesh,i:number,v:number)=>{if(m.morphTargetInfluences)m.morphTargetInfluences[i]=v;};
/** Face, eyeball and lid meshes must be explicit. No automatic dialogue or
 * animation event generation. Gaze requires a separate iris rig; not faked. */
export class FaceMorphArt{
 private jaw:number;private smile:number;private brow:number;
 private blink:{m:Mesh;i:number}[]=[];
 private readonly skin:Mesh;
 constructor(skin:Mesh,eyes:readonly Mesh[]){
   this.skin=skin;
   const front=(z:number)=>Math.max(0,Math.min(1,(z-.07)/.055));
   this.jaw=morph(skin,'artJaw',(x,y,z)=>[x,y-.008*front(z)*gauss(x,0,.085)*gauss(y,-.115,.048),z]);
   this.smile=morph(skin,'artSmile',(x,y,z)=>[x,y+.0025*front(z)*gauss(Math.abs(x),.039,.017)*gauss(y,-.082,.018),z]);
   this.brow=morph(skin,'artBrow',(x,y,z)=>[x,y+.003*front(z)*gauss(Math.abs(x),.058,.038)*gauss(y,.070,.015),z]);
   for(const m of eyes){const i=morph(m,'artBlink',(x,y,z)=>[x,.035+(y-.035)*.05,z]);this.blink.push({m,i});}
 }
 update(s:FaceInput):void{
   const f=faceSignals(s);weight(this.skin,this.jaw,f.jaw/.008);weight(this.skin,this.smile,f.smile/.0025);weight(this.skin,this.brow,f.brow/.003);
   for(const {m,i} of this.blink)weight(m,i,f.blink);
 }
}
export class GarmentMorphArt{
 private readonly spring=new ClothMotion();
 private readonly bend:number;private readonly twist:number;private readonly swing:number;
 private readonly mesh:Mesh;
 constructor(mesh:Mesh){
   this.mesh=mesh;
   // Only lower hem on standalone tunic; no deformation of armor or sockets.
   const mask=(y:number)=>Math.max(0,Math.min(1,(.26-y)/.22))**2;
   this.bend=morph(mesh,'artHemBend',(x,y,z)=>[x,y,z+.055*mask(y)]);
   this.twist=morph(mesh,'artHemTwist',(x,y,z)=>[x+z*.22*mask(y),y,z-x*.22*mask(y)]);
   this.swing=morph(mesh,'artHemSwing',(x,y,z)=>[x,y+.016*mask(y)*Math.sin(x*20),z]);
 }
 update(dt:number,speed:number,acceleration:number,turn:number,phase:number):void{
   const s=this.spring.update(dt,speed,acceleration,turn,phase);
   weight(this.mesh,this.bend,s.bend/.09);weight(this.mesh,this.twist,s.twist/.048);weight(this.mesh,this.swing,s.swing/.024);
 }
 reset(){this.spring.reset();for(const i of [this.bend,this.twist,this.swing])weight(this.mesh,i,0);}
}
