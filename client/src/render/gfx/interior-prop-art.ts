/** Low-cost, vertex-coloured interior props. Origin at floor centre, +Z front. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {SPECS,type InteriorKind} from './interior-art-data.mjs';
type V=[number,number,number];
const C={wood:0x886442,dark:0x4f3b2a,edge:0xb18c5d,iron:0x5d6463,stone:0x928a79,cloth:0x667d73,linen:0xd6c7a8,red:0x995c4a,hay:0xb9a05c,clay:0x9e6247,brass:0xbb9b60,glass:0x496c60};
class Prop{
 private parts:THREE.BufferGeometry[]=[];
 add(g:THREE.BufferGeometry,p:V,c:number,r:V=[0,0,0],s:V=[1,1,1]){
  const f=g.index?g.toNonIndexed():g.clone();g.dispose();
  f.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p),new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),new THREE.Vector3(...s)));
  for(const k of Object.keys(f.attributes))if(k!=='position'&&k!=='normal')f.deleteAttribute(k);
  const n=f.getAttribute('position').count,col=new THREE.Color(c),a=new Float32Array(n*3);
  for(let i=0;i<n;i++)a.set([col.r,col.g,col.b],i*3);
  f.setAttribute('color',new THREE.BufferAttribute(a,3));this.parts.push(f);
 }
 box(p:V,s:V,c:number,r:V=[0,0,0]){this.add(new THREE.BoxGeometry(...s),p,c,r);}
 cyl(p:V,a:number,b:number,h:number,c:number,r:V=[0,0,0],n=10){this.add(new THREE.CylinderGeometry(a,b,h,n),p,c,r);}
 ring(p:V,r:number,t:number,c:number,rot:V=[Math.PI/2,0,0]){this.add(new THREE.TorusGeometry(r,t,4,12),p,c,rot);}
 ball(p:V,s:V,c:number){this.add(new THREE.SphereGeometry(1,10,6),p,c,[0,0,0],s);}
 lathe(p:V,profile:[number,number][],c:number,n=12){this.add(new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),n),p,c);}
 beam(a:V,b:V,t:number,c:number){
  const x=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(x),l=d.length();if(l<.0001)return;
  const p=x.addScaledVector(d,.5),e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));
  this.box([p.x,p.y,p.z],[t,l,t],c,[e.x,e.y,e.z]);
 }
 finish(){const g=mergeGeometries(this.parts,false);this.parts.forEach(x=>x.dispose());if(!g)throw Error('empty interior prop');g.computeBoundingBox();g.computeBoundingSphere();return g;}
}
function legs(b:Prop,w:number,d:number,h:number,t=.075){for(const x of [-1,1])for(const z of [-1,1])b.box([x*(w/2-t),h/2,z*(d/2-t)],[t,h,t],C.dark);}
export function interiorPropGeometry(k:InteriorKind,near=true){
 const b=new Prop(),[w,d,h]=SPECS[k];
 if(k==='table'||k==='bench'||k==='stool'||k==='counter'){
  const top=k==='counter'?.13:.075;
  legs(b,w,d,h-top,k==='counter'?.12:.075);
  for(let i=0;i<4;i++)b.box([0,h-top/2,-d/2+(i+.5)*d/4],[w,top,d/4-.006],i%2?C.wood:C.edge);
  if(k==='counter'){b.box([0,h*.46,-d*.41],[w-.15,h*.83,.08],C.wood);b.box([0,h*.15,0],[w-.16,.06,d-.12],C.dark);}
  else if(k==='table')for(const z of [-1,1])b.box([0,h-.18,z*(d/2-.08)],[w-.14,.11,.065],C.dark);
 }else if(k==='bed'){
  legs(b,w,d,.27,.09);b.box([0,.30,0],[w,.18,d],C.dark);
  b.box([0,.46,0],[w-.12,.16,d-.13],C.linen);
  b.box([0,.59,.32],[w-.14,.10,d*.59],C.cloth);
  b.ball([0,.57,-d*.34],[w*.33,.10,.23],C.linen);
  b.box([0,.48,-d/2+.045],[w,.60,.09],C.wood);
  if(near)for(let i=0;i<3;i++)b.box([0,.65,.09+i*.24],[w-.13,.015,.025],C.red);
 }else if(k==='chest'||k==='crate'){
  b.box([0,h*.46,0],[w,h*.90,d],C.wood);
  b.box([0,h*.95,0],[w+.005,h*.10,d+.005],C.edge);
  for(const x of [-1,1]){b.box([x*w*.33,h*.5,d/2+.004],[.085,h,.025],C.dark);b.box([x*w*.33,h-.012,0],[.085,.024,d],C.dark);}
  if(k==='chest'){b.box([0,h*.68,d/2+.016],[.16,.14,.035],C.iron);b.ring([0,h*.62,d/2+.047],.035,.009,C.brass,[0,0,0]);}
 }else if(k==='shelf'||k==='toolrack'||k==='saddlerack'){
  for(const x of [-1,1])b.box([x*(w/2-.035),h/2,0],[.07,h,d],C.dark);
  if(k==='shelf'){
   for(const y of [.18,.64,1.12,1.62])b.box([0,y,0],[w-.05,.06,d],C.wood);
   b.box([0,h/2,-d/2+.025],[w,.96*h,.05],C.wood);
  }else if(k==='toolrack'){
   b.box([0,h*.67,0],[w,.16,d],C.wood);
   for(let i=0;i<4;i++){
    const x=(i-1.5)*w*.19;b.beam([x,.28,.09],[x,h*.82,.09],.037,C.edge);
    b.box([x,h*.85,.09],[.17,.08,.065],C.iron,[0,0,i%2?.2:-.3]);
   }
  }else{
   for(const y of [.49,.98]){b.beam([-w*.39,y,0],[w*.39,y,0],.14,C.wood);b.box([0,y+.075,0],[w*.8,.12,d*.84],C.dark);}
  }
 }else if(k==='hearth'||k==='forge'){
  b.box([0,.13,0],[w,.26,d],C.stone);
  for(const x of [-1,1])b.box([x*w*.37,.56,0],[w*.26,.84,d],C.stone);
  b.box([0,.83,-d*.41],[w,.9,.14],C.stone);
  b.box([0,1.02,0],[w,.18,d],C.stone);
  b.box([0,.28,.04],[w*.46,.13,d*.62],0x352f29);
  for(let i=0;i<4;i++)b.box([(i-1.5)*w*.095,.37,.06],[w*.08,.05,d*.42],i%2?0x92522c:0xd38140,[0,i*.13,0]);
  b.box([0,(h+1.1)/2,-d*.15],[w*.58,h-1.1,d*.57],C.stone);
 }else if(k==='barrel'||k==='bucket'){
  const r=w*.5,hh=h*.95;
  b.lathe([0,0,0],[[r*.79,.025],[r*.92,hh*.12],[r,hh*.48],[r*.92,hh*.88],[r*.79,hh],[r*.66,hh],[r*.65,hh-.08]],C.wood);
  for(const y of [.13,.76])b.ring([0,hh*y,0],r*(y<.2?.91:.95),.018,C.iron);
  b.cyl([0,hh-.085,0],r*.65,r*.65,.025,k==='bucket'?0x547c83:C.dark);
 }else if(k==='anvil'){
  b.cyl([0,.29,0],.25,.29,.58,C.dark);
  b.box([0,.66,0],[w*.75,.16,d*.76],C.iron);
  b.box([-.06,.83,0],[w*.54,.18,d*.51],C.iron);
  b.cyl([w*.31,.91,0],.025,.105,w*.36,C.iron,[0,0,-Math.PI/2],7);
  b.box([-.09,1.01,0],[w*.65,.10,d*.63],0x8b9390);
 }else if(k==='woodpile'){
  for(let j=0;j<3;j++)for(let i=0;i<4-j;i++)b.cyl([(i-(3-j)/2)*.23,.11+j*.20,0],.11,.10,d*.94,C.wood,[Math.PI/2,0,0],7);
 }else if(k==='millstone'){
  b.cyl([0,.31,0],w*.32,w*.38,.62,C.wood);
  b.cyl([0,.80,0],w*.49,w*.49,.31,C.stone,[0,0,0],16);
  b.cyl([0,1.02,0],w*.46,w*.46,.12,C.stone,[0,0,0],16);
  b.cyl([0,1.13,0],.10,.10,.10,C.dark);
  if(near)for(let i=0;i<8;i++){const a=i*Math.PI/4;b.box([Math.cos(a)*w*.28,1.084,Math.sin(a)*w*.28],[.22,.008,.025],C.dark,[0,-a,0]);}
 }else if(k==='hopper'){
  legs(b,w,d,.75,.065);
  b.add(new THREE.CylinderGeometry(w*.48,w*.14,.65,4),[0,1.07,0],C.wood,[0,Math.PI/4,0]);
  b.box([0,1.47,0],[w,d*.10,d],C.edge);
  b.box([0,.66,.08],[.20,.18,.35],C.dark);
 }else if(k==='trough'){
  legs(b,w,d,.25,.09);
  b.box([0,.27,0],[w,.12,d],C.dark);
  for(const z of [-1,1])b.box([0,.45,z*(d/2-.04)],[w,.33,.08],C.wood);
  for(const x of [-1,1])b.box([x*(w/2-.04),.45,0],[.08,.33,d],C.wood);
  b.box([0,.47,0],[w-.17,.015,d-.17],0x567d84);
 }else if(k==='sack'||k==='flour'||k==='hay'){
  b.ball([0,h*.40,0],[w*.47,h*.41,d*.46],k==='hay'?C.hay:C.linen);
  b.ball([0,h*.82,0],[w*.19,h*.12,d*.19],k==='hay'?C.hay:C.linen);
  b.ring([0,h*.72,0],w*.14,.013,C.dark);
  if(k==='hay'&&near)for(let i=0;i<7;i++)b.beam([-.3,.22+i*.045,d*.36],[.32,.26+i*.046,d*.39],.012,C.edge);
 }else if(k==='rug'||k==='cloth'){
  b.box([0,h*.5,0],[w,h,d],C.red);
  for(const x of [-1,1])b.box([x*(w/2-.045),h+.002,0],[.035,.006,d*.98],C.linen);
  if(near)for(let i=0;i<6;i++)b.box([0,h+.003,(i-2.5)*d*.13],[w*.75,.006,.025],C.cloth);
 }else if(k==='basket'){
  b.lathe([0,0,0],[[w*.27,0],[w*.41,h*.10],[w*.48,h*.74],[w*.48,h*.85],[w*.40,h*.85],[w*.35,h*.10]],C.edge,12);
  for(const y of [.07,.16,.26])b.ring([0,y,0],w*(.36+y*.38),.009,C.dark);
  b.ring([0,h*.60,0],w*.30,.023,C.dark,[0,0,0]);
 }else if(k==='pot'||k==='pitcher'||k==='mug'||k==='bottle'){
  const r=w*.46,rr=k==='bottle'?r*.35:r*.72;
  b.lathe([0,0,0],[[r*.65,0],[r*.95,h*.13],[r,h*.40],[r*.80,h*.72],[rr,h*.85],[rr,h],[rr*.72,h],[rr*.69,h*.85]],k==='bottle'?C.glass:C.clay);
  if(k==='mug'||k==='pitcher')b.ring([r*.86,h*.56,0],h*.25,.015,C.clay,[0,0,0]);
 }else if(k==='lantern'||k==='candle'){
  b.cyl([0,.04,0],w*.43,w*.48,.08,C.iron);
  b.cyl([0,h*.45,0],w*.28,w*.33,h*.66,k==='candle'?C.linen:0xc89d54);
  if(k==='lantern'){
   for(const x of [-1,1])for(const z of [-1,1])b.beam([x*w*.28,.07,z*w*.28],[x*w*.28,h*.82,z*w*.28],.018,C.iron);
   b.cyl([0,h*.86,0],w*.26,w*.46,h*.16,C.iron);b.ring([0,h*.99,0],w*.16,.012,C.iron,[0,0,0]);
  }else b.ball([0,h*.91,0],[.014,.031,.014],0xf2ba56);
 }else if(k==='book'){
  b.box([0,h*.45,0],[w,h*.9,d],C.linen);
  for(const y of [.005,h-.005])b.box([0,y,0],[w+.01,.01,d+.01],C.red);
 }else if(k==='boots'){
  for(const x of [-1,1]){b.box([x*w*.25,.055,.04],[w*.43,.10,d*.9],C.dark);b.cyl([x*w*.25,h*.50,-.045],w*.18,w*.19,h*.75,C.wood);}
 }else if(k==='broom'){
  b.beam([0,.08,0],[.08,h,0],.028,C.wood);
  for(let i=0;i<7;i++)b.beam([(i-3)*.045,.03,0],[0,.30,0],.024,C.hay);
 }else if(k==='bread'){
  b.ball([0,h*.43,0],[w*.48,h*.46,d*.46],C.edge);
  for(const x of [-.07,.01,.09])b.box([x,h*.86,0],[.015,.008,d*.52],C.linen,[0,-.3,0]);
 }else if(k==='plate'){
  b.lathe([0,0,0],[[0,0],[w*.28,0],[w*.48,h*.75],[w*.49,h],[w*.40,h],[w*.25,h*.36],[0,h*.36]],C.linen);
 }
 return b.finish();
}
