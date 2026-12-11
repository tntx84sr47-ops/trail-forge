import assert from 'node:assert/strict';
import * as T from './three.core-C8FRcZiR.js';
import {u as defaultLook} from './hero-look-9K5axeiv.js';
import {r as tier} from './art-lite-CQllkw0h.js';
const V=T.Dr;
// Point-to-triangle distance: plane projection if inside, otherwise closest edge.
class Triangle {
 constructor(a,b,c){this.a=a;this.b=b;this.c=c;this.ab=b.clone().sub(a);this.ac=c.clone().sub(a);this.n=this.ab.clone().cross(this.ac).normalize();}
 closestPointToPoint(p,out){
  const {a,b,c,ab,ac,n}=this;const ap=p.clone().sub(a);const proj=p.clone().addScaledVector(n,-ap.dot(n));
  const v=proj.clone().sub(a),d00=ab.dot(ab),d01=ab.dot(ac),d11=ac.dot(ac),d20=v.dot(ab),d21=v.dot(ac),den=d00*d11-d01*d01;
  if(den>1e-20){const u=(d11*d20-d01*d21)/den,w=(d00*d21-d01*d20)/den;if(u>=0&&w>=0&&u+w<=1)return out.copy(proj);}
  let best=Infinity;for(const [x,y] of [[a,b],[b,c],[c,a]]){const e=y.clone().sub(x),l=e.lengthSq(),t=l?Math.max(0,Math.min(1,p.clone().sub(x).dot(e)/l)):0,q=x.clone().addScaledVector(e,t),d=q.distanceToSquared(p);if(d<best){best=d;out.copy(q);}}return out;
 }
}
assert.equal(new Triangle(new V(0,0,0),new V(1,0,0),new V(0,1,0)).closestPointToPoint(new V(.2,.2,1),new V()).distanceTo(new V(.2,.2,0)),0);
const modes=[['scalar-sweep',await import('./w208-adult-grip.mjs'),await import('./w208-art-grip.mjs')]];
let rows=[];
for(const [mode,base,live] of modes)for(const lite of [false,true])for(const [lookName,delta] of [['default',{}],['female-vest',{gender:'female',top:'vest'}],['long',{top:'long'}]]){
 tier(lite);const look={...defaultLook(),...delta},rig=live.t(base.t(look),look);
 for(const [side,kind] of [['r','hammer'],['r','needle'],['l','lantern']]){
  rig.holdTool(side==='r'?kind:null);rig.holdOffhand(side==='l'?kind:null);
  rig.setAnim('idle');
  for(const grip of Array.from({length:11},(_,i)=>i/10)){
  for(let i=0;i<120;i++){rig.update(1/60);rig.root.userData.heroArt.body.update(1/60,0,0,0,rig.poser?.phase??0,side==='l'?[grip,0]:[0,grip]);}
  rig.root.updateMatrixWorld(true);
  const p=rig.root.getObjectByName('gear-glove-'+side).parent,hand=p.getObjectByName('art-hero-hand'),tool=p.getObjectByName('tool:'+kind);
  const handle=tool.children[0];assert.equal(handle.geometry.type,'CylinderGeometry');assert.ok(hand.isSkinnedMesh);const g=handle.geometry,pos=g.attributes.position,index=g.index;
  let tris=[];for(let i=0;i<index.count;i+=3)tris.push(new Triangle(...[0,1,2].map(k=>handle.localToWorld(new V().fromBufferAttribute(pos,index.getX(i+k))))));
  const hg=hand.geometry,skin=hg.attributes.skinIndex,weights=hg.attributes.skinWeight,mins=Array(6).fill(Infinity),counts=Array(6).fill(0),within=Array(6).fill(0),pt=new V(),near=new V();
  for(let i=0;i<hg.attributes.position.count;i++){
   const a=skin.getX(i),b=skin.getY(i),j=weights.getX(i)>=weights.getY(i)?a:b,group=j===0?0:1+Math.floor((j-1)/3);assert.ok(group>=0&&group<6);
   hand.getVertexPosition(i,pt);hand.localToWorld(pt);let d=Infinity;for(const tri of tris)d=Math.min(d,tri.closestPointToPoint(pt,near).distanceTo(pt));mins[group]=Math.min(mins[group],d);counts[group]++;if(d<=.005)within[group]++;
  }
  assert.ok(counts.every(n=>n>0));rows.push({mode,lite,lookName,side,kind,grip,minMm:mins.map(x=>Math.round(x*1e5)/100),within5mm:within,counts});
 }
 }
 live.n(rig);base.n(rig);
}
console.log(JSON.stringify(rows,null,2));
