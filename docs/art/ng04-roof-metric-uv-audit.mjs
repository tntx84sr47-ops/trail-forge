import { readFileSync } from 'node:fs';
import { edits,capture } from './ng04-authored-surface-source.mjs';
import { authoredSurfaceLabels } from '../../client/src/render/gfx/village-authored-surfaces.mjs';
import { roofMetricUV } from '../../client/src/render/gfx/village-roof-metric-uv.mjs';
function audit(name,p,roofMetricUV) {
 const pos=p.pos.map(Math.fround),nor=p.nor.map(Math.fround),labels=p.surface,oldUv=[];
 for(let i=0;i<labels.length;i++){const [x,y,z]=pos.slice(i*3,i*3+3),[nx,ny,nz]=nor.slice(i*3,i*3+3).map(Math.abs);oldUv.push((nx>ny&&nx>nz?z:x)/1.7,(ny>=nx&&ny>=nz?z:y)/1.7);}
 const old=new Float32Array(oldUv),uv=roofMetricUV(name,pos,nor,labels,old);if(!uv)throw Error("uv failed "+name);
 let tris=0,oldStretch=0,newStretch=0,oldWorst=0,newWorst=0,checks=0,nonRoof=0;const ok=(v,m)=>{checks++;if(!v)throw Error(m+" "+name)};
 for(let i=0;i<labels.length;i+=3){
  if(labels[i]!==2&&labels[i]!==3){for(let j=0;j<6;j++)ok(uv[i*2+j]===old[i*2+j],"nonroof mutation");nonRoof++;continue;}
  tris++;
  for(const [a,b] of [[0,1],[1,2],[2,0]]){
   const len=Math.hypot(...[0,1,2].map(j=>pos[(i+a)*3+j]-pos[(i+b)*3+j]));if(len<1e-7)throw Error("degenerate");
   const ratio=u=>Math.hypot(u[(i+a)*2]-u[(i+b)*2],u[(i+a)*2+1]-u[(i+b)*2+1])*1.7/len;
   const er=Math.abs(ratio(old)-1),nr=Math.abs(ratio(uv)-1);if(er>.05)oldStretch++;if(nr>.05)newStretch++;oldWorst=Math.max(er,oldWorst);newWorst=Math.max(nr,newWorst);ok(nr<.0001,"metric");
  }
 }
 return {tris,oldStretch,newStretch,oldWorst,newWorst,checks,nonRoof};
}
const gen=readFileSync('scripts/gen-models.mjs','utf8'),patch=readFileSync('docs/art/NG04-live-glb-rake-board-review.patch','utf8');
const old=patch.split('\n').filter(l=>l.startsWith('-')&&!l.startsWith('---')).map(l=>l.slice(1)).join('\n'),nu=patch.split('\n').filter(l=>l.startsWith('+')&&!l.startsWith('+++')).map(l=>l.slice(1)).join('\n');
if(!gen.includes(old))throw Error('original generator required');
for(const source of [gen,gen.replace(old,nu)]){const models=capture(edits.reduce((s,[a,b])=>{if(s.split(a).length!==2)throw Error('source drift');return s.replace(a,b)},source));for(const [name,m] of Object.entries(models)){const p=m.prims.get('main'),l=authoredSurfaceLabels(name,p.pos,p.nor,p.col);if(!l||!l.every((v,i)=>v===p.surface[i]))throw Error('label mismatch');console.log(name,JSON.stringify(audit(name,p,roofMetricUV)));}}
