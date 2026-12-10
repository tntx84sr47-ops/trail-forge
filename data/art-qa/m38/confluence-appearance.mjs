// Local graph-connected confluence treatment. No hydrology or geometry mutations.
// Use actual shared Float32 positions, not a distance field bridging dry ground.
const clamp=v=>Math.max(0,Math.min(1,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
export function confluenceAppearance(water,{radius=6,passes=3}={}){
 if(!Number.isFinite(radius)||radius<=0||radius>20||!Number.isInteger(passes)||passes<1||passes>8)throw Error('confluence options');
 const vertices=new Map(),records={};
 for(const kind of ['lake','rivers']){
  const m=water[kind],n=m.p.length/3;if(!Number.isInteger(n)||n%3||m.col.length!==n*3||m.flow.length!==n*2||m.roughness.length!==n||m.foam.length!==n)throw Error('mesh layout');
  const rows=[];for(let i=0;i<n;i++){
   const p=m.p.slice(i*3,i*3+3).map(Math.fround),id=p.join(','),color=m.col.slice(i*3,i*3+3).map(Math.fround),speed=Math.hypot(...m.flow.slice(i*2,i*2+2)),rough=m.roughness[i];
   if(![...p,...color,speed,rough,m.depth[i]].every(Number.isFinite))throw Error('vertex');
   if(!vertices.has(id))vertices.set(id,{id,p,color,depth:m.depth[i],speed,rough,kinds:new Set(),adj:new Map(),distance:Infinity});
   const v=vertices.get(id);v.kinds.add(kind);rows.push(v);
  }
  for(let i=0;i<n;i+=3)for(let k=0;k<3;k++){const a=rows[i+k],b=rows[i+(k+1)%3],d=Math.hypot(...a.p.map((v,j)=>v-b.p[j]));if(d>0){a.adj.set(b.id,d);b.adj.set(a.id,d);}}
  records[kind]=rows;
 }
 const seeds=[...vertices.values()].filter(v=>v.kinds.size===2),queue=[];
 for(const v of seeds){v.distance=0;queue.push(v);}
 // Bounded relaxation along existing wet triangles only.
 while(queue.length){const v=queue.shift();for(const [id,d] of v.adj){const q=vertices.get(id),next=v.distance+d;if(next<=radius&&next+1e-9<q.distance){q.distance=next;queue.push(q);}}}
 const active=[...vertices.values()].filter(v=>v.distance<=radius),values=new Map(active.map(v=>[v.id,v.speed]));
 for(let i=0;i<passes;i++){const next=new Map();for(const v of active){let sum=v.speed,weight=1;for(const [id,d] of v.adj){const q=vertices.get(id),w=1/Math.max(.15,d);sum+=(values.get(id)??q.speed)*w;weight+=w;}next.set(v.id,sum/weight);}for(const [id,v] of next)values.set(id,v);}
 const out={},stats={seeds:seeds.length,active:active.length,unique:vertices.size,changed:0,maxColorDelta:0,maxRoughnessDelta:0,edges:0,maxSpeedJumpBefore:0,maxSpeedJumpAfter:0,meanSpeedJumpBefore:0,meanSpeedJumpAfter:0};
 const revised=new Map();
 for(const v of vertices.values()){
  const w=Number.isFinite(v.distance)?1-smooth(v.distance/radius):0,s=v.speed+( (values.get(v.id)??v.speed)-v.speed)*w;
  // Only a small current-related colour/roughness adjustment. Depth palette remains the base.
  const delta=smooth(s/.9)-smooth(v.speed/.9),strength=.10*w;
  const color=v.color.map((x,k)=>Math.fround(clamp(x+strength*delta*[-.12,.16,.22][k])));
  const rough=Math.fround(clamp(v.rough+.06*delta*w));
  revised.set(v.id,{color,rough,speed:s});
  const dc=Math.hypot(...color.map((x,k)=>x-v.color[k])),dr=Math.abs(rough-Math.fround(v.rough));if(dc>1e-7||dr>1e-7)stats.changed++;
  stats.maxColorDelta=Math.max(stats.maxColorDelta,dc);stats.maxRoughnessDelta=Math.max(stats.maxRoughnessDelta,dr);
 }
 for(const v of active)for(const [id] of v.adj){const q=vertices.get(id);if(q.distance<=radius&&id<v.id)continue;const a=Math.abs(v.speed-q.speed),b=Math.abs(revised.get(v.id).speed-revised.get(id).speed);stats.edges++;stats.maxSpeedJumpBefore=Math.max(stats.maxSpeedJumpBefore,a);stats.maxSpeedJumpAfter=Math.max(stats.maxSpeedJumpAfter,b);stats.meanSpeedJumpBefore+=a;stats.meanSpeedJumpAfter+=b;}
 if(stats.edges){stats.meanSpeedJumpBefore/=stats.edges;stats.meanSpeedJumpAfter/=stats.edges;}
 for(const kind of ['lake','rivers']){const m=water[kind],col=[],roughness=[];for(const v of records[kind]){const r=revised.get(v.id);col.push(...r.color);roughness.push(r.rough);}out[kind]={...m,col,roughness};}
 return {...out,stats,seeds:seeds.map(v=>v.p)};
}
