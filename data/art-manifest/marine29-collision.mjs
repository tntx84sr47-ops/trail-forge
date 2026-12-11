import {marine26Prepare,marine26TriangleHit,marine26Transform} from './marine26-exact.mjs';
// Offline narrow phase over actual deformed skin triangles. Grid is only a conservative broad phase.
export function marine29Rows(primitives){
 const rows=[];for(const p of primitives)for(let i=0;i<p.I.length;i+=3){const v=p.I.slice(i,i+3).map(k=>p.P[k]),lo=[0,1,2].map(k=>Math.min(...v.map(x=>x[k]))),hi=[0,1,2].map(k=>Math.max(...v.map(x=>x[k])));rows.push({p:v,lo,hi,tag:['cloth','skin','leather','sole'][p.material]??String(p.material),index:i/3});}return rows;
}
export function marine29Grid(rows,size=.15){
 const bins=new Map(),cells=(r,fn)=>{const a=r.lo.map(v=>Math.floor((v-1e-8)/size)),b=r.hi.map(v=>Math.floor((v+1e-8)/size));for(let x=a[0];x<=b[0];x++)for(let y=a[1];y<=b[1];y++)for(let z=a[2];z<=b[2];z++)fn(x+','+y+','+z);};
 for(let i=0;i<rows.length;i++)cells(rows[i],k=>{if(!bins.has(k))bins.set(k,[]);bins.get(k).push(i);});
 return {rows,cells,bins};
}
export function marine29Contacts(grid,other){
 const counts={},vertices={},seen=new Set();let pairs=0,hits=0;
 for(const b of other){seen.clear();grid.cells(b,k=>{for(const i of grid.bins.get(k)??[])seen.add(i);});
 for(const i of seen){const a=grid.rows[i];if(!a.lo.every((v,k)=>v<=b.hi[k]+1e-9&&a.hi[k]>=b.lo[k]-1e-9))continue;pairs++;if(!marine26TriangleHit(a.p,b.p))continue;hits++;const key=a.tag+'/'+b.tag;counts[key]=(counts[key]??0)+1;}
 }
 return {hits,pairs,counts};
}
export function marine29OarRows(mesh,pose){return marine26Prepare(mesh).map(t=>{const p=t.p.map(v=>marine26Transform(v,pose.direction).map((x,k)=>x+pose.pivot[k]));return {...t,p,lo:[0,1,2].map(k=>Math.min(...p.map(x=>x[k]))),hi:[0,1,2].map(k=>Math.max(...p.map(x=>x[k])))};});}
