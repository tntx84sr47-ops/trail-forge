// MARINE-05 original wreck art. Y up; fragments use seabed origin, interior props use floor origin.
export function buildWreck(kind,lod){
 const kinds=["galleon-bow","galleon-stern","hull_rib","mast_fragment","rope_net","cargo_barrel","broken-planks"];
 if(!kinds.includes(kind)||!["near","mid"].includes(lod))throw Error("wreck recipe");
 const near=lod==="near",P=[],N=[],C=[],U=[],tags={};let tag="wood";
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 const rgb=(h,k=1)=>[16,8,0].map(s=>{const v=(h>>s&255)/255;return Math.min(1,k*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4));});
 function tri(a,b,c,col,out,tex){let n=cross(sub(b,a),sub(c,a));if(out&&dot(n,out)<0){[b,c]=[c,b];if(tex)tex=[tex[0],tex[2],tex[1]];n=mul(n,-1);}if(Math.hypot(...n)<1e-10)throw Error("degenerate "+tag);n=unit(n);const u=unit(sub(b,a)),v=cross(n,u);for(const [i,p] of [a,b,c].entries()){P.push(...p);N.push(...n);C.push(...col);U.push(...(tex?tex[i]:[dot(p,u),dot(p,v)]));}tags[tag]=(tags[tag]||0)+1;}
 function quad(a,b,c,d,col,out,tex){const n=unit(cross(sub(b,a),sub(c,a))),u=unit(sub(b,a)),v=cross(n,u),t=tex||[a,b,c,d].map(p=>[dot(p,u),dot(p,v)]);tri(a,b,c,col,out,[t[0],t[1],t[2]]);tri(a,c,d,col,out,[t[0],t[2],t[3]]);}
 function beam(a,b,w,h,col){const axis=unit(sub(b,a)),ref=Math.abs(axis[1])>.93?[1,0,0]:[0,1,0],u=unit(cross(axis,ref)),v=cross(axis,u),corners=p=>[add(p,add(mul(u,-w/2),mul(v,-h/2))),add(p,add(mul(u,w/2),mul(v,-h/2))),add(p,add(mul(u,w/2),mul(v,h/2))),add(p,add(mul(u,-w/2),mul(v,h/2)))],A=corners(a),B=corners(b);
 for(let i=0;i<4;i++){let j=(i+1)%4;quad(A[i],A[j],B[j],B[i],col,sub(A[i],a));}quad(...A,col,mul(axis,-1));quad(...B,col,axis);}
 function rod(a,b,r,K,col){const axis=unit(sub(b,a)),ref=Math.abs(axis[1])>.94?[1,0,0]:[0,1,0],u=unit(cross(axis,ref)),v=cross(axis,u),pt=(p,i)=>add(p,add(mul(u,r*Math.cos(i*2*Math.PI/K)),mul(v,r*Math.sin(i*2*Math.PI/K))));for(let j=0;j<K;j++){let k=(j+1)%K;quad(pt(a,j),pt(a,k),pt(b,k),pt(b,j),col,sub(pt(a,j),a));tri(a,pt(a,j),pt(a,k),col,mul(axis,-1));tri(b,pt(b,j),pt(b,k),col,axis);}}
 const wood=rgb(0x594c39),edge=rgb(0x96794f),dark=rgb(0x343c32),rope=rgb(0x71694e),sockets={};
 if(kind==="galleon-bow"||kind==="galleon-stern"){
 const bow=kind==="galleon-bow",L=bow?9.2:7.4,W=bow?5.8:6.2,R=near?12:6,Z=near?18:9,depth=bow?2.7:2.9;
 // Root is a fragment centre at seabed y=0; no placement implied.
 const width=t=>W*.5*(bow?.96*(1-t)**.62+.04:.70+.30*Math.sin(t*Math.PI*.75));
 const lift=t=>depth*(.86+.22*t),bottom=t=>.20+.38*t;
 const point=(t,j,side,inner=false)=>{const a=j*Math.PI/(2*R),x=width(t)*Math.sin(a),y=bottom(t)+lift(t)*(1-Math.cos(a));return [side*(x-(inner?.105*Math.sin(a):0)),y+(inner?.105*Math.cos(a):0),(t-.5)*L];};
 // Missing cells expose the ribs. Same major fracture silhouette at both LODs.
 const missing=(t,q,side)=>(t<.17&&q>.40&&side===1)||(t<.30&&q>.73)||(t>.35&&t<.68&&q>.58&&side===-1)||(t>.78&&q>.88&&side===1);
 tag="shell";for(let i=0;i<Z;i++)for(let j=0;j<R;j++)for(const side of [-1,1]){
 const a=i/Z,b=(i+1)/Z,q=(j+.5)/R;if(missing((a+b)/2,q,side))continue;
 const theta=(j+.5)*Math.PI/(2*R),out=[side*Math.sin(theta),-Math.cos(theta),0],col=rgb(q>.82?0x6b6a4b:q<.28?0x434d3b:0x65543c,.86+.14*((i*3+j)%5)/4);
 const uv=[[a*L,j/R*depth],[a*L,(j+1)/R*depth],[b*L,(j+1)/R*depth],[b*L,j/R*depth]];
 quad(point(a,j,side),point(a,j+1,side),point(b,j+1,side),point(b,j,side),col,out,uv);
 quad(point(a,j,side,true),point(a,j+1,side,true),point(b,j+1,side,true),point(b,j,side,true),rgb(0x79664b),mul(out,-1),uv);
 // Seal the exposed cell boundaries at holes, gunwale and broken ends.
 for(const [da,dj,A,B] of [[-1,0,[a,j],[a,j+1]],[1,0,[b,j],[b,j+1]],[0,-1,[a,j],[b,j]],[0,1,[a,j+1],[b,j+1]]]){
 const ni=i+da,nj=j+dj;if(nj<0)continue;
 if(ni<0||ni>=Z||nj>=R||missing((ni+.5)/Z,(nj+.5)/R,side)){
 const [ta,ja]=A,[tb,jb]=B;quad(point(ta,ja,side),point(tb,jb,side),point(tb,jb,side,true),point(ta,ja,side,true),edge);
 }}
 }
 tag="frames";const frames=near?10:6;for(let i=0;i<frames;i++){const t=.065+i*.82/(frames-1);for(const side of [-1,1]){const limit=side===1&&i%3===1?.82:1,steps=near?7:4;for(let j=0;j<steps;j++){const a=j/steps*limit,b=(j+1)/steps*limit;const p=q=>{const th=q*Math.PI/2;return [side*(width(t)*Math.sin(th)-.16*Math.sin(th)),bottom(t)+lift(t)*(1-Math.cos(th))+.14,(t-.5)*L];};beam(p(a),p(b),.18,.16,wood);}}}
 tag="keel";beam([0,.18,-L*.48],[0,.56,L*.48],.35,.30,dark);
 tag="deck-remnants";for(const t of [.12,.24,.74,.88]){const z=(t-.5)*L,w=width(t)*.83,y=bottom(t)+lift(t)*.80;beam([-w,y,z],[w,y,z],.16,.19,wood);}
 for(const side of [-1,1])for(let i=0;i<(near?7:4);i++){const t=.09+i*.055,z=(t-.5)*L,w=width(t)*.70,y=bottom(t)+lift(t)*.80;beam([side*w*.40,y,z],[side*w,y+.04,z+.12],.19,.07,edge);}
 tag="splinters";for(let i=0;i<(near?9:4);i++){const t=.08+i*.082,z=(t-.5)*L,side=i%2?1:-1,x=side*width(t)*.84,y=bottom(t)+lift(t)*.75;beam([x,y,z],[x*.94,y+.32+(i%3)*.13,z+.14],.095,.085,edge);}
 sockets.fragmentRoot=[0,0,0];sockets.brokenEnd=[0,.22,-L/2];
 }else if(kind==="hull_rib"){
 tag="frame";const steps=near?12:7;for(const side of [-1,1])for(let i=0;i<steps;i++){const p=t=>[side*(.71+.12*Math.sin(Math.PI*t)),.13+1.82*t,0];beam(p(i/steps),p((i+1)/steps),.18,.20,wood);}
 beam([-.73,1.96,0],[.73,1.96,0],.18,.21,edge);tag="fasteners";if(near)for(const x of [-.76,.76])for(const y of [.43,1.2,1.84])rod([x,y,-.12],[x,y,-.155],.027,6,dark);
 sockets.floor=[0,0,0];
 }else if(kind==="mast_fragment"){
 tag="mast";rod([-.12,.05,0],[.16,2.49,0],.118,near?10:6,wood);tag="yard";rod([-.89,1.77,0],[.89,1.98,0],.064,near?8:5,edge);tag="break";for(let i=0;i<(near?5:3);i++){const x=-.075+i*.048;beam([x+.16,2.35,0],[x+.18,2.58-(i%2)*.11,.02],.039,.045,edge);}
 tag="binding";for(const y of [1.85,1.91,1.97])rod([-.09,y,-.11],[.24,y,-.11],.022,near?5:3,rope);sockets.floor=[0,0,0];
 }else if(kind==="rope_net"){
 // Same wall-hanging envelope as legacy net; lower right strands torn.
 const K=near?5:3,n=near?6:4;tag="rope";for(let i=0;i<n;i++){const x=-.55+1.10*i/(n-1);rod([x,.10+.29*(i>=n-2),.015],[x+.025,1.39,.025],.016,K,rope);}
 for(let j=0;j<n;j++){const y=.15+1.18*j/(n-1);rod([-.55,y,.0],[j===0?.08:.55,y+.025,.018],.015,K,rope);}tag="knots";if(near)for(let i=0;i<n;i++)for(let j=1;j<n;j++){let x=-.55+1.1*i/(n-1),y=.15+1.18*j/(n-1);rod([x-.022,y-.018,.027],[x+.022,y+.018,.027],.018,4,edge);}sockets.hang=[0,1.4,0];
 }else if(kind==="cargo_barrel"){
 const K=near?16:8,ys=[.015,.18,.45,.72,.885],rs=[.295,.324,.335,.324,.295],pt=(i,j)=>[rs[i]*Math.cos(j*2*Math.PI/K),ys[i],rs[i]*Math.sin(j*2*Math.PI/K)];
 tag="staves";for(let i=0;i<ys.length-1;i++)for(let j=0;j<K;j++){let a=(j+.5)*2*Math.PI/K;quad(pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j),rgb(0x68543c,.84+.16*(j%4)/3),[Math.cos(a),0,Math.sin(a)]);}
 tag="lids";for(const i of [0,ys.length-1])for(let j=0;j<K;j++)tri([0,ys[i],0],pt(i,j),pt(i,j+1),wood,[0,i===0?-1:1,0]);
 tag="bands";for(const y of [.20,.70])for(let j=0;j<K;j++){let a=j*2*Math.PI/K,b=(j+1)*2*Math.PI/K,r=.356;quad([r*Math.cos(a),y-.035,r*Math.sin(a)],[r*Math.cos(b),y-.035,r*Math.sin(b)],[r*Math.cos(b),y+.035,r*Math.sin(b)],[r*Math.cos(a),y+.035,r*Math.sin(a)],dark,[Math.cos((a+b)/2),0,Math.sin((a+b)/2)]);}sockets.floor=[0,0,0];
 }else{tag="planks";for(let i=0;i<(near?7:4);i++){let x=(i%3-.9)*.32,z=(i%4-1.5)*.26;beam([x,.065,z-.38],[x+.20*Math.sin(i*2),.10+(i%2)*.07,z+.31],.17,.065,rgb(0x6b5941,.88+(i%3)*.05));}sockets.floor=[0,0,0];}
 return {kind,lod,waterline:0,positions:P,normals:N,colors:C,uv:U,tags,sockets};
}
