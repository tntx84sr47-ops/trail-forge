import fs from 'node:fs';
import assert from 'node:assert/strict';
function audit(s){
const errors=[],routes=[],views=[];const d=(x,z,r)=>Math.hypot(Math.max(r[0]-x,0,x-r[2]),Math.max(r[1]-z,0,z-r[3])); const inside=(x,z,r)=>x>=r[0]&&x<=r[2]&&z>=r[1]&&z<=r[3]; const b=s.bounds; const ids=new Set();
for(const p of s.parts){if(ids.has(p.id))errors.push("duplicate:"+p.id);ids.add(p.id);if(p.rect.length!==4||!p.rect.every(Number.isFinite)||p.rect[0]>=p.rect[2]||p.rect[1]>=p.rect[3]||!Number.isFinite(p.h)||p.h<=0||!inside(p.rect[0],p.rect[1],b)||!inside(p.rect[2],p.rect[3],b))errors.push("invalid-part:"+p.id);}
for(let i=0;i<s.parts.length;i++)for(let j=i+1;j<s.parts.length;j++){const a=s.parts[i],c=s.parts[j],r=a.rect,t=c.rect;const overlap=Math.min(r[2],t[2])-Math.max(r[0],t[0])>1e-8&&Math.min(r[3],t[3])-Math.max(r[1],t[1])>1e-8;if(overlap)errors.push("overlap:"+a.id+":"+c.id);}
for(const r of s.routes){let min=Infinity,n=0,bad=0,near="";for(let i=1;i<r.points.length;i++){const [a,z]=r.points[i-1],[c,w]=r.points[i],steps=Math.max(1,Math.ceil(Math.hypot(c-a,w-z)/.05));for(let k=0;k<=steps;k++){const x=a+(c-a)*k/steps,y=z+(w-z)*k/steps;n++;let clearance=Math.min(x-b[0],b[2]-x,y-b[1],b[3]-y,y-s.seaEdgeZ);for(const p of s.parts){const v=d(x,y,p.rect);if(v<clearance){clearance=v;if(v<min)near=p.id;}}if(clearance<min)min=clearance;if(clearance+1e-8<r.radius)bad++;}}if(bad)errors.push("blocked-route:"+r.id);routes.push({id:r.id,samples:n,minClearance:+min.toFixed(3),required:r.radius,bad,nearestPart:near});}
for(const v of s.views){let blockers=new Set();const n=Math.ceil(Math.hypot(...v.target.map((a,i)=>a-v.eye[i]))/.05);for(let i=0;i<=n;i++){const [x,y,z]=v.eye.map((a,j)=>a+(v.target[j]-a)*i/n);for(const p of s.parts)if(y<=p.h&&inside(x,z,p.rect))blockers.add(p.id);}if(blockers.size)errors.push("blocked-view:"+v.id);views.push({id:v.id,samples:n+1,blockers:[...blockers]});}
return {errors,routes,views,parts:s.parts.length};
}
const scene=JSON.parse(fs.readFileSync(new URL('./scene.json',import.meta.url),'utf8'));
const report=audit(scene);
assert.deepEqual(report.errors,[]);
const negative=JSON.parse(JSON.stringify(scene));
negative.parts.push({id:'deliberate-block',rect:[3,-7,5,-6],h:3});
const bad=audit(negative);
assert(bad.errors.includes('blocked-route:shore-to-north-gate'));
assert(bad.errors.includes('blocked-view:shore-reveal'));
console.log(JSON.stringify(report,null,2));
