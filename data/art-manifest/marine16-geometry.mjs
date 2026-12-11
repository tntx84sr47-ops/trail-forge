// Original Trail Frontier ART candidate. Metres, Y up, bow +Z, waterline y=0. No game state.
export function buildMarine(kind,lod){
 if(!["rowboat","ferry"].includes(kind)||!["near","mid"].includes(lod))throw Error("invalid marine recipe");
 const ferry=kind==="ferry",near=lod==="near",L=ferry?6.48:3.6,W=ferry?2.25:1.25,top=ferry?.35:.30,depth=ferry?.78:.69;
 const P=[],N=[],C=[],U=[],tags={};let tag="hull";
 const lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
 const color=(hex,shade=1)=>[0,8,16].reverse().map(s=>Math.min(1,lin(((hex>>s)&255)/255)*shade));
 const sub=(a,b)=>a.map((x,i)=>x-b[i]);const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function tri(a,b,c,col){const n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n);if(d<1e-9)throw Error("degenerate "+tag);for(const v of [a,b,c]){P.push(...v);N.push(...n.map(x=>x/d));C.push(...col);U.push(v[0],v[2]);}tags[tag]=(tags[tag]||0)+1;}
 function quad(a,b,c,d,col,flip=false){if(flip){tri(a,c,b,col);tri(a,d,c,col);}else{tri(a,b,c,col);tri(a,c,d,col);}}
 function box(x,y,z,w,h,l,col,angle=0){const co=Math.cos(angle),si=Math.sin(angle),v=[];for(const Y of [-1,1])for(const Z of [-1,1])for(const X of [-1,1])v.push([x+X*w/2*co+Z*l/2*si,y+Y*h/2,z-X*w/2*si+Z*l/2*co]);for(const f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])quad(...f.map(i=>v[i]),col);}
 const profile=ferry?[[0,.72],[.10,.90],[.22,1],[.78,1],[.90,.90],[1,.72]]:[[0,.76],[.16,.98],[.39,1],[.63,.91],[.82,.67],[.94,.31],[1,.075]];
 function width(t){for(let i=1;i<profile.length;i++){const [a,x]=profile[i-1],[b,y]=profile[i];if(t<=b)return W/2*(x+(y-x)*(t-a)/(b-a));}return W/2*profile.at(-1)[1];}
 const Z=near?(ferry?28:24):(ferry?12:12),R=near?12:6;
 // Include all profile breakpoints so full beam and end shapes survive both LODs.
 const stations=[...new Set([...Array.from({length:Z+1},(_,i)=>i/Z),...profile.map(p=>p[0])])].sort((a,b)=>a-b);
 function point(t,j,inside=false){const a=-Math.PI/2+j*Math.PI/R,half=width(t),s=Math.sin(a),c=Math.cos(a);const lift=ferry?.025*Math.abs(2*t-1)**5:.11*Math.max(0,2*t-1)**3+.035*Math.max(0,1-2*t)**3;return [s*(half-(inside?Math.min(.038,half*.36):0)),top+lift-(inside?.90:1)*depth*c,(t-.5)*L+(inside?(t===0?.025:t===1?-.025:0):0)];}
 for(let i=0;i<stations.length-1;i++)for(let j=0;j<R;j++){const a=stations[i],b=stations[i+1],shade=.91+.09*((j*7+3)%5)/4;const paint=ferry?(j<2||j>=R-2?0x42645e:0x63422b):(j<2||j>=R-2?0x805b35:0x694328);
 quad(point(a,j),point(a,j+1),point(b,j+1),point(b,j),color(paint,shade));
 if(!ferry)quad(point(a,j,true),point(a,j+1,true),point(b,j+1,true),point(b,j,true),color(0x997448,shade),true);}
 if(!ferry){tag="rim";for(let i=0;i<stations.length-1;i++)for(const j of [0,R]){const a=stations[i],b=stations[i+1];quad(point(a,j),point(b,j),point(b,j,true),point(a,j,true),color(0xb18a52),j===R);}
 // Solid end walls and inner transom. Fan lies in end plane.
 for(const t of [0,1])for(const inner of [false,true]){const center=[0,top+(t===1?.11:.035)-depth*.34,(t-.5)*L+(inner?(t===0?.025:-.025):0)];for(let j=0;j<R;j++) {const a=point(t,j,inner),b=point(t,j+1,inner);if((t===0)!==inner)tri(center,b,a,color(0x8d663f));else tri(center,a,b,color(0x8d663f));}const a=point(t,0,inner),b=point(t,R,inner);if((t===0)!==inner)tri(center,a,b,color(0x8d663f));else tri(center,b,a,color(0x8d663f));}
 tag="floor";for(let i=0;i<5;i++)box((i-2)*.115,.055, -.12,.109,.05,2.04,color(0x987044,.92+i*.02));
 tag="seats";for(const z of [-.9,.35])box(0,.25,z,width(z/L+.5)*1.72,.06,.23,color(0xb08a55));
 tag="ribs";if(near)for(const t of [.16,.28,.40,.52,.64,.76,.86])for(let j=0;j<R;j++){const a=point(t-.006,j,true),b=point(t-.006,j+1,true),c=point(t+.006,j+1,true),d=point(t+.006,j,true);for(const v of [a,b,c,d]){v[0]*=.97;v[1]+=.013;}quad(a,b,c,d,color(0x765033),true);}
 }else{
 tag="endwalls";for(const t of [0,1]){const center=[0,.08,(t-.5)*L];for(let j=0;j<R;j++){const a=point(t,j),b=point(t,j+1);if(t===0)tri(center,b,a,color(0x674a34));else tri(center,a,b,color(0x674a34));}const a=point(t,0),b=point(t,R);if(t===0)tri(center,a,b,color(0x674a34));else tri(center,b,a,color(0x674a34));}
 tag="deck";const count=near?36:16;for(let i=0;i<count;i++){const a=i/count,b=(i+1)/count,t=(a+b)/2,half=Math.min(width(a),width(b))-.012;box(0,.305,(t-.5)*L,half*2,.09,L/count-.003,color(0xa18053,.91+(i%5)*.025));}
 tag="rails";for(const s of [-1,1]){
 const posts=[-2.35,-1.2,0,1.2,2.35].map(z=>{
 // Use minimum plank width across the post footprint so the base is seated inside the deck.
 let half=Infinity;for(const count of [36,16]){const step=L/count,lo=Math.max(0,Math.floor((z-.035+L/2)/step)),hi=Math.min(count-1,Math.floor((z+.035+L/2)/step));
 for(let i=lo;i<=hi;i++)half=Math.min(half,width(i/count)-.012,width((i+1)/count)-.012);}
 return [s*(half-.05),z];
 });
 for(const [x,z] of posts)box(x,.53,z,.07,.44,.07,color(0x6e5133));
 // Rail ends meet post centres; contiguous segments share the same attachment point.
 for(let i=1;i<posts.length;i++){const [ax,az]=posts[i-1],[bx,bz]=posts[i];box((ax+bx)/2,.735,(az+bz)/2,.075,.065,Math.hypot(bx-ax,bz-az)+.035,color(0x765638),Math.atan2(bx-ax,bz-az));}
 }
 tag="cleats";for(const z of [-2.8,2.8])for(const s of [-1,1]){box(s*.59,.39,z,.12,.08,.12,color(0x67482c));box(s*.59,.45,z,.19,.045,.075,color(0x4d3927));}
 }
 tag="rowlocks";for(const s of [-1,1]){const x=s*(ferry?1.03:.60),z=ferry?-1.0:.35,y=ferry?.43:.34;box(x,y-.055,z,.10,.10,.12,color(0x694b2d));if(near){for(const d of [-1,1])box(x+d*.042,y+.015,z,.025,.09,.07,color(0x554e43));}}
 const sockets=ferry?{oarL:[-1.03,.43,-1],oarR:[1.03,.43,-1],rider0:[0,.45,-1.4],rider1:[0,.45,-.3],rider2:[0,.45,.8],horse0:[-.5,.35,1.3],horse1:[.5,.35,1.3],horse2:[0,.35,.1],cart:[0,.35,1.4]}:{oarL:[-.60,.34,.35],oarR:[.60,.34,.35],rower:[0,.45,.35],passenger:[0,.45,-.9]};
 return {kind,lod,L,W,waterline:0,positions:P,normals:N,colors:C,uv:U,tags,sockets};
}
export function buildOar(lod){if(!["near","mid"].includes(lod))throw Error("lod");const P=[],N=[],C=[],U=[];function tri(a,b,c,col){let u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],d=Math.hypot(...n);if(d<1e-10)throw Error("degenerate oar");for(const p of [a,b,c]){P.push(...p);N.push(...n.map(x=>x/d));C.push(...col);U.push(p[0],p[1]);}}const rings=[[-1.4,.055,.012],[-1.32,.10,.017],[-1.05,.115,.019],[-.78,.044,.025],[-.65,.029,.029],[.64,.027,.027],[.72,.036,.036],[.78,.026,.026]],K=lod==="near"?12:6;const pt=(i,j)=>[rings[i][1]*Math.cos(j*2*Math.PI/K),rings[i][0],rings[i][2]*Math.sin(j*2*Math.PI/K)];for(let i=0;i<rings.length-1;i++)for(let j=0;j<K;j++){let a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1),col=i<3?[.36,.23,.105]:[.47,.31,.15];tri(a,b,c,col);tri(a,c,d,col);}for(const i of [0,rings.length-1])for(let j=0;j<K;j++){let a=pt(i,j),b=pt(i,j+1),c=[0,rings[i][0],0];if(i===0)tri(c,a,b,[.34,.22,.1]);else tri(c,b,a,[.34,.22,.1]);}return {positions:P,normals:N,colors:C,uv:U,sockets:{pivot:[0,0,0],blade:[0,-1.13,0],grip:[0,.69,0]}};}
