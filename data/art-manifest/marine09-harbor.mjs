// MARINE-09 original shoreline props. Ground origin, metres; no collision or gameplay IDs.
export function buildHarborProp(kind,lod){
 const kinds=["mooring-post","fish-rack","boat-cradle","repair-bench","cargo-stack","shore-shelter","net-drying"];
 if(!kinds.includes(kind)||!["near","mid"].includes(lod))throw Error("harbor recipe");
 const near=lod==="near",P=[],N=[],C=[],U=[],tags={};let tag="timber";
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 const rgb=(h,k=1)=>[16,8,0].map(s=>{let x=(h>>s&255)/255;return Math.min(1,k*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4));});
 function tri(a,b,c,col,out,tex){let n=cross(sub(b,a),sub(c,a));if(out&&dot(n,out)<0){[b,c]=[c,b];if(tex)tex=[tex[0],tex[2],tex[1]];n=mul(n,-1);}if(Math.hypot(...n)<1e-10)throw Error("degenerate "+tag);n=unit(n);const u=unit(sub(b,a)),v=cross(n,u);for(const [i,p] of [a,b,c].entries()){P.push(...p);N.push(...n);C.push(...col);U.push(...(tex?tex[i]:[dot(p,u),dot(p,v)]));}tags[tag]=(tags[tag]||0)+1;}
 function quad(a,b,c,d,col,out){const n=unit(cross(sub(b,a),sub(c,a))),u=unit(sub(b,a)),v=cross(n,u),t=[a,b,c,d].map(p=>[dot(p,u),dot(p,v)]);tri(a,b,c,col,out,[t[0],t[1],t[2]]);tri(a,c,d,col,out,[t[0],t[2],t[3]]);}
 function beam(a,b,w,h,col){const axis=unit(sub(b,a)),ref=Math.abs(axis[1])>.93?[1,0,0]:[0,1,0],u=unit(cross(axis,ref)),v=cross(axis,u),corners=p=>[add(p,add(mul(u,-w/2),mul(v,-h/2))),add(p,add(mul(u,w/2),mul(v,-h/2))),add(p,add(mul(u,w/2),mul(v,h/2))),add(p,add(mul(u,-w/2),mul(v,h/2)))],A=corners(a),B=corners(b);for(let i=0;i<4;i++){let j=(i+1)%4;quad(A[i],A[j],B[j],B[i],col,sub(A[i],a));}quad(...A,col,mul(axis,-1));quad(...B,col,axis);}
 function rod(a,b,r,K,col){const axis=unit(sub(b,a)),ref=Math.abs(axis[1])>.94?[1,0,0]:[0,1,0],u=unit(cross(axis,ref)),v=cross(axis,u),p=(x,i)=>add(x,add(mul(u,r*Math.cos(i*2*Math.PI/K)),mul(v,r*Math.sin(i*2*Math.PI/K))));for(let j=0;j<K;j++){let k=(j+1)%K;quad(p(a,j),p(a,k),p(b,k),p(b,j),col,sub(p(a,j),a));tri(a,p(a,j),p(a,k),col,mul(axis,-1));tri(b,p(b,j),p(b,k),col,axis);}}
 const wood=rgb(0x785938),light=rgb(0xa18456),dark=rgb(0x554332),rope=rgb(0xa58b5c),iron=rgb(0x4a4b42),sockets={};
 if(kind==="mooring-post"){
 tag="post";beam([0,.01,0],[0,.87,0],.22,.22,wood);beam([0,.73,0],[0,.83,0],.32,.32,light);
 tag="rope";const K=near?16:8;for(let k=0;k<3;k++)for(let i=0;i<K;i++){let a=i*2*Math.PI/K,b=(i+1)*2*Math.PI/K,r=.19,y=.48+k*.045;rod([r*Math.cos(a),y,r*Math.sin(a)],[r*Math.cos(b),y+.045/K,r*Math.sin(b)],.018,near?5:3,rope);}
 sockets.tie=[0,.55,0];
 }else if(kind==="fish-rack"||kind==="net-drying"){
 const net=kind==="net-drying",w=net?2.2:1.65,H=net?2.05:1.75;tag="frame";
 for(const x of [-w/2,w/2]){beam([x,.04,0],[x,H,0],.12,.12,wood);beam([x,.08,-.42],[x,.08,.42],.13,.13,dark);beam([x,.12,.36],[x,H*.43,0],.085,.085,wood);}
 beam([-w/2,H,0],[w/2,H,0],.12,.13,light);
 if(net){tag="net";const n=near?10:5,m=near?8:4;for(let i=0;i<n;i++){let x=-w*.45+w*.9*i/(n-1);rod([x,H-.12,0],[x+.065,.35+.2*(i%3),.10*Math.sin(i)],.012,near?4:3,rope);}for(let j=0;j<m;j++){let y=.43+(H-.58)*j/(m-1);rod([-w*.44,y,0],[w*.44,y-.07,.03],.011,near?4:3,rope);}}
 else{tag="drying-bars";for(let j=0;j<3;j++)rod([-w*.47,H-.18-j*.38,0],[w*.47,H-.18-j*.38,0],.034,near?6:4,light);tag="fish";for(let i=0;i<(near?7:4);i++){const x=(i/((near?7:4)-1)-.5)*w*.8,y=H-.19-(i%2)*.38;rod([x,y-.34,0],[x,y-.055,0],.054,near?6:4,rgb(i%2?0x8d8c6c:0x9f9270));tri([x-.075,y-.38,0],[x+.075,y-.38,0],[x,y-.29,.016],light,[0,0,1]);tri([x-.075,y-.38,0],[x+.075,y-.38,0],[x,y-.29,-.016],light,[0,0,-1]);}}
 sockets.rail=[0,H,0];
 }else if(kind==="boat-cradle"){
 tag="base";for(const x of [-.72,.72])beam([x,.09,-1.55],[x,.09,1.55],.17,.16,dark);
 for(const z of [-1.05,1.05]){beam([-.83,.18,z],[.83,.18,z],.20,.18,wood);for(const side of [-1,1]){beam([side*.18,.32,z],[side*.72,.69,z],.17,.17,light);beam([side*.67,.20,z],[side*.67,.60,z],.14,.14,wood);}}
 sockets.hullRest=[0,.46,0];
 }else if(kind==="repair-bench"){
 tag="frame";for(const x of [-.82,.82])for(const z of [-.35,.35])beam([x,.035,z],[x,.89,z],.13,.13,wood);
 beam([-1,.29,0],[1,.29,0],.14,.14,dark);
 tag="worktop";for(let i=0;i<5;i++)beam([-1,.94,(i-2)*.17],[1,.94,(i-2)*.17],.165,.085,rgb(0x9e7a4c,.92+i*.018));
 tag="tools";beam([-.5,1.01,.12],[.18,1.01,.12],.045,.04,light);beam([.14,1.025,.02],[.14,1.025,.22],.075,.075,iron);rod([.42,1.02,-.27],[.82,1.02,-.04],.025,near?6:4,dark);
 sockets.work=[0,.99,0];
 }else if(kind==="cargo-stack"){
 tag="boxes";for(const [x,z,y,w,l,h] of [[-.36,0,.29,.65,.75,.55],[.36,.08,.25,.59,.65,.48],[-.31,.04,.78,.54,.60,.40]]){for(let j=0;j<3;j++)beam([x-w*.5,y-h*.5+(j+.5)*h/3,z],[x+w*.5,y-h*.5+(j+.5)*h/3,z],l,h/3-.009,rgb(0x8e6e43,.91+j*.035));for(const side of [-1,1])beam([x+side*w*.43,y-h*.49,z-l*.51],[x+side*w*.43,y+h*.49,z-l*.51],.055,.065,dark);}
 sockets.cargo=[0,.98,0];
 }else{
 tag="posts";for(const x of [-1.35,1.35])for(const z of [-1,1]){const y=z>0?2.1:2.55;beam([x,.01,z],[x,y,z],.15,.15,wood);beam([x,.8,z],[x,y-.16,0],.09,.09,dark);}
 tag="roof";const n=near?12:6;for(let i=0;i<n;i++){let x=-1.57+(i+.5)*3.14/n;beam([x,2.62,-1.22],[x,2.04,1.22],3.14/n-.009,.07,rgb(0x776447,.90+.10*(i%4)/3));}
 tag="lintel";beam([-1.42,2.52,-1],[1.42,2.52,-1],.14,.15,light);beam([-1.42,2.08,1],[1.42,2.08,1],.14,.15,light);
 sockets.shelter=[0,0,0];
 }
 return {kind,lod,positions:P,normals:N,colors:C,uv:U,tags,sockets};
}
