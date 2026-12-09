// Scene-specific vertex colour candidate; not a replacement for M3.5 PBR textures.
// Local actual water triangles control bank colour, not global lake elevation.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
export function baselineTerrainColor(g,h,ny){
 const s=1-ny,w=g.meta.waterLevel;
 return h<w-.4?[.08,.15,.13]:h<w+.6?[.45,.38,.23]:s>.3?[.29,.27,.24]:s>.12?[.25,.18,.10]:[.14+.05*clamp((h-w)/30),.24,.095];
}
export function createBankLookup(water,{radius=6,cell=8}={}){
 if(!Number.isFinite(radius)||radius<=0||radius>20||!Number.isFinite(cell)||cell<=0)throw Error('bank lookup');
 const bins=new Map(),segment=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[2]-a[2],t=clamp(((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1));return {distance:Math.hypot(x-a[0]-t*dx,z-a[2]-t*dz),surface:a[1]+t*(b[1]-a[1])};};
 for(const kind of ['lake','rivers']){
  const m=water[kind];for(let i=0;i<m.indices.length;i+=3){
   const p=m.indices.slice(i,i+3).map(j=>m.p.slice(j*3,j*3+3).map(Math.fround));
   const [a,b,c]=p,det=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);if(Math.abs(det)<1e-12)continue;
   const xs=p.map(v=>v[0]),zs=p.map(v=>v[2]),row={p,det,kind};
   for(let z=Math.floor((Math.min(...zs)-radius)/cell);z<=Math.floor((Math.max(...zs)+radius)/cell);z++)for(let x=Math.floor((Math.min(...xs)-radius)/cell);x<=Math.floor((Math.max(...xs)+radius)/cell);x++){const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(row);}
  }
 }
 return (x,z)=>{
  if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('bank point');
  let best=null;for(const {p,det,kind} of bins.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[]){
   const [a,b,c]=p,dx=x-a[0],dz=z-a[2],u=(dx*(c[2]-a[2])-dz*(c[0]-a[0]))/det,v=((b[0]-a[0])*dz-(b[2]-a[2])*dx)/det;
   const q=u>=0&&v>=0&&u+v<=1?{distance:0,surface:a[1]+u*(b[1]-a[1])+v*(c[1]-a[1])}:[segment(x,z,a,b),segment(x,z,b,c),segment(x,z,c,a)].reduce((a,b)=>a.distance<=b.distance?a:b);
   if(q.distance<=radius&&(!best||q.distance<best.distance))best={...q,kind};
  }return best;
 };
}
export function bankTerrainColor(g,p,n,lookup){
 const [x,h,z]=p,slope=clamp(1-n[1]),q=lookup(x,z),alt=clamp((h-g.meta.waterLevel)/30);
 // Smooth grass -> exposed soil -> stone transitions, no hard elevation sand band.
 const grass=[.13+.04*alt,.23+.025*alt,.09],soil=[.25,.18,.10],stone=[.29,.27,.24];
 let color=mix(mix(grass,soil,smooth(.08,.22,slope)),stone,smooth(.20,.38,slope)),weight=0;
 if(q){const above=h-(q.surface-.03),horizontal=1-smooth(1,6,q.distance),vertical=1-smooth(.45,2.2,Math.max(0,above));weight=horizontal*vertical;
  const mud=[.105,.115,.077],sand=[.34,.285,.17],bank=mix(mud,sand,smooth(-.3,.55,above));
  color=mix(color,bank,weight);
 }
 return {color:color.map(Math.fround),weight,distance:q?.distance??null};
}
export function bankTerrainPalette(g,patch,water){
 const lookup=createBankLookup(water),before=[],after=[],stats={vertices:patch.p.length/3,baselineSandFar:0,bankVertices:0,changed:0,maxDelta:0};
 for(let i=0;i<patch.p.length;i+=3){
  const p=patch.p.slice(i,i+3),n=patch.norm.slice(i,i+3),a=baselineTerrainColor(g,p[1],n[1]).map(Math.fround),b=bankTerrainColor(g,p,n,lookup);
  if(a[0]===Math.fround(.45)&&b.distance===null)stats.baselineSandFar++;
  if(b.weight>.001)stats.bankVertices++;
  const d=Math.hypot(...a.map((v,k)=>v-b.color[k]));if(d>1e-6)stats.changed++;stats.maxDelta=Math.max(stats.maxDelta,d);
  before.push(...a);after.push(...b.color);
 }return {before,after,stats};
}
// Separate review-only patch. Existing canonical receipt stays unchanged.
export function applyBankPalette(doc,colors,encode){
 const d=JSON.parse(JSON.stringify(doc)),p=d.meshes[0].primitives[0],a=d.accessors[p.attributes.COLOR_0],v=d.bufferViews[a.bufferView];
 if(a.type!=='VEC3'||a.componentType!==5126||colors.length!==a.count*3||v.byteLength!==colors.length*4)throw Error('color layout');
 const b=new Uint8Array(colors.length*4),dv=new DataView(b.buffer);
 colors.forEach((x,i)=>{if(!Number.isFinite(x)||x<0||x>1)throw Error('color range');dv.setFloat32(i*4,x,true);});
 d.buffers[v.buffer]={byteLength:b.length,uri:'data:application/octet-stream;base64,'+encode(b)};
 d.extras={...d.extras,bankPalette:'M3.8 local bank vertex colour review; not native accepted'};
 return d;
}
