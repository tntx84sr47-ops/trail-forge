import * as THREE from 'three';
import {anatomicalMesh} from './anatomy-mesh.ts';
import {loft,ring,hexRGB,blendRGB,gauss,type Surface} from './anatomy-surface.ts';
import {digitPose,handSurface,handAgeWidth} from './hero-hand-study.mjs';
import {connectedHand,handDigits} from './hero-connected-hand.mjs';
type HandBuffers={geometry:THREE.BufferGeometry;baseP:Float32Array;detailP:Float32Array;baseC:Float32Array;detailC:Float32Array;centers:Float32Array};

type Side=-1|1;
type Digit={x:number;z:number;y:number;length:number;width:number;thumb:boolean};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>{const t=clamp(n);return t*t*(3-2*t);};

/** Adult pilot: independently articulated digits in a single skinned draw.
 * Coordinates are relative to the original wrist, not the held-item socket.
 * No gameplay state, hitbox, or gear change. */
export class HeroArticulatedHand{
 readonly mesh:THREE.SkinnedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
 private readonly chains:THREE.Bone[][]=[];
 private grip=0;private speed=0;private detailed=false;private age=25;private lastShape='';private connected=false;private connectedBuffers:HandBuffers|null=null;private readonly legacyGeometry:THREE.BufferGeometry;private readonly skinColor:string;private readonly quality:'near'|'mid';
 private readonly baseP:Float32Array;private readonly detailP:Float32Array;private readonly baseC:Float32Array;private readonly detailC:Float32Array;private readonly centers:Float32Array;
 constructor(skin:string,side:Side,detail:'near'|'mid'='near'){
  this.skinColor=skin;this.quality=detail;
  const c=hexRGB(skin),s:Surface={positions:[],indices:[],uv:[],colors:[]};
  const ids:number[]=[],weights:number[]=[],detailP:number[]=[],detailC:number[]=[],centers:number[]=[],root=new THREE.Bone(),bones=[root],tone=new THREE.Color();
  const add=(part:Surface,weight:(x:number,y:number,z:number)=>[number,number,number],digit:Digit|null=null)=>{
   const start=s.positions.length/3;s.positions.push(...part.positions);s.colors.push(...part.colors);s.uv.push(...part.uv);
   for(const i of part.indices)s.indices.push(start+i);
   for(let i=0;i<part.positions.length;i+=3){const [a,b,w]=weight(part.positions[i]!,part.positions[i+1]!,part.positions[i+2]!);ids.push(a,b,0,0);weights.push(1-w,w,0,0);
    const v=handSurface(part.positions.slice(i,i+3),digit);detailP.push(...v.position);centers.push(digit?.x??0,digit?.z??0);
    const rgb=part.colors.slice(i,i+3).map((x,j)=>Math.min(1,x*v.tone[j]!));tone.setRGB(rgb[0]!,rgb[1]!,rgb[2]!,THREE.SRGBColorSpace);tone.lerp(new THREE.Color('#b99a89'),.42*v.nail);detailC.push(...tone.toArray());}
  };
  add(loft([ring(0,-.065,.002,.032,.013),ring(0,-.044,.001,.037,.017),
   ring(0,-.020,0,.033,.018),ring(0,.006,0,.026,.023),ring(0,.018,0,.026,.023)],
   detail==='near'?24:16,3,'human',c),()=>[0,0,0]);
  const digits:Digit[]=[
   {x:-.025*side,z:0,y:-.052,length:.064,width:.010,thumb:false},
   {x:-.008*side,z:0,y:-.058,length:.071,width:.010,thumb:false},
   {x:.010*side,z:0,y:-.057,length:.066,width:.0095,thumb:false},
   {x:.026*side,z:-.001,y:-.050,length:.052,width:.0085,thumb:false},
   {x:-.033*side,z:.013,y:-.022,length:.048,width:.014,thumb:true}
  ];
  for(const d of digits){
   const chain:THREE.Bone[]=[],base=bones.length,step=d.length/3;
   for(let j=0;j<3;j++){const b=new THREE.Bone();b.position.set(j===0?d.x:0,j===0?d.y:-step,j===0?d.z:0);(j===0?root:chain[j-1]!).add(b);bones.push(b);chain.push(b);}
   this.chains.push(chain);
   const tip=d.y-d.length;
   add(loft([ring(d.x,tip,d.z+.001,d.width*.38,d.width*.42),
    ring(d.x,tip+.005,d.z,d.width*.70,d.width*.65),
    ring(d.x,d.y-step*2,d.z,d.width*.84,d.width*.79),
    ring(d.x,d.y-step,d.z,d.width*.96,d.width*.88),
    ring(d.x,d.y+.005,d.z,d.width,d.width*.92)],detail==='near'?14:10,3,'human',c,
    undefined,(p,_t,a)=>blendRGB(c,[.77,.57,.51],.22*gauss(p[1],tip+.011,.007)*Math.max(0,-Math.sin(a)))),
    (_x,y)=>{const t=(d.y-y)/step;
     if(t<.20)return [0,base,smooth((t+.28)/.48)];
     if(t<1.25)return [base,base+1,smooth((t-.75)/.5)];
     return [base+1,base+2,smooth((t-1.75)/.5)];},d);
  }
  const m=anatomicalMesh(s,.66),g=m.geometry;
  this.baseP=Float32Array.from(g.getAttribute('position').array);this.detailP=Float32Array.from(detailP);this.baseC=Float32Array.from(g.getAttribute('color').array);this.detailC=Float32Array.from(detailC);this.centers=Float32Array.from(centers);
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  this.legacyGeometry=g;
  this.mesh=new THREE.SkinnedMesh(g,m.material);this.mesh.name='art-hero-hand';
  this.mesh.add(root);this.mesh.updateMatrixWorld(true);this.mesh.bind(new THREE.Skeleton(bones));
  this.mesh.position.y=-.28;
  this.mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,-.05,0),.18);
  this.mesh.castShadow=true;this.mesh.receiveShadow=true;
  this.side=side;
 }
 private readonly side:Side;
 /** grip 0..1 is an explicit visual pose; equipment logic remains upstream. */
 update(dt:number,grip:number,speed:number){
  const target=clamp(grip),alpha=1-Math.exp(-Math.max(0,dt)*14);this.grip+=(target-this.grip)*alpha;
  this.speed=speed;this.applyPose();
 }
 private applyPose(){const walk=clamp(this.speed/3.4)*.09;
  for(let i=0;i<this.chains.length;i++){
   const b=this.chains[i]!,thumb=i===4,g=this.grip;
   if(this.detailed){const pose=digitPose(i,this.side,g,this.speed);for(let j=0;j<3;j++)b[j]!.rotation.set(pose[j]![0]!,pose[j]![1]!,pose[j]![2]!);continue;}
   b[0]!.rotation.set(-(thumb?.22:.12)-g*(thumb?.43:1.0)-walk,0,thumb?this.side*(.47-.28*g):this.side*(i-1.5)*.047*(1-g));
   b[1]!.rotation.x=-(thumb?.15:.20)-g*(thumb?.48:1.13);
   b[2]!.rotation.x=-.08-g*(thumb?.30:.72);
  }
 }
 private ensureConnected(){if(this.connectedBuffers)return this.connectedBuffers;
  const h=connectedHand(this.side,this.quality),digits=handDigits(this.side),base=hexRGB(this.skinColor),s:Surface={positions:h.positions,indices:h.indices,uv:h.uv,colors:[]};
  const detailP:number[]=[],detailC:number[]=[],centers:number[]=[],tone=new THREE.Color(),nail=new THREE.Color('#b99a89');
  for(let i=0;i<h.owners.length;i++){const d=digits[h.owners[i]!]??null,p=h.positions.slice(i*3,i*3+3),v=handSurface(p,d);s.colors.push(...base);detailP.push(...v.position);centers.push(d?.x??0,d?.z??0);const rgb=base.map((x,j)=>Math.min(1,x*v.tone[j]!));tone.setRGB(rgb[0]!,rgb[1]!,rgb[2]!,THREE.SRGBColorSpace).lerp(nail,.42*v.nail);detailC.push(...tone.toArray());}
  const m=anatomicalMesh(s,.66),g=m.geometry;m.material.dispose();g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(h.skinIndices,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(h.skinWeights,4));
  this.connectedBuffers={geometry:g,baseP:Float32Array.from(g.getAttribute('position').array),detailP:Float32Array.from(detailP),baseC:Float32Array.from(g.getAttribute('color').array),detailC:Float32Array.from(detailC),centers:Float32Array.from(centers)};return this.connectedBuffers;
 }
 setConnected(on:boolean){if(this.connected===on)return;this.connected=on;this.mesh.geometry=on?this.ensureConnected().geometry:this.legacyGeometry;this.lastShape='';this.applyShape();}
 metrics(){return {connected:this.connected,allocated:!!this.connectedBuffers,vertices:this.mesh.geometry.getAttribute('position').count,triangles:(this.mesh.geometry.index?.count??0)/3,bones:this.mesh.skeleton.bones.length};}
 setDetail(on:boolean){this.detailed=on;this.applyShape();this.applyPose();}
 setAge(age:number){this.age=age;this.applyShape();}
 private applyShape(){const key=Number(this.detailed)+':'+this.age;if(key===this.lastShape)return;this.lastShape=key;
  const g=this.mesh.geometry,p=g.getAttribute('position'),c=g.getAttribute('color'),b=this.connected?this.ensureConnected():{baseP:this.baseP,detailP:this.detailP,baseC:this.baseC,detailC:this.detailC,centers:this.centers},src=this.detailed?b.detailP:b.baseP;
  for(let i=0;i<p.count;i++){const k=i*3,cx=b.centers[i*2]!,cz=b.centers[i*2+1]!,y=src[k+1]!,w=handAgeWidth(this.age,y);p.setXYZ(i,cx+(src[k]!-cx)*w,y,cz+(src[k+2]!-cz)*w);}
  (c.array as Float32Array).set(this.detailed?b.detailC:b.baseC);p.needsUpdate=c.needsUpdate=true;g.computeVertexNormals();
 }
 dispose(){this.mesh.skeleton.dispose();this.legacyGeometry.dispose();this.connectedBuffers?.geometry.dispose();this.mesh.material.dispose();this.mesh.removeFromParent();}
}
