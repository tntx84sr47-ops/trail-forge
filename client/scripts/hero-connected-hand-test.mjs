import assert from 'node:assert/strict';
import {connectedHand,handDigits} from '../src/render/gfx/hero-connected-hand.mjs';
import {digitPose} from '../src/render/gfx/hero-hand-study.mjs';
const point=(p,i)=>p.slice(i*3,i*3+3);
const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
const area=(p,ids)=>{const [a,b,c]=ids.map(i=>point(p,i));return Math.hypot(...cross(b.map((v,k)=>v-a[k]),c.map((v,k)=>v-a[k])))/2;};
const rotate=(p,r)=>{const [a,b,c]=r,[x,y,z]=p,cz=Math.cos(c),sz=Math.sin(c),cy=Math.cos(b),sy=Math.sin(b),cx=Math.cos(a),sx=Math.sin(a);const u=cz*x-sz*y,v=sz*x+cz*y,w=cy*u+sy*z,t=-sy*u+cy*z;return [w,cx*v-sx*t,sx*v+cx*t];};
let faces=0,posedFaces=0,minArea=Infinity,minRatio=Infinity,maxRatio=0,low=0;
const validation={faces:0,min:Infinity,max:0,low:0};
for(const side of [-1,1])for(const detail of ['near','mid']){
 const h=connectedHand(side,detail),n=h.positions.length/3,m=h.indices.length/3,edges=new Map(),links=Array.from({length:n},()=>new Map()),rest=[];
 assert.equal(n,detail==='near'?786:586);assert.equal(m,2*n-4);
 for(let i=0;i<n;i++){const w=h.skinWeights.slice(i*4,i*4+4);assert.ok(w.every(x=>x>=0&&x<=1)&&Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-12&&h.skinIndices.slice(i*4,i*4+4).every(x=>x>=0&&x<16));}
 for(let i=0;i<h.indices.length;i+=3){const ids=h.indices.slice(i,i+3),a=area(h.positions,ids);assert.ok(a>1e-9);minArea=Math.min(minArea,a);rest.push(a);faces++;
  for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],c=ids[(j+2)%3],key=a<b?a+':'+b:b+':'+a,list=edges.get(key)??[];list.push(a<b?1:-1);edges.set(key,list);const l=links[a];for(const [x,y] of [[b,c],[c,b]]){const p=l.get(x)??[];p.push(y);l.set(x,p);}}
 }
 assert.ok([...edges.values()].every(x=>x.length===2&&x[0]+x[1]===0));assert.equal(n-edges.size+m,2);
 for(const l of links){const seen=new Set(),stack=[l.keys().next().value];while(stack.length){const i=stack.pop();if(seen.has(i))continue;seen.add(i);stack.push(...l.get(i));}assert.equal(seen.size,l.size);assert.ok([...l.values()].every(x=>x.length===2));}
 const digits=handDigits(side);
 for(const heldOut of [false,true])for(let k=0;k<(heldOut?20:21);k++)for(const speed of heldOut?[.85,2.55]:[0,3.4]){
  const grip=(k+(heldOut?.5:0))/20,poses=digits.map((_,i)=>digitPose(i,side,grip,speed)),p=[];
  for(let i=0;i<n;i++){
   const src=point(h.positions,i),dst=[0,0,0];
   for(let j=0;j<4;j++){const b=h.skinIndices[i*4+j],w=h.skinWeights[i*4+j];if(!w)continue;let v=src.slice();if(b){const d=Math.floor((b-1)/3),bone=(b-1)%3,{x,y,z,length}=digits[d],step=length/3;v=[v[0]-x,v[1]-y+bone*step,v[2]-z];for(let l=bone;l>=0;l--){v=rotate(v,poses[d][l]);if(l>0)v[1]-=step;}v=[v[0]+x,v[1]+y,v[2]+z];}for(let q=0;q<3;q++)dst[q]+=v[q]*w;}
   p.push(...dst);
  }
  for(let i=0;i<h.indices.length;i+=3){const ratio=area(p,h.indices.slice(i,i+3))/rest[i/3];assert.ok(Number.isFinite(ratio)&&ratio>0);if(heldOut){validation.min=Math.min(validation.min,ratio);validation.max=Math.max(validation.max,ratio);if(ratio<.15)validation.low++;validation.faces++;}else{minRatio=Math.min(minRatio,ratio);maxRatio=Math.max(maxRatio,ratio);if(ratio<.15)low++;posedFaces++;}}
 }
}
assert.equal(posedFaces,229824);assert.equal(validation.faces,218880);assert.ok(minArea>3e-6&&minRatio>.11&&maxRatio<4.3&&low<=60);assert.ok(validation.min>.11&&validation.max<4.3&&validation.low<=50);
console.log({faces,posedFaces,minArea,minRatio,maxRatio,low,validation});
