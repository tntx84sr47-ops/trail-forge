/** Offline seam screen for 8-bit RGB channels. Not a proof of seamless appearance. */
import assert from 'node:assert/strict';
import {SURFACES,bakeMaterial} from './m34-portable-pbr.mjs';
function seamStats(a,n,axis){
 let sum=0,interior=0,max=0,edgeCount=0,innerCount=0;
 const delta=(i,j)=>(Math.abs(a[i]-a[j])+Math.abs(a[i+1]-a[j+1])+Math.abs(a[i+2]-a[j+2]))/3;
 for(let row=0;row<n;row++){const ix=k=>axis===0?(k*n+row)*4:(row*n+k)*4;const e=delta(ix(0),ix(n-1));sum+=e;max=Math.max(max,e);edgeCount++;
  for(let k=1;k<n;k++){interior+=delta(ix(k),ix(k-1));innerCount++;}}
 return {edgeMean:sum/edgeCount,interiorMean:interior/innerCount,edgeMax:max};
}
let count=0,worst=0,worstLabel='';
for(const id of Object.keys(SURFACES))for(const g of [0,2,4])for(const condition of [1,.25]){
 const a=bakeMaterial(id,256,g,42,condition);
 for(const k of ['albedo','normal','orm'])for(const axis of [0,1]){
  const s=seamStats(a[k],256,axis),bound=3*s.interiorMean+1;
  assert.ok(s.edgeMean<=bound,id+' '+k+' seam '+JSON.stringify(s));
  const ratio=s.edgeMean/bound;
  if(ratio>worst){worst=ratio;worstLabel=id+' '+k+' '+axis;}
  count++;
 }
}
console.log('M3.4 seam screen:',count,'checks; max fraction of heuristic bound',worst.toFixed(3),worstLabel);
