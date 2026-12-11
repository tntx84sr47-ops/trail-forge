import assert from 'node:assert/strict';
import {villageBuildingArt,BUILDING_FOOTPRINT} from './regional-village-current.ts';
const half={house:2.3,warehouse:2.6,market:2.6,hall:3.3,forge:1.9,workshop:1.9,tower:1.8};
const kind={house:'house',warehouse:'barn',market:'barn',hall:'barn',forge:'forge',workshop:'forge',tower:'watchtower'};
let results=[];
for(const [type,r] of Object.entries(half))for(const region of ['meadow','forest','lake','ridge','lighthouse'])for(const material of ['wood','stone','metal']){
 const k=kind[type],g=villageBuildingArt(k,region,'near',material),[w,d]=BUILDING_FOOTPRINT[k],s=Math.min(1,2*r/Math.max(w,d)); const a=g.attributes.position;let mx=0,out=0;
 for(let i=0;i<a.count;i++){let dist=Math.hypot(a.getX(i),a.getZ(i))*s;assert(Number.isFinite(dist));mx=Math.max(mx,dist);if(dist>r+1e-6)out++;}
 const slices=[.6,.9,1.5].map(y=>{let max=0,segments=0;for(let i=0;i<a.count;i+=3){const v=[0,1,2].map(j=>[a.getX(i+j)*s,a.getY(i+j)*s,a.getZ(i+j)*s]);for(let j=0;j<3;j++){const A=v[j],B=v[(j+1)%3];if((A[1]<=y&&B[1]>=y)||(B[1]<=y&&A[1]>=y)){if(A[1]===B[1])continue;let t=(y-A[1])/(B[1]-A[1]);let x=A[0]+(B[0]-A[0])*t,z=A[2]+(B[2]-A[2])*t;max=Math.max(max,Math.hypot(x,z));segments++;}}}return {y,max,extra:max-r,segments}});
 results.push({type,region,material,verts:a.count,r,scale:s,maxRadius:mx,out,extra:mx-r,ratio:mx/r,slices});g.dispose();
}
console.log(JSON.stringify({cases:results.length,vertices:results.reduce((n,x)=>n+x.verts,0),outsideCases:results.filter(x=>x.out).length,rows:Object.keys(half).map(type=>{const xs=results.filter(x=>x.type===type);return {type,r:half[type],maxRadius:Math.max(...xs.map(x=>x.maxRadius)),maxExtra:Math.max(...xs.map(x=>x.extra)),outsideMin:Math.min(...xs.map(x=>x.out)),outsideMax:Math.max(...xs.map(x=>x.out)),vertsMin:Math.min(...xs.map(x=>x.verts)),vertsMax:Math.max(...xs.map(x=>x.verts))}}),results}));
