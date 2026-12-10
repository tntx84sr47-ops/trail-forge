// Original authored bird proportions, closed separate components, metres +Y up +Z forward.
export function birdProfile(kind){
 const p={
 ibis:{body:[.36,.105,.115],height:.43,neck:[[0,.46,.12],[0,.57,.21],[0,.66,.23]],head:[.043,.049,.064],bill:[[0,.66,.27],[0,.65,.34],[0,.61,.40],[0,.565,.425]],billR:[.018,.012,.007,.002],span:.91,chord:.18,tail:.105,leg:.32,coat:[.83,.79,.70],tip:[.045,.037,.03],billColor:[.66,.18,.09],legColor:[.48,.14,.085],type:"wader",period:.55},
 heron:{body:[.46,.115,.135],height:.62,neck:[[0,.65,.16],[0,.77,.22],[0,.88,.15],[0,1.01,.22]],head:[.052,.055,.078],bill:[[0,1.01,.28],[0,1.005,.37],[0,.999,.49]],billR:[.021,.013,.0015],span:1.64,chord:.28,tail:.17,leg:.51,coat:[.35,.40,.46],tip:[.105,.12,.15],billColor:[.69,.47,.09],legColor:[.24,.23,.15],type:"wader",period:.78},
 pelican:{body:[.65,.22,.22],height:.41,neck:[[0,.48,.22],[0,.63,.30],[0,.73,.36]],head:[.083,.095,.12],bill:[[0,.73,.43],[0,.705,.59],[0,.68,.83]],billR:[.046,.05,.009],span:2.10,chord:.39,tail:.20,leg:.19,coat:[.58,.49,.36],tip:[.13,.10,.07],billColor:[.56,.43,.29],legColor:[.16,.14,.12],type:"water",period:.93},
 osprey:{body:[.43,.115,.13],height:.29,neck:[[0,.34,.16],[0,.40,.23]],head:[.062,.072,.082],bill:[[0,.40,.30],[0,.397,.35],[0,.365,.369]],billR:[.027,.019,.004],span:1.49,chord:.25,tail:.21,leg:.15,coat:[.73,.66,.53],tip:[.14,.085,.045],billColor:[.07,.07,.06],legColor:[.35,.39,.33],type:"raptor",period:.66},
 spoonbill:{body:[.45,.13,.13],height:.49,neck:[[0,.52,.15],[0,.64,.22],[0,.75,.27]],head:[.052,.055,.075],bill:[[0,.75,.32],[0,.745,.43],[0,.738,.54],[0,.735,.59]],billR:[.021,.015,.033,.028],span:1.22,chord:.23,tail:.14,leg:.36,coat:[.82,.42,.47],tip:[.61,.12,.22],billColor:[.48,.43,.34],legColor:[.53,.13,.20],type:"wader",period:.67}
 }[kind];if(!p)throw Error("bird kind");return p;
}
export function buildBird04(kind,tier="near",profile=null){
 const d=profile??birdProfile(kind);if(!["near","mid"].includes(tier))throw Error("tier");const near=tier==="near",P=[],C=[],J=[],W=[],I=[],parts=[],bones=[],bone=(name,parent,pos)=>{bones.push({name,parent,pos});return bones.length-1},root=bone("root",-1,[0,0,0]),body=bone("body",root,[0,d.height,0]),neck=bone("neck",body,d.neck[0]),head=bone("head",neck,d.neck.at(-1)),tail=bone("tail",body,[0,d.height,-d.body[0]*.42]);
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a)),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),v=(p,col,w)=>{P.push(...p);C.push(...col);J.push(...Array.from({length:4},(_,i)=>w[i]?.[0]??0));W.push(...Array.from({length:4},(_,i)=>w[i]?.[1]??0));return P.length/3-1;},pos=i=>P.slice(i*3,i*3+3);
 function tube(name,sections,N,colfn,weightfn,ref=[0,1,0]){
 const start=I.length/3,rings=[];for(let i=0;i<sections.length;i++){const [center,rx,ry]=sections[i],t=unit(sub(sections[Math.min(i+1,sections.length-1)][0],sections[Math.max(0,i-1)][0])),u=unit(cross(ref,t)),b=cross(t,u),ring=[];for(let j=0;j<N;j++){const a=j*2*Math.PI/N,p=add(center,add(mul(u,rx*Math.cos(a)),mul(b,ry*Math.sin(a))));ring.push(v(p,colfn(i,j,a,p),weightfn(i,j)));}rings.push(ring);}
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++){const k=(j+1)%N;I.push(rings[i][j],rings[i][k],rings[i+1][k],rings[i][j],rings[i+1][k],rings[i+1][j]);}for(const e of [0,rings.length-1]){const q=v(sections[e][0],colfn(e,0,0,sections[e][0]),weightfn(e,0));for(let j=0;j<N;j++)I.push(q,rings[e][j],rings[e][(j+1)%N]);}
 // Orient closed component by propagation; caps initially arbitrary.
 const end=I.length/3,edges=new Map(),adj=Array.from({length:end-start},()=>[]);for(let i=start;i<end;i++)for(let j=0;j<3;j++){const a=I[i*3+j],b=I[i*3+(j+1)%3],key=Math.min(a,b)+":"+Math.max(a,b),e=edges.get(key)??[];e.push([i-start,a<b]);edges.set(key,e);}for(const e of edges.values()){if(e.length!==2)throw Error("edge");adj[e[0][0]].push([e[1][0],e[0][1]===e[1][1]]);adj[e[1][0]].push([e[0][0],e[0][1]===e[1][1]]);}const flips=Array(end-start).fill(null),q=[0];flips[0]=false;for(let i=0;i<q.length;i++)for(const [j,s] of adj[q[i]]){const f=flips[q[i]]!==s;if(flips[j]===null){flips[j]=f;q.push(j);}else if(flips[j]!==f)throw Error("orientation");}for(let i=start;i<end;i++)if(flips[i-start])[I[i*3+1],I[i*3+2]]=[I[i*3+2],I[i*3+1]];
 let vol=0;for(let i=start;i<end;i++)vol+=dot(pos(I[i*3]),cross(pos(I[i*3+1]),pos(I[i*3+2])));if(vol<0)for(let i=start;i<end;i++)[I[i*3+1],I[i*3+2]]=[I[i*3+2],I[i*3+1]];parts.push({name,start,count:end-start});
 }
 const [L,B,H]=d.body,bodySec=[[-.51,.14,.16],[-.40,.68,.72],[-.18,1,1],[.09,.94,.94],[.32,.72,.75],[.51,.23,.28]].map(([z,x,y])=>[[0,d.height,z*L],B*x,H*y]);tube("body",bodySec,near?16:12,(i,j,a,p)=>mix(d.coat,d.tip,Math.max(0,(p[1]-d.height)/H)*.22),()=>[[body,1]]);
 const neckSec=d.neck.map((p,i)=>[p,d.head[0]*(i===0?1.18:.67),d.head[1]*(i===0?1.22:.72)]);tube("neck",neckSec,near?12:8,()=>d.coat,i=>i===0?[[body,.35],[neck,.65]]:i===neckSec.length-1?[[neck,.45],[head,.55]]:[[neck,1]],[1,0,0]);
 const h=d.neck.at(-1),[hx,hy,hz]=d.head,headSec=[[-.92,.35,.48],[-.55,.87,.91],[0,1,1],[.55,.77,.81],[.90,.35,.42]].map(([z,x,y])=>[[h[0],h[1],h[2]+z*hz],x*hx,y*hy]);tube("head",headSec,near?12:8,(i,j,a,p)=>{const eye=Math.abs(p[0])>hx*.78&&p[1]>h[1]&&p[1]<h[1]+hy*.65&&i===2;return eye?[.025,.02,.014]:kind==="osprey"&&Math.abs(p[0])>hx*.7&&p[1]>h[1]-hy*.24?mix(d.coat,d.tip,.80):d.coat;},()=>[[head,1]]);
 const billSec=d.bill.map((p,i)=>[p,d.billR[i],d.billR[i]*(kind==="spoonbill"?.28:kind==="pelican"?1.08:.7)]);tube("bill",billSec,near?10:8,()=>d.billColor,()=>[[head,1]]);
 tube("tail",[[[0,d.height,-L*.37],B*.53,H*.16],[[0,d.height-.013,-L*.55],B*.77,H*.085],[[0,d.height-.026,-L*.5-d.tail],B*.62,H*.025]],near?10:8,(i,j)=>mix(d.coat,d.tip,i*.36),()=>[[tail,1]]);
 const wings=[],legs=[];
 for(const sign of [-1,1]){
 const shoulder=[sign*B*.80,d.height+H*.40,L*.09],elbow=[sign*d.span*.25,shoulder[1],-L*.025],wrist=[sign*d.span*.39,shoulder[1]-.015,-L*.15],upper=bone("wing"+sign+"_upper",body,shoulder),lower=bone("wing"+sign+"_lower",upper,elbow),tip=bone("wing"+sign+"_tip",lower,wrist);
 const sec=[[shoulder,d.chord*.36,H*.26],[[sign*d.span*.15,shoulder[1],L*.02],d.chord*.48,H*.21],[elbow,d.chord*.5,H*.145],[[sign*d.span*.32,shoulder[1]-.006,-L*.09],d.chord*.43,H*.10],[wrist,d.chord*.30,H*.07],[[sign*d.span*.46,shoulder[1]-.023,-L*.24],d.chord*.15,H*.035],[[sign*d.span*.5,shoulder[1]-.035,-L*.32],d.chord*.028,H*.013]];
 tube("wing"+sign,near?sec:sec.filter((_,i)=>i!==1&&i!==3),near?12:8,(i,j,a,p)=>{const x=Math.abs(p[0])/(d.span*.5);return mix(d.coat,d.tip,Math.max(0,Math.min(1,(x-.54)*2.4+(j%3===0?.08:0))));},i=>{const k=near?i:[0,2,4,5,6][i];return k<=1?[[upper,1]]:k===2?[[upper,.5],[lower,.5]]:k===3?[[lower,1]]:k===4?[[lower,.5],[tip,.5]]:[[tip,1]];},[0,1,0]);wings.push({sign,upper,lower,tip,shoulder,elbow,wrist});
 // Discrete primary feather lobes extend the trailing silhouette. Closed overlapping
 // vanes use matching wing blend weights; not independent simulated feather bones.
 for(const k of (near?[2,3,4,5]:[2,4,5])){
 const [c,ch,th]=sec[k],w=k===2?[[upper,.5],[lower,.5]]:k===3?[[lower,1]]:k===4?[[lower,.5],[tip,.5]]:[[tip,1]],len=d.chord*0.22*(k===5?.65:1),a=[c[0],c[1],c[2]-ch*.52],b=[c[0]+sign*len*.12,c[1]-.002,c[2]-ch*.82-len*.40],e=[c[0]+sign*len*.23,c[1]-.005,c[2]-ch-len],width=d.span*.022*(k===5?.66:1);
 tube("primary"+sign+"_"+k,[[a,width*.56,th*.28],[b,width,th*.22],[e,width*.09,th*.065]],4,(i)=>mix(d.coat,d.tip,.55+i*.16),()=>w,[0,1,0]);
 }

 const x=sign*B*.52,hip=[x,d.height-H*.56,-L*.08],knee=[x,d.leg*.55,-L*.12],ankle=[x,d.leg*.14,L*.035],foot=[x,0,L*.11],u=bone("leg"+sign+"_upper",body,hip),l=bone("leg"+sign+"_lower",u,knee),f=bone("leg"+sign+"_foot",l,ankle),radius=kind==="pelican"?.016:kind==="osprey"?.012:.010;
 tube("leg"+sign,[[hip,radius*1.35,radius*1.35],[knee,radius,radius],[ankle,radius*.8,radius*.8],[[x,.011,ankle[2]+.008],radius*.65,radius*.65]],near?8:6,()=>d.legColor,i=>i===0?[[u,1]]:i===1?[[u,.4],[l,.6]]:i===2?[[l,.3],[f,.7]]:[[f,1]],[0,0,1]);
 // Separate closed flattened toe fan, contact surface exactly y=0.
 const fw=kind==="pelican"?.047:kind==="osprey"?.027:.022,fl=kind==="pelican"?.09:kind==="osprey"?.055:.055;
 tube("foot"+sign,[[[x,.009,ankle[2]-.012],fw*.36,.009],[[x,.009,ankle[2]+fl*.32],fw,.009],[[x,.006,ankle[2]+fl],fw*.83,.006]],near?8:8,()=>d.legColor,()=>[[f,1]]);legs.push({sign,upper:u,lower:l,foot:f,hip,knee,ankle});
 }
 const normals=Array(P.length).fill(0);for(let i=0;i<I.length;i+=3){const ids=I.slice(i,i+3),[a,b,c]=ids.map(pos),n=cross(sub(b,a),sub(c,a));if(Math.hypot(...n)<1e-12)throw Error("degenerate");for(const j of ids)for(let k=0;k<3;k++)normals[j*3+k]+=n[k];}for(let i=0;i<normals.length;i+=3){const l=Math.hypot(...normals.slice(i,i+3));if(l<1e-12)throw Error("normal");for(let k=0;k<3;k++)normals[i+k]/=l;}
 return {kind,tier,positions:P,normals,colors:C,joints:J,weights:W,indices:I,parts,bones,wings,legs,bind:"extended wing, feet on ground",componentPolicy:"closed separate seated shells, not welded"};
}
