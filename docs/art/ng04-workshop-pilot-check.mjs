import {readFileSync} from 'node:fs';
import {workshopSource,workshopVariant,layout,doorAudit,porchAudit} from './ng04-workshop-pilot-source.mjs';
import {changes} from './ng04-facade-recess-source.mjs';
import {doorSource} from './ng04-house-a-entry-source.mjs';
import {edits,capture} from './ng04-authored-surface-source.mjs';
import {interiorTags} from './ng04-interior-material-provenance.mjs';
import {authoredSurfaceLabels} from '../../client/src/render/gfx/village-authored-surfaces.mjs';
function parse(a){const d=new DataView(a.buffer,a.byteOffset,a.byteLength);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==a.length)throw Error("bad GLB");const n=d.getUint32(12,true),j=JSON.parse(String.fromCharCode(...a.subarray(20,20+n))),bin=28+n;const prims=new Map();for(const p of j.meshes[0].primitives){const arr=k=>{const ac=j.accessors[p.attributes[k]],v=j.bufferViews[ac.bufferView];if(ac.componentType!==5126||ac.type!=="VEC3")throw Error("bad attribute");return Array.from({length:ac.count*3},(_,i)=>d.getFloat32(bin+(v.byteOffset||0)+(ac.byteOffset||0)+i*4,true));};prims.set(j.materials[p.material].name,{pos:arr("POSITION"),nor:arr("NORMAL"),col:arr("COLOR_0")});}return {prims};}
function meshClearance(layout,m,base){
 const rad=.35,step=.025,{inner,anchors,floor}=layout,positions=m.prims.get("main").pos.slice(base.prims.get("main").pos.length);
 // Conservative projection of added triangles in standing body-height range, not full capsule or shell.
 const tris=[];for(let i=0;i<positions.length;i+=9){const v=[positions.slice(i,i+3),positions.slice(i+3,i+6),positions.slice(i+6,i+9)];if(Math.max(...v.map(p=>p[1]))<=floor+.025||Math.min(...v.map(p=>p[1]))>floor+1.75)continue;const p=v.map(p=>[p[0],p[2]]);tris.push({p,l:Math.min(...p.map(p=>p[0])),r:Math.max(...p.map(p=>p[0])),b:Math.min(...p.map(p=>p[1])),t:Math.max(...p.map(p=>p[1]))});}
 function dist2(x,z,t){const q=[x,z],p=t.p;const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const c=[cross(p[0],p[1],q),cross(p[1],p[2],q),cross(p[2],p[0],q)];if(Math.abs(cross(...p))>1e-12&&(c.every(x=>x>=0)||c.every(x=>x<=0)))return 0;let min=Infinity;for(let i=0;i<3;i++){const a=p[i],b=p[(i+1)%3],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,k=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;min=Math.min(min,(x-a[0]-k*dx)**2+(z-a[1]-k*dz)**2);}return min;}
 function valid(x,z){if(x<inner.x0+rad||x>inner.x1-rad||z<inner.z0+rad||z>inner.z1-rad)return false;return !tris.some(t=>x>t.l-rad&&x<t.r+rad&&z>t.b-rad&&z<t.t+rad&&dist2(x,z,t)<rad*rad);}
 const nx=Math.floor((inner.x1-inner.x0)/step)+1,nz=Math.floor((inner.z1-inner.z0)/step)+1,xy=(i,j)=>[inner.x0+i*step,inner.z0+j*step],idx=(x,z)=>[Math.round((x-inner.x0)/step),Math.round((z-inner.z0)/step)];
 const q=[idx(...anchors.entry)];if(!valid(...xy(...q[0])))throw Error("entry blocked");const seen=new Set([q[0].join(",")]);for(let k=0;k<q.length;k++){const [i,j]=q[k];for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj,key=a+","+b;if(a<0||b<0||a>=nx||b>=nz||seen.has(key)||!valid(...xy(a,b)))continue;seen.add(key);q.push([a,b]);}}
 const reached=Object.fromEntries(Object.entries(anchors).map(([k,p])=>[k,valid(...p)&&seen.has(idx(...p).join(","))]));return {projectedTriangles:tris.length,reachableCells:seen.size,anchors:reached,gridStep:step,assumedRadius:rad};
}
function stepAudit(m){
 let previous=0,maxRise=0,maxDrop=0,missing=0,levels=new Set();
 // Sample downward on centerline, only below .4m. Flat ground at y=0 assumed.
 for(let j=0;j<=124;j++){const z=2.70-j*.0125,x=-1.25;let best=0;
 for(const p of m.prims.values())for(let i=0;i<p.pos.length;i+=9){const [ax,ay,az,bx,by,bz,cx,cy,cz]=p.pos.slice(i,i+9);const den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(den)<1e-12)continue;const a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den,b=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den,c=1-a-b;if(Math.min(a,b,c)<-1e-8)continue;const y=a*ay+b*by+c*cy;if(y<=.4&&y>best)best=y;}
 maxRise=Math.max(maxRise,best-previous);maxDrop=Math.max(maxDrop,previous-best);if(z<1.61&&best<.30)missing++;levels.add(Math.round(best*1000)/1000);previous=best;}
 return {samples:125,maxRise,maxDrop,levels:[...levels],missingInnerFloor:missing,assumedFlatGround:true};
}
function apply(s,e){for(const [a,b] of e){if(s.split(a).length!==2)throw Error("drift "+a);s=s.replace(a,b);}return s;}
const gen=readFileSync('scripts/gen-models.mjs','utf8'),facade=apply(gen,changes),models={};let labels=0;for(const n of ['closed','open']){const m=models[n]=parse(readFileSync('docs/art/ng04-interior-preview/workshop_pilot_'+n+'.glb'));const p=m.prims.get('main'),expected=capture(apply(workshopVariant(facade,n==='open',doorSource,workshopSource),[...edits,...interiorTags.slice(0,2),interiorTags.at(-1)])).workshop.prims.get('main').surface;const l=authoredSurfaceLabels('workshop',p.pos,p.nor,p.col);if(!l||l.length!==expected.length||!l.every((x,i)=>x===expected[i]))throw Error('labels');labels+=l.length;}
const door=doorAudit(models.closed,models.open),paths=meshClearance(layout,models.open,{prims:new Map([['main',{pos:[]}]])}),step=stepAudit(models.open);if(door.blockedOpen||!door.blockedClosed||Object.values(paths.anchors).some(v=>!v)||step.maxRise>.15||step.maxDrop>.15||step.missingInnerFloor)throw Error('audit');console.log(JSON.stringify({labels,door,paths,step},null,2));

const porch=porchAudit(models.closed,models.open);if(porch.blockedOpen||!porch.blockedClosed)throw Error('porch approach');console.log(JSON.stringify({porch}));
