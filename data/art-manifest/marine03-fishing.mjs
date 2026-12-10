// MARINE-03: original fishing vessel and modular gear studies; no gameplay IDs.
export function buildFishingArt(kind,lod){
 const kinds=["lake-skiff","coastal-skiff","creel","fish-crate","net-bundle","rope-coil","lantern","float-line"];
 if(!kinds.includes(kind)||!["near","mid"].includes(lod))throw Error("invalid fishing asset");
 const near=lod==="near",positions=[],normals=[],colors=[],uv=[],tags={};let tag="hull";
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 const rgb=(h,k=1)=>[16,8,0].map(s=>{let v=(h>>s&255)/255;return Math.min(1,k*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4));});
 function tri(a,b,c,col,out,tex){
 let n=cross(sub(b,a),sub(c,a));if(out&&dot(n,out)<0){[b,c]=[c,b];if(tex)tex=[tex[0],tex[2],tex[1]];n=mul(n,-1);}
 if(Math.hypot(...n)<1e-10)throw Error("degenerate "+tag);n=unit(n);const t=unit(sub(b,a)),v=cross(n,t);
 for(const [i,p] of [a,b,c].entries()){positions.push(...p);normals.push(...n);colors.push(...col);uv.push(...(tex?tex[i]:[dot(p,t),dot(p,v)]));}tags[tag]=(tags[tag]||0)+1;}
 function quad(a,b,c,d,col,out,tex){const n=unit(cross(sub(b,a),sub(c,a))),u=unit(sub(b,a)),v=cross(n,u),t=tex||[a,b,c,d].map(p=>[dot(p,u),dot(p,v)]);tri(a,b,c,col,out,[t[0],t[1],t[2]]);tri(a,c,d,col,out,[t[0],t[2],t[3]]);}
 function box(x,y,z,w,h,l,col){const v=[];for(const Y of [-1,1])for(const Z of [-1,1])for(const X of [-1,1])v.push([x+X*w/2,y+Y*h/2,z+Z*l/2]);for(const f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])quad(...f.map(i=>v[i]),col);}
 function tube(points,r,K,col,closed=false){
 const rings=[];for(let i=0;i<points.length;i++){
 const p=points[i],a=points[closed?(i+points.length-1)%points.length:Math.max(0,i-1)],b=points[closed?(i+1)%points.length:Math.min(points.length-1,i+1)],axis=unit(sub(b,a)),ref=Math.abs(axis[1])>.94?[1,0,0]:[0,1,0],u=unit(cross(axis,ref)),v=cross(axis,u),ring=[];
 for(let j=0;j<K;j++){let a=j*2*Math.PI/K;ring.push(add(p,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}rings.push(ring);
 }
 for(let i=0;i<(closed?points.length:points.length-1);i++){const k=(i+1)%points.length;for(let j=0;j<K;j++){let q=(j+1)%K;quad(rings[i][j],rings[i][q],rings[k][q],rings[k][j],col,sub(rings[i][j],points[i]));}}
 if(!closed)for(const i of [0,points.length-1])for(let j=0;j<K;j++)tri(points[i],rings[i][j],rings[i][(j+1)%K],col,sub(points[i],points[i===0?1:i-1]));
 }
 function revolve(spec,K,col){const p=(i,j)=>[spec[i][1]*Math.cos(j*2*Math.PI/K),spec[i][0],spec[i][2]*Math.sin(j*2*Math.PI/K)];for(let i=0;i<spec.length-1;i++)for(let j=0;j<K;j++){const a=(j+.5)*2*Math.PI/K;quad(p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j),col,[Math.cos(a),0,Math.sin(a)]);}}
 function loop(y,rx,rz,r,hex){const K=near?16:8;const p=Array.from({length:K},(_,i)=>{let a=i*2*Math.PI/K;return [rx*Math.cos(a),y,rz*Math.sin(a)];});tube(p,r,near?5:4,rgb(hex),true);}
 let sockets={},L,W;
 if(kind.endsWith("skiff")){
 const sea=kind==="coastal-skiff";L=sea?5.4:4.45;W=sea?1.72:1.48;const R=near?12:6,Z=near?24:12;
 const outline=[[0,.67],[.12,.91],[.30,1],[.57,.94],[.78,.72],[.92,.35],[1,.045]];
 const half=t=>{for(let i=1;i<outline.length;i++){let [a,x]=outline[i-1],[b,y]=outline[i];if(t<=b)return W/2*(x+(y-x)*(t-a)/(b-a));}return W*.0225;};
 const ts=[...new Set([...outline.map(x=>x[0]),...Array.from({length:Z+1},(_,i)=>i/Z)])].sort((a,b)=>a-b),top=sea?.47:.38,depth=sea?.87:.71;
 const sheer=t=>top+.06*Math.max(0,1-2*t)**3+(sea?.22:.15)*Math.max(0,2*t-1)**3;
 function p(t,j,inner){const a=-Math.PI/2+j*Math.PI/R,s=Math.sin(a),c=Math.cos(a),w=half(t);return [s*(w-(inner?Math.min(.038,w*.45):0)),sheer(t)-depth*(.48+.52*Math.sin(Math.PI*t)**.6)*c+(inner?.038*c:0),(t-.5)*L+(inner?(t===0?.025:t===1?-.025:0):0)];}
 for(let i=0;i<ts.length-1;i++)for(let j=0;j<R;j++){
 const a=ts[i],b=ts[i+1],theta=-Math.PI/2+(j+.5)*Math.PI/R,rad=[Math.sin(theta),-Math.cos(theta),0],edge=j===0||j===R-1,col=edge?(sea?0x315b57:0x584435):j===1||j===R-2?(sea?0x708579:0x9c7747):0x705033;
 const t=[[a*L,j/R*W],[a*L,(j+1)/R*W],[b*L,(j+1)/R*W],[b*L,j/R*W]];
 quad(p(a,j,false),p(a,j+1,false),p(b,j+1,false),p(b,j,false),rgb(col,.92+.08*(j%3)/2),rad,t);
 quad(p(a,j,true),p(a,j+1,true),p(b,j+1,true),p(b,j,true),rgb(0xa88756,.93+.07*(j%3)/2),mul(rad,-1),t);}
 tag="rim";for(let i=0;i<ts.length-1;i++)for(const j of [0,R])quad(p(ts[i],j,false),p(ts[i+1],j,false),p(ts[i+1],j,true),p(ts[i],j,true),rgb(0x60452e),[0,1,0]);
 tag="transom";for(const t of [0,1])for(const inner of [false,true]){const c=[0,sheer(t)-.075,(t-.5)*L+(inner?(t===0?.025:-.025):0)],out=[0,0,(t===0?-1:1)*(inner?-1:1)];for(let j=0;j<R;j++)tri(c,p(t,j,inner),p(t,j+1,inner),rgb(0x8c6b46),out);tri(c,p(t,0,inner),p(t,R,inner),rgb(0x8c6b46),out);}
 tag="floor";for(let i=0;i<7;i++)box((i-3)*W*.094,.066,-.17,W*.089,.055,L*.52,rgb(0xa28254,.92+i*.012));
 tag="thwarts";for(const z of [-L*.25,L*.12])box(0,.29,z,half(z/L+.5)*1.79,.064,.24,rgb(0xb18b55));
 tag="cleats";for(const z of [-L*.37,L*.37]){box(0,.36,z,.11,.16,.11,rgb(0x694b30));box(0,.445,z,.22,.045,.075,rgb(0x5f4430));}
 tag="rowlocks";for(const s of [-1,1]){box(s*(half(.62)-.028),top+.015,L*.12,.11,.13,.12,rgb(0x705134));if(near)for(const d of [-1,1])box(s*(half(.62)-.028)+d*.04,top+.095,L*.12,.023,.075,.07,rgb(0x58534a));}
 tag="workbench";box(0,.22,L*.31,half(.81)*1.55,.06,.45,rgb(0x92734b));
 sockets={rower:[0,.322,L*.12],sternSeat:[0,.322,-L*.25],oarL:[-half(.62)+.028,top+.11,L*.12],oarR:[half(.62)-.028,top+.11,L*.12],crate:[-.25,.094,-.18],creel:[.25,.094,-.18],net:[0,.25,L*.31],rope:[0,.25,L*.38],lantern:[.32,.322,-L*.25],floatLine:[0,.25,L*.26]};
 }else if(kind==="fish-crate"){
 L=.62;W=.42;tag="base";for(let i=0;i<4;i++)box((i-1.5)*.10,.025,0,.094,.05,.62,rgb(0xb08c56));
 tag="slats";for(const s of [-1,1])for(let i=0;i<3;i++){box(s*.20,.091+i*.075,0,.035,.062,.62,rgb(0x947043));box(0,.091+i*.075,s*.293,.38,.062,.034,rgb(0x9e794b));}
 tag="corners";for(const x of [-.177,.177])for(const z of [-.268,.268])box(x,.137,z,.048,.224,.048,rgb(0x765232));sockets={carry:[0,.24,0],contents:[0,.05,0]};
 }else if(kind==="creel"){
 L=.42;W=.34;const K=near?16:8;tag="basket";revolve([[.015,.12,.16],[.08,.17,.21],[.26,.155,.195],[.31,.12,.15]],K,rgb(0xb6965e));tag="basket-bottom";box(0,.018,0,.24,.032,.32,rgb(0x987649));
 tag="weave";for(let i=0;i<(near?7:3);i++){const y=.06+i*(.21/(near?6:2)),f=1-Math.abs(y-.15)*.8;loop(y,.17*f,.21*f,.008,0x8c7044);}
 tag="lid";box(0,.315,0,.245,.04,.31,rgb(0xa38150));tag="handle";tube([[-.11,.33,0],[-.08,.43,0],[0,.46,0],[.08,.43,0],[.11,.33,0]],.014,near?6:4,rgb(0x87633b));sockets={carry:[0,.46,0]};
 }else if(kind==="net-bundle"){
 L=.62;W=.46;tag="folded-net";const K=near?12:8;revolve([[.01,.15,.23],[.055,.23,.31],[.15,.18,.25],[.21,.10,.14]],K,rgb(0x8b8062));tag="net-core";box(0,.106,0,.20,.208,.28,rgb(0x8b8062));
 tag="mesh-strands";for(let i=0;i<(near?7:3);i++){const p=[];for(let j=0;j<(near?12:8);j++){let t=j/((near?12:8)-1),x=(i/(near?6:2)-.5)*.31+.025*Math.sin(t*12+i),z=(t-.5)*.49,y=.19-.35*x*x-.7*z*z;p.push([x,y,z]);}tube(p,.006,4,rgb(0xb4a47c));}
 tag="float";for(let i=0;i<3;i++)box((i-1)*.13,.19,-.17,.07,.045,.05,rgb(0xb47d48));sockets={carry:[0,.21,0]};
 }else if(kind==="rope-coil"){
 L=.34;W=.34;tag="rope";const count=near?64:28;const p=Array.from({length:count+1},(_,i)=>{let t=i/count,a=t*2*Math.PI*3.2,r=.04+.11*t;return [r*Math.cos(a),.018+.025*t,r*Math.sin(a)];});tube(p,.012,near?5:4,rgb(0xbca070));sockets={carry:[0,.06,0]};
 }else if(kind==="lantern"){
 L=.16;W=.16;tag="base";box(0,.025,0,.16,.05,.16,rgb(0x45443c));tag="amber-panel";box(0,.145,0,.112,.19,.112,rgb(0xc79645));
 tag="frame";for(const x of [-.064,.064])for(const z of [-.064,.064])box(x,.145,z,.014,.22,.014,rgb(0x45443c));tag="cap";box(0,.265,0,.16,.04,.16,rgb(0x45443c));tag="handle";tube([[-.05,.28,0],[-.05,.35,0],[0,.37,0],[.05,.35,0],[.05,.28,0]],.009,near?6:4,rgb(0x45443c));sockets={hang:[0,.37,0]};
 }else{
 L=.82;W=.13;tag="line";tube([[0,.018,-.41],[.015,.022,-.2],[0,.025,0],[-.015,.022,.2],[0,.018,.41]],.007,near?6:4,rgb(0xb09a6e));tag="floats";for(let i=0;i<5;i++)box(0,.04,(i-2)*.16,.11,.07,.08,rgb(i%2?0x9a4936:0xc5a06a));sockets={endA:[0,.018,-.41],endB:[0,.018,.41]};
 }
 return {kind,lod,L,W,waterline:0,positions,normals,colors,uv,tags,sockets};
}

// Authoring-only loadout positions. No inventory/physics coupling.
export function fishingLoadout(kind,mode='net'){
 if(!['lake-skiff','coastal-skiff'].includes(kind)||!['net','line','empty'].includes(mode))throw Error('loadout');
 const m=buildFishingArt(kind,'near');if(mode==='empty')return [];
 return [['fish-crate','crate'],['creel','creel'],['lantern','lantern'],[mode==='net'?'net-bundle':'float-line','net']].map(([asset,socket])=>({asset,socket,translation:m.sockets[socket],yaw:asset==='float-line'?Math.PI/2:0}));
}
