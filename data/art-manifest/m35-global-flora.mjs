// V10.14-ART: global flora silhouettes in meters; original stylized studies.
export const GLOBAL_FLORA=["fan_palm","broadleaf","heather","conifer_sapling","agave","tussock"];
const tau=2*Math.PI,sat=x=>Math.max(0,Math.min(1,x)),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a));
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function globalPlant(kind,seed=42,lod=0){
 if(!GLOBAL_FLORA.includes(kind)||!Number.isSafeInteger(seed)||![0,1].includes(lod))throw Error("invalid global flora");
 const r=rng(seed),positions=[],colors=[],uv=[],indices=[],flex=[],parts=[];
 const add=(p,c,u,v,w)=>{positions.push(...p);colors.push(...c.map(sat));uv.push(u,v);flex.push(sat(w));return positions.length/3-1;};
 const tri=(a,b,c)=>indices.push(a,b,c),polar=(a,l,y)=>[Math.cos(a)*l,y,Math.sin(a)*l],plus=(a,b)=>a.map((v,i)=>v+b[i]),az=(i,n)=>tau*i/n+(r()-.5)*.28;
 function blade(a,b,width,arch,color,steps,form="elliptic",weight=.6){
  const start=positions.length/3,d=sub(b,a),side=unit([-d[2],0,d[0]]),rows=[];
  for(let j=0;j<steps;j++){const t=j/steps,p=a.map((v,k)=>v+d[k]*t+(k===1?arch*Math.sin(Math.PI*t):0)),w=width*(form==="sword"?1-.83*t:.13+.87*Math.sin(Math.PI*t)**.72),row=[];
   for(const k of [-1,0,1])row.push(add(p.map((v,i)=>v+side[i]*w*k+(i===1?.18*w*(1-Math.abs(k)):0)),color.map(v=>v*(.77+.24*t)*(k===0?1.12:.94)),(k+1)/2,t,weight*t*t));rows.push(row);}
  const end=add(b,color,.5,1,weight);
  for(let j=0;j<steps-1;j++)for(let k=0;k<2;k++){const a=rows[j][k],b=rows[j][k+1],c=rows[j+1][k],d=rows[j+1][k+1];tri(a,b,c);tri(b,d,c);}
  for(let k=0;k<2;k++)tri(rows.at(-1)[k],rows.at(-1)[k+1],end);
  parts.push({kind:"leaf",start,count:positions.length/3-start});
 }
 function stem(a,b,rad,color,sides=5){
  const start=positions.length/3,d=unit(sub(b,a)),right=unit(cross(d,Math.abs(d[1])>.95?[1,0,0]:[0,1,0])),up=cross(right,d);
  for(let j=0;j<2;j++)for(let k=0;k<=sides;k++){const t=tau*(k%sides)/sides,rr=rad*(j?.58:1),p=j?b:a;add(p.map((v,i)=>v+rr*(right[i]*Math.cos(t)+up[i]*Math.sin(t))),color,k/sides,j,0);}
  for(let k=0;k<sides;k++){const a=start+k,b=a+1,c=a+sides+1,d=c+1;tri(a,c,b);tri(b,c,d);}parts.push({kind:"stem",start,count:positions.length/3-start});
 }
 if(kind==="fan_palm"){
  const h=.22+.10*r(),n=lod?4:7,segments=lod?5:9,c=[.085,.245,.055];stem([0,0,0],[0,h,0],.025,[.20,.14,.07]);
  for(let i=0;i<n;i++){const a=az(i,n),base=polar(a,.22,h+.14+.07*r());stem([0,h,0],base,.009,[.13,.24,.045],4);
   for(let j=0;j<segments;j++){const q=a+(j/(segments-1)-.5)*1.65,len=.30*(.78+.22*Math.cos(q-a));blade(base,plus(base,polar(q,len,.055+.08*Math.cos(q-a))),.034,.038,c,lod?2:3,"sword",.85);}}
 }else if(kind==="broadleaf"){
  const n=lod?5:9,h=.30+.10*r();stem([0,0,0],[0,h,0],.018,[.12,.19,.04]);
  for(let i=0;i<n;i++){const a=az(i,n),p=polar(a,.12+(i%3)*.025,.08+h*i/n);stem([0,p[1]-.04,0],p,.005,[.13,.21,.04],4);blade(p,plus(p,polar(a,.20+.08*r(),.055)),.065+.02*r(),.055,[.062,.22,.046],lod?2:5);}
 }else if(kind==="heather"){
  const n=lod?5:9;
  for(let i=0;i<n;i++){const a=az(i,n),end=polar(a,.17+.05*r(),.22+.13*r());stem([0,0,0],end,.006,[.16,.10,.045],4);
   for(let j=1;j<=(lod?3:6);j++){const t=j/(lod?3:6),p=end.map(v=>v*t),q=a+(j%2?1:-1)*1.1;blade(p,plus(p,polar(q,.066,.035)),.014,.012,j===(lod?3:6)?[.34,.12,.24]:[.12,.18,.07],lod?1:2,"elliptic",.45);}}
 }else if(kind==="conifer_sapling"){
  const h=.82+.15*r();stem([0,0,0],[.014,h,0],.035,[.19,.13,.075],lod?4:6);
  for(let level=0;level<(lod?3:5);level++){const y=h*(.19+.14*level),len=.34*(1-.13*level),n=lod?4:6;
   for(let i=0;i<n;i++){const a=az(i,n)+level*.7,p=polar(a,len,y+.07);stem([0,y,0],p,.009,[.14,.16,.07],4);
    for(let j=1;j<=(lod?2:4);j++){const q=j/(lod?2:4),center=[p[0]*q,y+(p[1]-y)*q,p[2]*q],spread=.10*(1-.58*q);for(const sign of [-1,1])blade(center,plus(center,polar(a+sign*.95,spread,.055)),.025,.014,[.055,.145,.08],lod?1:2,"sword",.42);}}}
 }else if(kind==="agave"){
  const n=lod?7:12;for(let i=0;i<n;i++){const a=az(i,n),l=.30+.22*r(),h=.17+.25*r();blade([0,.01,0],polar(a,l,h),.048+.016*r(),.11,[.17,.27,.20],lod?3:6,"sword",.12);}
 }else{
  const n=lod?9:16;for(let i=0;i<n;i++){const a=az(i,n),l=.14+.17*r(),h=.18+.26*r(),p=polar(a,.035*r(),0);blade(p,polar(a,l,h),.008+.007*r(),.09,[.24,.23,.10],lod?2:4,"sword",.9);}
 }
 let radius=0,height=0;for(let i=0;i<positions.length;i+=3){radius=Math.max(radius,Math.hypot(positions[i],positions[i+2]));height=Math.max(height,positions[i+1]);}
 return {kind,lod,positions,colors,uv,indices,flex,parts,radius,height,doubleSided:true};
}
const profile=(palette,counts)=>Object.freeze({palette:Object.freeze(palette),plants:Object.freeze(Object.fromEntries(GLOBAL_FLORA.map((k,i)=>[k,counts[i]])))});
export const WORLD_FLORA_PROFILES=Object.freeze({
 tropical_forest:profile([.12,.16,.075],[4,7,0,0,0,1]),
 temperate_woodland:profile([.16,.115,.065],[0,4,4,2,0,2]),
 boreal_forest:profile([.10,.13,.09],[0,0,3,7,0,2]),
 arid_scrub:profile([.30,.23,.14],[0,0,0,0,7,5]),
 alpine_meadow:profile([.16,.19,.13],[0,0,5,0,0,7]),
 coastal_subtropical:profile([.25,.20,.12],[3,2,0,0,2,5])
});
export function globalFloraPatch(profile,seed=42,cap=4800){
 if(!Object.hasOwn(WORLD_FLORA_PROFILES,profile)||!Number.isSafeInteger(seed)||!Number.isSafeInteger(cap)||cap<0)throw Error("invalid profile");
 const p=WORLD_FLORA_PROFILES[profile],r=rng(seed),objects=[],recipes=[];
 for(let k=0;k<12;k++)for(const kind of GLOBAL_FLORA)if(k<p.plants[kind])recipes.push(kind);
 let triangles=0;
 for(let i=0;i<recipes.length;i++){const kind=recipes[i],meshSeed=seed+i*31,mesh=globalPlant(kind,meshSeed,1),tris=mesh.indices.length/3;
  const x=(i%4-1.5)*1.55+(r()-.5)*.12,z=(Math.floor(i/4)-1)*1.55+(r()-.5)*.12,scale=.85+.15*r(),yaw=r()*tau;
  if(triangles+tris>cap)continue;if(mesh.radius*scale>.70)throw Error("plant exceeds study slot");
  objects.push({kind,meshSeed,lod:1,x,z,scale,yaw,triangles:tris,radius:mesh.radius*scale});triangles+=tris;
 }
 return {profile,seed,objects,triangles,cap,palette:p.palette.slice()};
}
