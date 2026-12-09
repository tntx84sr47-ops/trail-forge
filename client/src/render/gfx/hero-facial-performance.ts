import * as THREE from 'three';
import expressions from '../../../../data/art-manifest/hero-authored-expression.json';

const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
export type HeroFaceMode='quiet'|'focused'|'effort';
export type FaceSample={leftBlink:number;rightBlink:number;jaw:number;yaw:number;pitch:number};

/** Absolute-time blink envelope: quicker closing than opening, no eye scaling.
 * Uses fixed seed per actor and bounded gaze; no global Math.random. */
export function blinkEnvelope(t:number):number{
 if(t<0||t>.185)return 0;
 if(t<.062)return ease(t/.062);
 if(t<.079)return 1;
 return 1-ease((t-.079)/.106);
}
export class HeroFaceClock{
 private time=0;private next=2.1;private blinkAt=-1;private seed:number;
 private gazeAt=0;private yaw=0;private pitch=0;private ty=0;private tp=0;private jaw=0;
 constructor(seed=72){this.seed=seed>>>0;}
 private random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 blink(){this.blinkAt=this.time;this.next=this.time+2.6+this.random()*3.4;}
 update(dt:number,mode:HeroFaceMode='quiet',speed=0):FaceSample{
  dt=clamp(Number.isFinite(dt)?dt:0,0,.1);this.time+=dt;
  if(this.time>=this.next)this.blink();
  if(this.time>=this.gazeAt){this.gazeAt=this.time+1.1+this.random()*2.3;
   const range=mode==='focused'?.075:.14;this.ty=(this.random()*2-1)*range;this.tp=(this.random()*2-1)*.065;}
  const alpha=1-Math.exp(-dt*22);this.yaw+=(this.ty-this.yaw)*alpha;this.pitch+=(this.tp-this.pitch)*alpha;
  const exertion=mode==='effort'?Math.max(.1,clamp(speed/3.4)*.19):.025;
  const desired=exertion*(.65+.35*Math.sin(this.time*(mode==='effort'?5.4:2.4)));
  this.jaw+=(desired-this.jaw)*(1-Math.exp(-dt*6));
  const age=this.blinkAt<0?-1:this.time-this.blinkAt;
  return {leftBlink:blinkEnvelope(age),rightBlink:blinkEnvelope(age-.008),jaw:this.jaw,yaw:this.yaw,pitch:this.pitch};
 }
}
/** Original UV-seam duplicates share the source id and hence exact deltas.
 * Weld target normals as well, without welding UVs or changing topology. */
export function weldFaceNormals(g:THREE.BufferGeometry,sourceMap:readonly number[]){
 const n=g.getAttribute('normal'),sum=new Map<number,THREE.Vector3>();
 for(let i=0;i<n.count;i++){const id=sourceMap[i]!;let v=sum.get(id);if(!v){v=new THREE.Vector3();sum.set(id,v);}v.x+=n.getX(i);v.y+=n.getY(i);v.z+=n.getZ(i);}
 for(let i=0;i<n.count;i++){const v=sum.get(sourceMap[i]!)!.clone().normalize();n.setXYZ(i,v.x,v.y,v.z);}
}
export function installAuthoredFaceTargets(g:THREE.BufferGeometry,sourceMap:readonly number[]){
 const p=g.getAttribute('position'),n=g.getAttribute('normal');
 g.morphTargetsRelative=true;g.morphAttributes.position=[];g.morphAttributes.normal=[];
 for(const entry of expressions.targets){
  const sparse=new Map<number,number[]>();
  for(let j=0;j<entry.data.length;j+=4)sparse.set(entry.data[j]!,entry.data.slice(j+1,j+4));
  const delta=new Float32Array(p.count*3),absolute=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const d=sparse.get(sourceMap[i]!)??[0,0,0];delta.set(d,i*3);absolute.set([p.getX(i)+d[0]!,p.getY(i)+d[1]!,p.getZ(i)+d[2]!],i*3);}
  const target=new THREE.BufferGeometry();target.setIndex(g.index!.clone());target.setAttribute('position',new THREE.BufferAttribute(absolute,3));target.computeVertexNormals();weldFaceNormals(target,sourceMap);
  const tn=target.getAttribute('normal'),dn=new Float32Array(n.count*3);
  for(let i=0;i<n.count;i++)dn.set([tn.getX(i)-n.getX(i),tn.getY(i)-n.getY(i),tn.getZ(i)-n.getZ(i)],i*3);
  const pos=new THREE.BufferAttribute(delta,3),norm=new THREE.BufferAttribute(dn,3);pos.name=norm.name=entry.name;
  g.morphAttributes.position.push(pos);g.morphAttributes.normal.push(norm);target.dispose();
 }
 g.computeBoundingSphere();
}
export function applyFaceSample(mesh:THREE.Mesh,eyes:readonly THREE.Object3D[],sample:FaceSample){
 const d=mesh.morphTargetDictionary,w=mesh.morphTargetInfluences;
 if(d&&w){w[d['eye-left-closure']!]=clamp(sample.leftBlink);w[d['eye-right-closure']!]=clamp(sample.rightBlink);w[d['mouth-open']!]=clamp(sample.jaw,0,.22);}
 for(const eye of eyes){eye.rotation.y=clamp(sample.yaw,-.18,.18);eye.rotation.x=clamp(sample.pitch,-.10,.10);}
}
