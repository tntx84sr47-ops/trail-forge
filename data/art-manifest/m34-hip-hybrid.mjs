/** Offline hybrid hip roof: retain complete tiles only near selected seams/eaves.
 * Deck UVs are kept for the matched face bake, not the generic slate_shingles tile.
 */
import {buildHipRoof,polygonArea} from './m34-hip-roof.mjs';
const dist=(p,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/l));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);};
export function faceBounds(f){
 const u=f.poly.map(p=>p[0]),v=f.poly.map(p=>p[1]);
 return {u0:Math.min(...u),u1:Math.max(...u),v0:Math.min(...v),v1:Math.max(...v)};
}
export function buildHybridHipRoof({seed=42,band=.20,mode='seams',budget=3500}={}){
 if(!Number.isFinite(band)||band<0||band>.6||!['seams','eaves','allEdges'].includes(mode)||!Number.isSafeInteger(budget)||budget<26)throw Error('invalid hybrid roof');
 const full=buildHipRoof({seed}),faces=full.faces,g=full.groups[0],selected=new Set(),ranks=[];
 for(const t of full.tiles){
  const f=faces[t.index],eave=Math.min(...f.vertices.map(p=>p[1]));
  let distance=Infinity;
  for(let i=0;i<f.poly.length;i++){
   const j=(i+1)%f.poly.length,isEave=f.vertices[i][1]<=eave+1e-9&&f.vertices[j][1]<=eave+1e-9;
   if(mode==='seams'&&isEave||mode==='eaves'&&!isEave)continue;
   for(const p of t.polygon)distance=Math.min(distance,dist(p,f.poly[i],f.poly[j]));
  }
  if(distance<=band+1e-9)ranks.push({id:t.id,distance});
 }
 const costs=new Map();for(const id of g.triangleTiles)costs.set(id,(costs.get(id)||0)+1);
 let used=g.triangleFaces.filter(f=>f==='deck'||f==='cap').length;
 ranks.sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));
 for(const t of ranks){const cost=costs.get(t.id);if(used+cost<=budget){selected.add(t.id);used+=cost;}}
 const groups=new Map();
 for(let i=0;i<g.triangleFaces.length;i++){
  const role=g.triangleFaces[i],id=g.triangleTiles[i];if(role!=='deck'&&role!=='cap'&&!selected.has(id))continue;
  const material=role==='deck'?'slate_face_'+id.split(':')[0]:'slate';
  if(!groups.has(material))groups.set(material,{material,position:[],normal:[],uv:[],triangleFaces:[],triangleTiles:[]});
  const q=groups.get(material),p=g.position.slice(i*9,i*9+9);q.position.push(...p);q.normal.push(...g.normal.slice(i*9,i*9+9));
  if(role==='deck'){
   const f=faces[Number(id.split(':')[0])],b=faceBounds(f),{origin,U,V}=f.basis;
   for(let j=0;j<3;j++){const a=p.slice(j*3,j*3+3).map((v,k)=>v-origin[k]),dot=(v,w)=>v.reduce((s,x,k)=>s+x*w[k],0);q.uv.push((dot(a,U)-b.u0)/(b.u1-b.u0),(dot(a,V)-b.v0)/(b.v1-b.v0));}
  }else q.uv.push(...g.uv.slice(i*6,i*6+6));
  q.triangleFaces.push(role);q.triangleTiles.push(id);
 }
 return {seed,mode,band,budget,faces,tiles:full.tiles,selected:[...selected],candidates:ranks.length,groups:[...groups.values()],triangles:used,fullTriangles:full.triangles,notes:'Offline per-face bake required for deck. Geometry budget is not GPU timing; selected whole tiles only.'};
}
