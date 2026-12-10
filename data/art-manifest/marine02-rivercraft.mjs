// MARINE-02: original river craft studies, no gameplay IDs or rules.
export function buildRiverCraft(kind,lod){
 if(!["dugout","ribbed-canoe","log-raft","paddle","pole"].includes(kind)||!["near","mid"].includes(lod))throw Error("invalid river art recipe");
 const near=lod==="near",positions=[],normals=[],colors=[],uv=[],tags={};let tag="hull";
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=a=>mul(a,1/Math.hypot(...a));
 const rgb=(hex,k=1)=>[16,8,0].map(s=>{let v=(hex>>s&255)/255;return Math.min(1,k*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4));});
 function tri(a,b,c,col,expected){let n=cross(sub(b,a),sub(c,a));if(expected&&dot(n,expected)<0){[b,c]=[c,b];n=mul(n,-1);}if(Math.hypot(...n)<1e-10)throw Error("degenerate "+tag);n=unit(n);for(const p of [a,b,c]){positions.push(...p);normals.push(...n);colors.push(...col);uv.push(p[2],p[0]);}tags[tag]=(tags[tag]||0)+1;}
 function quad(a,b,c,d,col,expected){tri(a,b,c,col,expected);tri(a,c,d,col,expected);}
 function box(x,y,z,w,h,l,col){const v=[];for(const Y of [-1,1])for(const Z of [-1,1])for(const X of [-1,1])v.push([x+X*w/2,y+Y*h/2,z+Z*l/2]);for(const f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])quad(...f.map(i=>v[i]),col);}
 function tube(points,r,K,col,closed=false){const ring=[];for(let i=0;i<points.length;i++){const p=points[i],prev=points[closed?(i+points.length-1)%points.length:Math.max(0,i-1)],next=points[closed?(i+1)%points.length:Math.min(points.length-1,i+1)],axis=unit(sub(next,prev)),ref=Math.abs(axis[1])>.94?[1,0,0]:[0,1,0],u=unit(cross(axis,ref)),v=cross(axis,u);ring.push(Array.from({length:K},(_,j)=>add(p,add(mul(u,r*Math.cos(j*2*Math.PI/K)),mul(v,r*Math.sin(j*2*Math.PI/K))))));}
 for(let i=0;i<(closed?points.length:points.length-1);i++){let k=(i+1)%points.length;for(let j=0;j<K;j++){const jj=(j+1)%K;quad(ring[i][j],ring[i][jj],ring[k][jj],ring[k][j],col,sub(ring[i][j],points[i]));}}if(!closed)for(const i of [0,points.length-1])for(let j=0;j<K;j++)tri(points[i],ring[i][j],ring[i][(j+1)%K],col,sub(points[i],points[i===0?1:i-1]));}
 let L,W,sockets,waterline=0;
 if(kind==="dugout"||kind==="ribbed-canoe"){
 const dug=kind==="dugout";L=dug?3.85:4.35;W=dug?.87:.91;const R=near?16:8,Z=near?32:14,top=dug?.26:.30,depth=dug?.56:.58,thick=dug?.065:.026;
 const ts=Array.from({length:Z+1},(_,i)=>i/Z);const half=t=>W/2*(.035+.965*Math.pow(Math.sin(Math.PI*t),.72));const sheer=t=>top+(dug?.115:.19)*Math.pow(Math.abs(2*t-1),3);
 function p(t,j,inside){const a=-Math.PI/2+j*Math.PI/R,b=half(t),s=Math.sin(a),c=Math.cos(a);const localDepth=depth*(.18+.82*Math.pow(Math.sin(Math.PI*t),.5));return [s*(b-(inside?Math.min(thick,b*.55):0)),sheer(t)-localDepth*c+(inside?thick*c:0),(t-.5)*L+(inside?(t===0?.018:t===1?-.018:0):0)];}
 for(let i=0;i<Z;i++)for(let j=0;j<R;j++){const a=ts[i],b=ts[i+1],ang=-Math.PI/2+(j+.5)*Math.PI/R,radial=[Math.sin(ang),-Math.cos(ang),0],shade=.91+.09*((j*3+i%3)%7)/6,base=dug?0x76502e:j===0||j===R-1?0x744333:0x956739;
 quad(p(a,j,false),p(a,j+1,false),p(b,j+1,false),p(b,j,false),rgb(base,shade),radial);
 quad(p(a,j,true),p(a,j+1,true),p(b,j+1,true),p(b,j,true),rgb(dug?0xb18a56:0xc09b62,shade),mul(radial,-1));}
 tag="rim";for(let i=0;i<Z;i++)for(const j of [0,R])quad(p(ts[i],j,false),p(ts[i+1],j,false),p(ts[i+1],j,true),p(ts[i],j,true),rgb(dug?0x966e42:0x513827),[0,1,0]);
 tag="endwalls";for(const t of [0,1])for(const inner of [false,true]){const v=[0,sheer(t)-.035,(t-.5)*L+(inner?(t===0?.018:-.018):0)],out=[0,0,(t===0?-1:1)*(inner?-1:1)];for(let j=0;j<R;j++)tri(v,p(t,j,inner),p(t,j+1,inner),rgb(0x805b36),out);tri(v,p(t,0,inner),p(t,R,inner),rgb(0x805b36),out);}
 // Join the inner and outer end rims; close the small solid tip walls.
 for(const t of [0,1])for(const j of [0,R]){const a=p(t,j,false),b=p(t,j,true),c=[0,sheer(t),(t-.5)*L+(t===0?.018:-.018)],d=[0,sheer(t),(t-.5)*L];quad(a,b,c,d,rgb(0x966e42),[0,1,0]);}
 tag="seats";for(const z of [-.79,.73])box(0,.205,z,half(z/L+.5)*1.6,.055,.23,rgb(dug?0x997141:0xb58b55));
 tag="thwart";box(0,.235,0,W*.88,.042,.075,rgb(0x735034));
 if(!dug){tag="ribs";for(const t of (near?[.15,.23,.31,.39,.47,.55,.63,.71,.79,.85]:[.24,.40,.60,.76]))for(let j=0;j<R;j++){const points=[p(t-.004,j,true),p(t-.004,j+1,true),p(t+.004,j+1,true),p(t+.004,j,true)];for(const q of points){q[0]*=.975;q[1]+=.008;}const a=-Math.PI/2+(j+.5)*Math.PI/R;quad(...points,rgb(0x8a643b),[-Math.sin(a),Math.cos(a),0]);}}
 sockets={seatA:[0,.233,.73],seatB:[0,.233,-.79],paddleRest:[.28,.31,-.10],tieBow:[0,sheer(1),L/2-.04],tieStern:[0,sheer(0),-L/2+.04]};
 }else if(kind==="log-raft"){
 L=3.8;W=2.05;const n=7,K=near?12:8,segments=near?6:3,step=.282;
 for(let i=0;i<n;i++){
 const x=(i-3)*step,r=.146+((i*7)%5)*.004,len=L-.08-(i%3)*.045,y=.025+(i%2)*.012;tag="logs";
 const ring=(j,k)=>{const a=k*2*Math.PI/K,t=j/segments,rr=r*(.96+.04*Math.sin(t*Math.PI))*(1+.025*Math.sin(k*4.1+i));return [x+Math.cos(a)*rr,y+Math.sin(a)*rr,(t-.5)*len+.016*Math.sin(i*5)];};
 for(let j=0;j<segments;j++)for(let k=0;k<K;k++){const a=(k+.5)*2*Math.PI/K;quad(ring(j,k),ring(j,(k+1)%K),ring(j+1,(k+1)%K),ring(j+1,k),rgb([0x6d5135,0x795c3b,0x876344][i%3],.90+.1*(k%4)/3),[Math.cos(a),Math.sin(a),0]);}
 tag="endgrain";for(const j of [0,segments]){const c=[x,y,(j/segments-.5)*len+.016*Math.sin(i*5)];for(let k=0;k<K;k++)tri(c,ring(j,k),ring(j,(k+1)%K),rgb(0xb08b56,.86+.12*(k%3)/2),[0,0,j===0?-1:1]);}}
 tag="crossbeams";for(const z of [-1.19,1.19])box(0,.205,z,W-.08,.13,.14,rgb(0x805a37));
 tag="deck";for(let i=0;i<7;i++)box(0,.234,(i-3)*.235,1.74,.06,.221,rgb(0xa27e4e,.91+(i%3)*.035));
 tag="lashings";for(const z of [-1.19,1.19])for(let i=0;i<n;i++){const x=(i-3)*step;for(let turn=0;turn<(near&&(i===0||i===n-1)?2:1);turn++){const p=[];const a0=turn*.14;for(let j=0;j<(near?12:8);j++){const a=j*2*Math.PI/(near?12:8)+a0;p.push([x+.035*(turn-.5),.095+.205*Math.sin(a),z+.118*Math.cos(a)]);}tube(p,.012,near?5:4,rgb(0xb7a077),true);}}
 sockets={standing:[0,.264,0],poleRest:[.70,.28,0],tieBow:[0,.18,1.80],tieStern:[0,.18,-1.80]};
 }else{
 const paddle=kind==="paddle";L=paddle?1.72:2.85;W=paddle?.22:.046;tag="shaft";
 const ringSpec=paddle?[[-.86,.038,.013],[-.80,.09,.018],[-.62,.11,.02],[-.38,.045,.023],[-.29,.025,.025],[.73,.023,.023],[.81,.055,.025],[.86,.045,.022]]:[[-1.425,.016,.016],[-1.30,.023,.023],[1.30,.021,.021],[1.425,.016,.016]],K=near?12:6;
 const pt=(i,j)=>[ringSpec[i][1]*Math.cos(j*2*Math.PI/K),ringSpec[i][0],ringSpec[i][2]*Math.sin(j*2*Math.PI/K)];
 for(let i=0;i<ringSpec.length-1;i++)for(let j=0;j<K;j++){let a=(j+.5)*2*Math.PI/K;quad(pt(i,j),pt(i+1,j),pt(i+1,(j+1)%K),pt(i,(j+1)%K),rgb(paddle&&i<3?0x805937:0xa17b49),[Math.cos(a),0,Math.sin(a)]);}
 for(const i of [0,ringSpec.length-1])for(let j=0;j<K;j++)tri([0,ringSpec[i][0],0],pt(i,j),pt(i,(j+1)%K),rgb(0x765332),[0,i===0?-1:1,0]);
 sockets={topGrip:[0,paddle?.79:.72,0],lowerGrip:[0,paddle?.05:-.25,0],tip:[0,-L/2,0]};
 }
 return {kind,lod,L,W,waterline,positions,normals,colors,uv,tags,sockets};
}
