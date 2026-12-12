// H08 local folded fabric sash detail, one starter outfit.
function build(){
 const req=(v,m)=>{if(!v)throw Error(m)},sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/len(a)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 // Local frame: x tangent to waist, y up, z away from tunic. Origin is outer sash surface.
 // One folded central knot cover and two asymmetrical fabric ends; intentionally not a simulated real knot.
 const specs=[
 {name:"Tail_Long",path:[[-.009,-.003,.010],[-.022,-.025,.019],[-.026,-.061,.023],[-.017,-.106,.028],[-.024,-.157,.034],[-.035,-.206,.040]],width:[.025,.030,.039,.041,.037,.030],twist:[-.35,-.26,.05,.27,.12,-.24],fold:[.002,.004,.005,.004,.003,.002],samples:36},
 {name:"Tail_Short",path:[[.010,-.002,.020],[.024,-.021,.028],[.043,-.052,.040],[.052,-.087,.044],[.049,-.125,.047],[.061,-.158,.051]],width:[.023,.031,.038,.036,.034,.027],twist:[.25,.40,.22,-.12,-.32,-.47],fold:[.002,.004,.005,.004,.003,.002],samples:30},
 {name:"Knot_Cover",path:[[-.037,.006,.004],[-.026,.018,.010],[-.010,.023,.019],[.008,.014,.034],[.020,-.001,.037],[.026,-.014,.023],[.036,-.009,.008]],width:[.028,.034,.039,.032,.029,.025,.028],twist:[-.12,-.35,-.55,-.38,.25,.5,.15],fold:[.001,.003,.0035,.004,.003,.002,.001],samples:28}
 ];
 const cat=(a,t)=>{let n=a.length-1,s=clamp(t,0,1)*n,i=Math.min(n-1,Math.floor(s)),u=s-i,p=a[Math.max(i-1,0)],q=a[i],r=a[i+1],v=a[Math.min(i+2,n)];return q.map((x,k)=>.5*((2*x)+(-p[k]+r[k])*u+(2*p[k]-5*x+4*r[k]-v[k])*u*u+(-p[k]+3*x-3*r[k]+v[k])*u*u*u))},scalar=(a,t)=>cat(a.map(x=>[x]),t)[0];
 const P=[],UV=[],F=[],parts=[],sideN=10,thick=.0011,addV=(p,uv)=>{P.push(p);UV.push(uv);return P.length-1};
 for(const s of specs){
  const first=F.length,V0=P.length,M=s.samples,centers=Array.from({length:M+1},(_,i)=>cat(s.path,i/M)),arc=[0];
  for(let i=1;i<=M;i++)arc.push(arc[i-1]+len(sub(centers[i],centers[i-1])));
  const rows=[];
  for(let j=0;j<=M;j++){
   const t=j/M,p=centers[j],tangent=unit(sub(cat(s.path,Math.min(1,t+.0002)),cat(s.path,Math.max(0,t-.0002)))),ref=[0,0,1],w0=unit(cross(tangent,ref)),n0=unit(cross(w0,tangent)),a=scalar(s.twist,t),w=add(mul(w0,Math.cos(a)),mul(n0,Math.sin(a))),n=add(mul(n0,Math.cos(a)),mul(w0,-Math.sin(a))),width=scalar(s.width,t),fold=scalar(s.fold,t);
   req(width>.015&&dot(n,ref)>.35,"bad ribbon frame");
   // Rounded closed cross-section with top/bottom layers and short sides.
   const ring=[];
   for(let k=0;k<=sideN;k++){let u=-1+2*k/sideN;ring.push([u,1])}
   for(let k=sideN;k>=0;k--){let u=-1+2*k/sideN;ring.push([u,-1])}
   const ids=[];for(let k=0;k<=ring.length;k++){
    const [u,sg]=ring[k%ring.length],wave=fold*(.65*Math.cos(u*2.6*Math.PI+.6*Math.sin(7*t))+.35*Math.cos(u*5.2+t*9))*(1-.15*Math.abs(u)),endWiggle=j===M&&s.name!=="Knot_Cover"?.0015*Math.sin(u*8+s.samples):0,pt=add(add(add(p,mul(w,u*width/2)),mul(n,wave+sg*thick/2)),mul(tangent,endWiggle));
    ids.push(addV(pt,[(k/ring.length)*(2*width+2*thick)/.064,arc[j]/.064]));
   }rows.push(ids);
  }
  const K=rows[0].length-1;
  for(let j=0;j<M;j++)for(let k=0;k<K;k++){let a=rows[j][k],b=rows[j][k+1],c=rows[j+1][k],d=rows[j+1][k+1];F.push([a,c,b],[b,c,d])}
  // Cap using a strip, not a fan, avoiding zero-area collinear triangles.
  for(const [j,rev] of [[0,true],[M,false]])for(let k=0;k<sideN;k++){let a=rows[j][k],b=rows[j][k+1],c=rows[j][K-1-k],d=rows[j][K-2-k];F.push(...(rev?[[a,b,c],[b,d,c]]:[[a,c,b],[b,c,d]]))}
  // Orient each closed component by signed volume, preserving its per-corner UV.
  let volume=F.slice(first).reduce((s,f)=>s+dot(P[f[0]],cross(P[f[1]],P[f[2]]))/6,0);
  if(volume<0){for(let i=first;i<F.length;i++)F[i]=[F[i][0],F[i][2],F[i][1]];volume=-volume}
  parts.push({name:s.name,first,count:F.length-first,vertices:P.length-V0,centerline_length_m:arc.at(-1),volume_m3:volume});
 }
 const W=new Map(),ids=P.map(p=>{let k=p.map(x=>Math.round(x*1e9)).join(",");if(!W.has(k))W.set(k,W.size);return W.get(k)}),E=new Map();let minArea=Infinity;
 for(const f of F){const area=len(cross(sub(P[f[1]],P[f[0]]),sub(P[f[2]],P[f[0]])))/2;minArea=Math.min(minArea,area);for(let j=0;j<3;j++){let a=ids[f[j]],b=ids[f[(j+1)%3]],k=a<b?a+","+b:b+","+a,e=E.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;E.set(k,e)}}
 const bad=[...E.values()].filter(e=>e[0]!==2||e[1]!==0).length;req(!bad&&minArea>1e-12&&parts.every(p=>p.volume_m3>0),"closed topology "+bad+" "+minArea);
 const bounds=[0,1,2].map(k=>[Math.min(...P.map(p=>p[k])),Math.max(...P.map(p=>p[k]))]);req(bounds[2][0]>=0,"behind local anchor");
 const fmt=x=>x.toFixed(9),obj="# H08 soft cloth sash detail, LOCAL metres x=tangent y=up z=outward, not fitted\nmtllib sash.mtl\n"+P.map(p=>"v "+p.map(fmt).join(" ")).join("\n")+"\n"+UV.map(p=>"vt "+p.map(fmt).join(" ")).join("\n")+"\n"+parts.map(g=>"g H08_Sash_"+g.name+"\nusemtl H08_DarkWoolReview\n"+F.slice(g.first,g.first+g.count).map(f=>"f "+f.map(i=>(i+1)+"/"+(i+1)).join(" ")).join("\n")).join("\n")+"\n";
 const mtl="newmtl H08_DarkWoolReview\nKd 1 1 1\nKs 0.025 0.025 0.025\nNs 4\nmap_Kd ../materials/starter-textiles-review/dark-wool-basecolor.png\n";
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="860" height="510" viewBox="0 0 860 510"><rect width="860" height="510" fill="#eee8de"/><g font-family="sans-serif" fill="#33291f"><text x="20" y="28" font-size="20">H08 soft sash knot and folded tails — actual mesh</text><text x="20" y="48" font-size="12">Local attachment study. No waist band or tunic drape in this view.</text>'+[["front",p=>[220+p[0]*1500,118-p[1]*1500,p[2]]],["three-quarter",p=>[625+(p[0]*.75-p[2]*.66)*1500,118-p[1]*1500,p[0]*.66+p[2]*.75]]].map(([name,fn])=>{const draw=F.map(f=>{let p=f.map(i=>P[i]),v=p.map(fn),n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0]))),sh=.48+.52*Math.max(0,dot(n,unit([-.3,.65,.9])));return {v,z:v.reduce((s,p)=>s+p[2],0)/3,rgb:[104,77,57].map(x=>Math.round(x*sh))}}).sort((a,b)=>a.z-b.z);return '<text x="'+(name==="front"?32:460)+'" y="78" font-size="14">'+name+'</text>'+draw.map(q=>'<polygon points="'+q.v.map(v=>v.slice(0,2).map(x=>x.toFixed(1)).join(",")).join(" ")+'" fill="rgb('+q.rgb.join(",")+')" stroke="none"/>').join("")}).join("")+'<text x="20" y="485" font-size="12">Geometry-only painter projection, not a Blender material render. Knot intersections and body fit remain unverified.</text></g></svg>';
 return {obj,mtl,svg,stats:{status:"LOCAL_SASH_DETAIL_ART_CANDIDATE_NOT_FITTED",vertices:P.length,triangles:F.length,welded_vertices:W.size,bad_oriented_edges:bad,min_triangle_area_m2:minArea,thickness_m:thick,bounds_m:bounds,parts,limitations:"Three separate closed folded ribbons sculpted as knot cover and tails, not physically tied or simulated. Component overlap not tested, no body, band or tunic fit, no cloth physics, weight transfer, Blender/game or visual approval."}};
}
import {mkdirSync,writeFileSync} from 'node:fs';import {join} from 'node:path';const out=process.argv[2];if(!out)throw Error('usage: node generate.mjs OUT');mkdirSync(out,{recursive:true});const x=build();for(const [n,v] of Object.entries({'sash.obj':x.obj,'sash.mtl':x.mtl,'views.svg':x.svg,'receipt.json':JSON.stringify(x.stats,null,2)+'\n'}))writeFileSync(join(out,n),v);
