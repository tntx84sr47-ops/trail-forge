// MARINE-04 sailing art studies. Y up, +Z bow, metres; sails local to authored origins.
export function sailingSpec(kind){
 const presets={sloop:{L:7.6,W:2.55,deck:.68,draft:.86,masts:[{z:.45,h:5.5}],style:"fore-aft",paint:0x49635a},schooner:{L:12.4,W:3.65,deck:.94,draft:1.18,masts:[{z:-1.42,h:7.2},{z:2.05,h:6.65}],style:"fore-aft",paint:0x365d65},brig:{L:18.5,W:5.4,deck:1.46,draft:1.82,masts:[{z:-2.35,h:10.4},{z:3.1,h:9.65}],style:"square",paint:0x68443a}};
 const s=presets[kind];if(!s)throw Error("unknown sailing study");return {kind,...s};
}
export function buildSailingHull(kind,lod,{movingSpars=false}={}){
 if(!["near","mid"].includes(lod))throw Error("lod");
 const s=sailingSpec(kind),{L,W,deck,draft,masts,style,paint}=s,near=lod==="near",P=[],N=[],C=[],U=[],tags={};let tag="hull";
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 const rgb=(h,k=1)=>[16,8,0].map(sh=>{const x=(h>>sh&255)/255;return Math.min(1,k*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4));});
 function tri(a,b,c,col,out,tex){let n=cross(sub(b,a),sub(c,a));if(out&&dot(n,out)<0){[b,c]=[c,b];if(tex)tex=[tex[0],tex[2],tex[1]];n=mul(n,-1);}if(Math.hypot(...n)<1e-10)throw Error("degenerate "+tag);n=unit(n);const t=unit(sub(b,a)),v=cross(n,t);for(const [i,p] of [a,b,c].entries()){P.push(...p);N.push(...n);C.push(...col);U.push(...(tex?tex[i]:[dot(p,t),dot(p,v)]));}tags[tag]=(tags[tag]||0)+1;}
 function quad(a,b,c,d,col,out,tex){const n=unit(cross(sub(b,a),sub(c,a))),u=unit(sub(b,a)),v=cross(n,u),t=tex||[a,b,c,d].map(p=>[dot(p,u),dot(p,v)]);tri(a,b,c,col,out,[t[0],t[1],t[2]]);tri(a,c,d,col,out,[t[0],t[2],t[3]]);}
 function box(x,y,z,w,h,l,col){const v=[];for(const Y of [-1,1])for(const Z of [-1,1])for(const X of [-1,1])v.push([x+X*w/2,y+Y*h/2,z+Z*l/2]);for(const f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])quad(...f.map(i=>v[i]),col);}
 function rod(a,b,r,K,col){const axis=unit(sub(b,a)),ref=Math.abs(axis[1])>.94?[1,0,0]:[0,1,0],u=unit(cross(axis,ref)),v=cross(axis,u);const pt=(p,i)=>add(p,add(mul(u,r*Math.cos(i*2*Math.PI/K)),mul(v,r*Math.sin(i*2*Math.PI/K))));for(let j=0;j<K;j++){const k=(j+1)%K;quad(pt(a,j),pt(a,k),pt(b,k),pt(b,j),col,sub(pt(a,j),a));tri(a,pt(a,j),pt(a,k),col,mul(axis,-1));tri(b,pt(b,j),pt(b,k),col,axis);}}
 const outline=[[0,.50],[.07,.72],[.18,.93],[.36,1],[.55,.96],[.73,.79],[.88,.49],[.97,.19],[1,.035]];
 const half=t=>{for(let i=1;i<outline.length;i++){const [a,x]=outline[i-1],[b,y]=outline[i];if(t<=b)return W/2*(x+(y-x)*(t-a)/(b-a));}return W*.0175;};
 const R=near?12:6,Z=near?32:14,ts=[...new Set([...outline.map(x=>x[0]),...Array.from({length:Z+1},(_,i)=>i/Z)])].sort((a,b)=>a-b),K=near?8:5;
 const sheer=t=>deck+(.05*L)*Math.pow(Math.abs(2*t-1),5);
 function p(t,j){let a=-Math.PI/2+j*Math.PI/R,c=Math.cos(a),q=Math.sin(a);return [half(t)*q,sheer(t)-(deck+draft)*(.30+.70*Math.pow(Math.sin(Math.PI*t),.45))*c,(t-.5)*L];}
 for(let i=0;i<ts.length-1;i++)for(let j=0;j<R;j++){const a=ts[i],b=ts[i+1],theta=-Math.PI/2+(j+.5)*Math.PI/R,rad=[Math.sin(theta),-Math.cos(theta),0],edge=Math.min(j,R-1-j),col=edge===0?paint:edge===1?0x907148:0x62452f;quad(p(a,j),p(a,j+1),p(b,j+1),p(b,j),rgb(col,.91+.09*(j%4)/3),rad,[[a*L,j/R*W],[a*L,(j+1)/R*W],[b*L,(j+1)/R*W],[b*L,j/R*W]]);}
 tag="ends";for(const t of [0,1]){const c=[0,sheer(t)-(deck+draft)*.15,(t-.5)*L],n=[0,0,t===0?-1:1];for(let j=0;j<R;j++)tri(c,p(t,j),p(t,j+1),rgb(0x715034),n);tri(c,p(t,0),p(t,R),rgb(0x715034),n);}
 tag="deck";for(let i=0;i<ts.length-1;i++){const a=ts[i],b=ts[i+1],za=(a-.5)*L,zb=(b-.5)*L,wa=half(a),wb=half(b),n=near?7:3;for(let j=0;j<n;j++){const q=-1+2*j/n,r=-1+2*(j+1)/n;quad([q*wa,sheer(a),za],[r*wa,sheer(a),za],[r*wb,sheer(b),zb],[q*wb,sheer(b),zb],rgb(0xa38355,.93+.07*(j%4)/3),[0,1,0],[[q*wa,za],[r*wa,za],[r*wb,zb],[q*wb,zb]]);}}
 // Rails follow the hull, rather than crossing the tapered ends.
 tag="rails";const railH=kind==="brig"?.88:kind==="schooner"?.65:.48,num=near?12:6;
 for(const side of [-1,1]){let last=null;for(let i=0;i<=num;i++){let t=.07+.86*i/num,x=side*(half(t)-.065),z=(t-.5)*L,base=[x,sheer(t),z],top=[x,sheer(t)+railH,z];rod(base,top,.042*(W/2.55)**.4,K,rgb(0x62492f));if(last)rod(last,top,.047*(W/2.55)**.4,K,rgb(0x785938));last=top;}}
 tag="keel";box(0,-draft+.10,0,W*.075,.20,L*.58,rgb(0x503a2a));
 tag="rudder";box(0,deck*.05,-L*.49,W*.06,deck+draft*.72,L*.07,rgb(0x61472e));
 tag="hatch";box(0,deck+.12,-L*.09,W*.42,.24,L*.15,rgb(0x765639));for(let i=0;i<5;i++)box((i-2)*W*.079,deck+.26,-L*.09,W*.075,.055,L*.154,rgb(0xa18352));
 tag="helm";box(0,deck+.15,-L*.37,W*.34,.30,.38,rgb(0x8c673e));rod([0,deck+.3,-L*.37],[W*.27,deck+.47,-L*.41],.045,K,rgb(0x5f452c));
 const sockets={helm:[0,deck+.30,-L*.37],hatch:[0,deck+.29,-L*.09],cargoPort:[-W*.26,deck+.02,-L*.06],cargoStarboard:[W*.26,deck+.02,-L*.06],bowMoor:[0,sheer(.91)+.1,L*.41],sternMoor:[0,sheer(.09)+.1,-L*.41],anchor:[W*.34,sheer(.85),L*.35]};
 const rig=[];
 for(const [i,m] of masts.entries()){
  const base=[0,deck,m.z],head=[0,deck+m.h,m.z],r=W*.033;sockets["mast"+i]=base;tag="masts";rod(base,head,r,K,rgb(0x936e43));
  rod([0,deck+m.h*.77,m.z],[0,deck+m.h*1.065,m.z],r*.55,K,rgb(0xa28252));
  tag="standing-rig";for(const side of [-1,1])for(const offset of (near?[-.065,.035]:[-.02])){const t=m.z/L+.5+offset;rod([side*(half(t)-.09),sheer(t)+railH*.55,(t-.5)*L],[0,deck+m.h*.86,m.z],.014*(W/2.55)**.4,near?4:3,rgb(0x554b39));}
  if(style==="square"){for(const [level,f] of [[.81,.92],[.51,1]]){tag="yards";const y=deck+m.h*level,span=W*f;if(!movingSpars)rod([-span,y,m.z],[span,y,m.z],r*.43,K,rgb(0x8c693e));rig.push({id:"mast"+i+"-square"+level,mast:i,type:"square",origin:[0,y,m.z],width:span*1.84,height:m.h*(level===.81?.24:.26),bottomShift:.12*W});}}
  else{tag="booms";const z=m.z-L*(kind==="sloop"?.36:.22),y=deck+m.h*.19;if(!movingSpars)rod([0,y,m.z],[0,y,z],r*.48,K,rgb(0x916b40));rig.push({id:"mast"+i+"-main",mast:i,type:"fore-aft",origin:[0,deck+m.h*.90,m.z],width:m.z-z,height:m.h*.71,bottomShift:0});}
 }
 tag="stays";for(let i=0;i<masts.length;i++){const m=masts[i],a=[0,deck+m.h*.91,m.z],z=i+1<masts.length?masts[i+1].z:L*.47,y=i+1<masts.length?deck+masts[i+1].h*.55:sheer(.97)+.18;rod(a,[0,y,z],.018,near?4:3,rgb(0x65533b));}
 const front=masts.at(-1),jibFoot=sheer(.95)+.25;rig.push({id:"jib",mast:masts.length-1,type:"jib",origin:[0,deck+front.h*.88,front.z],width:L*.45-front.z,height:deck+front.h*.88-jibFoot,bottomShift:0});
 return {kind,lod,L,W,waterline:0,positions:P,normals:N,colors:C,uv:U,tags,sockets,rig};
}
export function buildSail(spec,lod,wind=0.65,reef=0){
 if(!["near","mid"].includes(lod)||!["square","fore-aft","jib"].includes(spec.type)||!Number.isFinite(wind)||!Number.isFinite(reef)||Math.abs(wind)>1||reef<0||reef>.5)throw Error("bad cloth request");
 const P=[],N=[],C=[],U=[],near=lod==="near",nx=near?14:6,ny=near?18:8,triangular=spec.type!=="square",h=spec.height*(1-reef),w=spec.width,sgn=spec.type==="jib"?1:-1;
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function pt(u,v){
  const shape=triangular?(.015+.985*v):(1-.11*v),billow=wind*w*.105*Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
  if(spec.type==="square")return [(u-.5)*w*shape,-v*h,billow+v*spec.bottomShift];
  return [billow,-v*h,sgn*u*w*shape];
 }
 function tri(a,b,c,ta,tb,tc){const n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n);if(d<1e-10)throw Error("cloth degeneracy");for(const [p,t] of [[a,ta],[b,tb],[c,tc]]){P.push(...p);N.push(...n.map(x=>x/d));const seam=Math.abs(t[0]*4-Math.round(t[0]*4))<.035?.86:1;C.push(.78*seam,.70*seam,.55*seam);U.push(...t);}}
 for(let i=0;i<ny;i++)for(let j=0;j<nx;j++){const a=[j/nx,i/ny],b=[(j+1)/nx,i/ny],c=[(j+1)/nx,(i+1)/ny],d=[j/nx,(i+1)/ny];tri(pt(...a),pt(...b),pt(...c),a,b,c);tri(pt(...a),pt(...c),pt(...d),a,c,d);}
 return {kind:spec.id,lod,L:h,W:w,positions:P,normals:N,colors:C,uv:U,tags:{cloth:P.length/9},sockets:{head:[0,0,0]},doubleSided:true};
}
