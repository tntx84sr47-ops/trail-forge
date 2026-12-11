import * as THREE from 'three';
import {anatomicalMesh} from './anatomy-mesh.ts';
import {loft,ring,hexRGB,blendRGB,gauss,type Surface} from './anatomy-surface.ts';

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
 private readonly curl=Array.from({length:5},()=>[0,0,0]);
 private travel=0;
 constructor(skin:string,side:Side,detail:'near'|'mid'='near'){
  const c=hexRGB(skin),s:Surface={positions:[],indices:[],uv:[],colors:[]};
  const ids:number[]=[],weights:number[]=[],root=new THREE.Bone(),bones=[root];
  const add=(part:Surface,weight:(x:number,y:number,z:number)=>[number,number,number])=>{
   const start=s.positions.length/3;s.positions.push(...part.positions);s.colors.push(...part.colors);s.uv.push(...part.uv);
   for(const i of part.indices)s.indices.push(start+i);
   for(let i=0;i<part.positions.length;i+=3){const [a,b,w]=weight(part.positions[i]!,part.positions[i+1]!,part.positions[i+2]!);ids.push(a,b,0,0);weights.push(1-w,w,0,0);}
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
     return [base+1,base+2,smooth((t-1.75)/.5)];});
  }
  const m=anatomicalMesh(s,.66),g=m.geometry;
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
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
  // Different digit/joint time constants, same rest and settled grip angles.
  // Absolute-time exponential interpolation avoids frame-count dependence.
  dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
  const target=Number.isFinite(grip)?clamp(grip):0;
  const walkTarget=Number.isFinite(speed)?clamp(speed/3.4)*.09:0;
  this.travel+=(walkTarget-this.travel)*(-Math.expm1(-dt*12));
  const digitRates=[18,20,17,15,16];
  for(let i=0;i<this.chains.length;i++){
   const b=this.chains[i]!,thumb=i===4,c=this.curl[i]!;
   for(let j=0;j<3;j++){
    const rate=digitRates[i]!*(j===0?1:j===1?.9:.8)*(target<c[j]!?1.25:1);
    c[j]!+=(target-c[j]!)*(-Math.expm1(-dt*rate));
   }
   const [g0,g1,g2]=c as [number,number,number];
   b[0]!.rotation.set(-(thumb?.22:.12)-g0*(thumb?.43:1.0)-this.travel,0,thumb?this.side*(.47-.28*g0):this.side*(i-1.5)*.047*(1-g0));
   b[1]!.rotation.x=-(thumb?.15:.20)-g1*(thumb?.48:1.13);
   b[2]!.rotation.x=-.08-g2*(thumb?.30:.72);
  }
 }
 dispose(){this.mesh.skeleton.dispose();this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.removeFromParent();}
}
