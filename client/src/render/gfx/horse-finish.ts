/** HORSE-2 coat, grooming and weather: presentation only, canonical identity stays in WORLD. */
import * as THREE from 'three';
import type {HorseAnatomy, HorseShape} from './horse-anatomy';
import {horseDimensions} from './horse-anatomy';
import type {HorseCoat,HorseMarking} from '@shared/world/horse-life.ts';

export type HairStyle='short'|'natural'|'long'|'braided';
export type HorseFinish={coat:HorseCoat;marking:HorseMarking;groom:number;wet:number;style:HairStyle;seed:string};
const COLORS:Record<HorseCoat,[number,number,number]> = {
 bay:[0x925633,0x422b22,0x211916],chestnut:[0xac6538,0x784028,0x714025],
 black:[0x302e2b,0x211f1d,0x171716],grey:[0xbcb7ae,0x827f78,0xe0d9cd],
 dun:[0xbfa372,0x665136,0x352a21],palomino:[0xd6aa5e,0xa37c44,0xe8d5ac],
 roan:[0x927d73,0x6a554c,0x362b26],piebald:[0xe7dfcf,0x77543d,0x302720],
};
const unit=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
function hash(s:string){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;}
function noise(x:number,y:number,z:number,seed:number){return .5+.5*Math.sin(x*7.1+y*3.7+z*8.3+(seed%1024)*.031+1.4*Math.sin(y*9-z*4));}
export function finishColors(f:HorseFinish){
 const [body,point,hair]=COLORS[f.coat]??COLORS.bay;
 return {body,point,hair,dirt:1-unit(f.groom/100),wet:unit(f.wet)};
}
/** Smooth wetting/drying in seconds. Visual-only; no care or save mutations. */
export function approachWet(old:number,dt:number,raining:boolean){
 const target=raining?1:0,rate=raining?.24:.055;
 return target+(unit(old)-target)*Math.exp(-rate*Math.max(0,Math.min(1,Number.isFinite(dt)?dt:0)));
}
type HairRig={mane:THREE.Group;tail:THREE.Group;tailTip:THREE.Group;style:HairStyle};
const hairRigs=new WeakMap<HorseAnatomy,HairRig>();
function strand(group:THREE.Group,mat:THREE.Material,path:THREE.Vector3[],radius:number){
 const curve=new THREE.CatmullRomCurve3(path);
 const m=new THREE.Mesh(new THREE.TubeGeometry(curve,7,radius,5,false),mat);m.castShadow=true;group.add(m);
}
function removeHair(o:THREE.Group){o.removeFromParent();o.traverse(x=>{if(x instanceof THREE.Mesh)x.geometry.dispose();});}
export function hairRig(a:HorseAnatomy,shape:HorseShape,style:HairStyle):HairRig{
 const old=hairRigs.get(a);
 if(old?.style===style)return old;
 if(old){removeHair(old.mane);removeHair(old.tail);}
 const d=horseDimensions(shape),h=d.height,l=d.length,w=d.width;
 const mane=new THREE.Group(),tail=new THREE.Group(),tailTip=new THREE.Group();
 a.neck.add(mane);a.trunk.add(tail);tail.add(tailTip);
 tail.position.set(-l*.48,h*.87,0);tailTip.position.set(-h*.18,-h*.22,0);
 const len=style==='short'?.085:style==='long'?.29:style==='braided'?.12:.19;
 for(let i=0;i<9;i++){
  const t=i/8,x=l*(.03+.26*t),y=h*(.07+.36*t);
  const side=i%2===0?1:-1;
  if(style==='braided'){
   const m=new THREE.Mesh(new THREE.SphereGeometry(1,7,5),a.hair);m.scale.set(h*.035,h*.046,h*.027);m.position.set(x,y,side*w*.16);mane.add(m);
  }else strand(mane,a.hair,[new THREE.Vector3(x,y,0),new THREE.Vector3(x-h*.035,y-h*.035,side*w*.17),new THREE.Vector3(x-h*.06,y-h*len,side*w*.24)],h*.018);
 }
 for(let i=0;i<5;i++){
  const z=(i-2)*h*.022;
  strand(tail,a.hair,[new THREE.Vector3(0,0,z*.35),new THREE.Vector3(-h*.10,-h*.07,z),new THREE.Vector3(-h*.18,-h*.22,z)],h*.026);
  strand(tailTip,a.hair,[new THREE.Vector3(0,0,z),new THREE.Vector3(-h*.08,-h*.15,z*1.4),new THREE.Vector3(-h*.035,-h*(style==='short'?.22:.36),z*.8)],h*.023);
 }
 const rig={mane,tail,tailTip,style};hairRigs.set(a,rig);return rig;
}
const cache=new WeakMap<HorseAnatomy,string>();
const bindPositions=new WeakMap<THREE.BufferGeometry,Float32Array>();
/** Vertex colour markings follow the mesh and never mutate other horses' materials. */
export function paintHorseFinish(a:HorseAnatomy,shape:HorseShape,f:HorseFinish){
 const d=horseDimensions(shape),c=finishColors(f),seed=hash(f.seed);
 const wet=Math.round(c.wet*20)/20,dirt=Math.round(c.dirt*20)/20;
 const key=[f.coat,f.marking,wet,dirt,f.style,f.seed].join('|');
 const rig=hairRig(a,shape,f.style);
 if(cache.get(a)===key)return rig;
 cache.set(a,key);a.root.updateMatrixWorld(true);
 const inv=new THREE.Matrix4().copy(a.root.matrixWorld).invert();
 const v=new THREE.Vector3(),base=new THREE.Color(),mud=new THREE.Color(0x68523d),white=new THREE.Color(0xe9e3d7);
 for(const m of [a.coat,a.points,a.hair]){
  m.color.setHex(0xffffff);m.vertexColors=m!==a.hair;m.roughness=(m===a.hair?.92:.88)-wet*.25;m.needsUpdate=true;
 }
 a.hair.color.setHex(c.hair).multiplyScalar(1-wet*.20);
 a.root.traverse(o=>{
  if(!(o instanceof THREE.Mesh)||(o.material!==a.coat&&o.material!==a.points))return;
  const g=o.geometry,p=g.getAttribute('position'),colors=new Float32Array(p.count*3);
  let bind=bindPositions.get(g);
  if(!bind){
   bind=new Float32Array(p.count*3);
   const mat=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld);
   for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mat);bind.set([v.x,v.y,v.z],i*3);}
   bindPositions.set(g,bind);
  }
  for(let i=0;i<p.count;i++){
   v.fromArray(bind,i*3);
   // markings use bind-pose positions; geometry is painted only on finish changes.
   const x=v.x/d.height,y=v.y/d.height,z=v.z/d.height,n=noise(x,y,z,seed);
   base.setHex(o.material===a.coat?c.body:c.point);
   if(f.coat==='piebald'&&o.material===a.coat&&n>.57)base.setHex(0x4b372d);
   if(f.coat==='roan'&&n>.48)base.lerp(white,(n-.48)*.42);
   const face=x>.72&&y>1.05&&Math.abs(z)<(f.marking==='star'?.075:.055);
   if(face&&(f.marking==='blaze'||f.marking==='star'&&y>1.37))base.lerp(white,.88);
   if(f.marking==='socks'&&y<.22)base.lerp(white,Math.max(0,Math.min(1,(.23-y)*14)));
   base.lerp(mud,dirt*unit((.90-y)*1.45)*(.35+.42*n));
   base.multiplyScalar((1-wet*.19)*(.95+.10*n));
   colors.set([base.r,base.g,base.b],i*3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
 });
 return rig;
}
