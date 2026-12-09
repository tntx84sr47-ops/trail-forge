// FAUNA-02 original connected deer study. Metres; +Y up, +Z forward. Bind pose.
export function buildDeer(tier="near"){
 if(!["near","mid"].includes(tier))throw Error("tier");
 const near=tier==="near",S=16,P=[],C=[],J=[],W=[],I=[],rings=[],bones=[];
 const bone=(name,parent,pos)=>{bones.push({name,parent,pos});return bones.length-1};
 const root=bone("root",-1,[0,0,0]),spine=bone("spine",root,[0,.89,0]),pelvis=bone("pelvis",spine,[0,.9,-.36]),chest=bone("chest",spine,[0,.94,.32]),neck=bone("neck",chest,[0,1.03,.42]),head=bone("head",neck,[0,1.42,.66]),tail=bone("tail",pelvis,[0,.99,-.51]);
 const legs=[];for(const type of ["hind","front"])for(const sign of [-1,1]){const x=sign*(type==="hind"?.145:.133),z=type==="hind"?-.37:.32;
 const hip=[x,type==="hind"?.89:.87,z],knee=[x,.46,z+(type==="hind"?-.10:.07)],ankle=[x,.08,z+.015];
 const upper=bone(type+sign+"_upper",type==="hind"?pelvis:chest,hip),lower=bone(type+sign+"_lower",upper,knee),hoof=bone(type+sign+"_hoof",lower,ankle);legs.push({type,sign,hip,knee,ankle,upper,lower,hoof});}
 const earL=bone("earL",head,[-.09,1.49,.65]),earR=bone("earR",head,[.09,1.49,.65]);
 const brown=[.32,.155,.07],light=[.66,.49,.29],dark=[.052,.031,.019],inner=[.38,.17,.115];
 const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t),cl=x=>Math.max(0,Math.min(1,x));
 function vertex(p,color,weights){const sorted=weights.filter(x=>x[1]>1e-7).sort((a,b)=>b[1]-a[1]);const sum=sorted.reduce((s,x)=>s+x[1],0);P.push(...p);C.push(...color);J.push(...Array.from({length:4},(_,i)=>sorted[i]?.[0]??0));W.push(...Array.from({length:4},(_,i)=>(sorted[i]?.[1]??0)/sum));return P.length/3-1;}
 const tri=(a,b,c)=>I.push(a,b,c),quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 // Tail tip to muzzle, explicit cross sections; two leg sockets per axial pair.
 const sections=[
 [-.68,.98,.026,.026,tail],[-.57,1.00,.073,.065,tail],
 [-.51,.95,.145,.178,pelvis],[-.46,.92,.205,.242,pelvis],
 [-.36,.91,.232,.265,pelvis],[-.25,.92,.219,.256,pelvis],
 [-.08,.95,.205,.254,spine],[.12,.96,.223,.270,spine],
 [.24,.96,.232,.271,chest],[.34,.96,.209,.244,chest],
 [.44,1.00,.149,.194,chest],[.51,1.14,.116,.150,neck],
 [.58,1.29,.095,.123,neck],[.64,1.43,.102,.112,head],
 [.72,1.45,.125,.138,head],[.79,1.41,.104,.104,head],
 [.88,1.365,.071,.064,head],[.96,1.34,.050,.039,head]
 ];
 for(let i=0;i<sections.length;i++){const [z,y,rx,ry,b]=sections[i],prev=sections[Math.max(i-1,0)],next=sections[Math.min(i+1,sections.length-1)];let dy=next[1]-prev[1],dz=next[0]-prev[0],len=Math.hypot(dy,dz);
 // Limit section tilt at the neck to maintain horizontal facial cross section and avoid folds.
 const tilt=Math.max(-.55,Math.min(.55,dy/len)),up=Math.sqrt(1-tilt*tilt),ring=[];
 for(let k=0;k<S;k++){const a=k*2*Math.PI/S,x=Math.sin(a),v=Math.cos(a),p=[rx*x,y+ry*v*up,z-ry*v*tilt];let col=mix(brown,light,cl((-v-.10)*.88));if(i<=1)col=mix(brown,light,.7);if(i===14&&Math.abs(x)>.90&&v>0&&v<.6)col=dark;if(i===16&&v<-.35)col=mix(light,brown,.25);if(i===sections.length-1)col=dark;
 const w=[[b,.8]];const prevB=prev[4],nextB=next[4];w.push([prevB,.10],[nextB,.10]);const merged=new Map();for(const [j,v] of w)merged.set(j,(merged.get(j)??0)+v);ring.push(vertex(p,col,[...merged]));}rings.push(ring);}
 const patches=[];
 // 2 axial × 2 circumferential cells, exactly eight boundary vertices.
 for(const leg of legs){const a=leg.type==="hind"?3:7,center=leg.sign>0?Math.round(S*.375):Math.round(S*.625),k=center-1;patches.push({a,b:a+2,k,l:k+2,leg});}
 // Ears: two cells around upper lateral head, four boundary vertices.
 for(const sign of [-1,1]){const k=sign>0?1:S-2;patches.push({a:13,b:14,k,l:k+1,ear:sign});}
 for(let i=0;i<rings.length-1;i++)for(let k=0;k<S;k++){if(patches.some(h=>i>=h.a&&i<h.b&&k>=h.k&&k<h.l))continue;const n=(k+1)%S;quad(rings[i][k],rings[i+1][k],rings[i+1][n],rings[i][n]);}
 // Caps, no degenerate poles.
 for(const end of [0,rings.length-1]){const [z,y,,,b]=sections[end],v=vertex([0,y,z],end===0?light:dark,[[b,1]]);for(let k=0;k<S;k++){if(end===0)tri(v,rings[end][k],rings[end][(k+1)%S]);else tri(v,rings[end][(k+1)%S],rings[end][k]);}}
 const pos=i=>P.slice(i*3,i*3+3);
 function boundary(h){const out=[];for(let k=h.k;k<h.l;k++)out.push(rings[h.a][k]);for(let a=h.a;a<h.b;a++)out.push(rings[a][h.l]);for(let k=h.l;k>h.k;k--)out.push(rings[h.b][k]);for(let a=h.b;a>h.a;a--)out.push(rings[a][h.k]);return out;}
 function connect(a,b){for(let k=0;k<a.length;k++){const j=(k+1)%a.length;quad(a[k],a[j],b[j],b[k]);}}
 function centerOf(ids){return [0,1,2].map(q=>ids.reduce((s,i)=>s+P[3*i+q],0)/ids.length);}
 for(const h of patches){let prev=boundary(h),mid=centerOf(prev);if(h.leg){const l=h.leg,{hip,knee,ankle,upper,lower,hoof}=l;const N=prev.length;for(const id of prev){const old=J[id*4];J.splice(id*4,4,old,upper,0,0);W.splice(id*4,4,.7,.3,0,0);}
 let area=0;for(let j=0;j<N;j++){const a=pos(prev[j]),b=pos(prev[(j+1)%N]);area+=(a[0]-mid[0])*(b[2]-mid[2])-(a[2]-mid[2])*(b[0]-mid[0]);}
 const a0=Math.atan2(P[prev[0]*3+2]-mid[2],P[prev[0]*3]-mid[0]),dir=area>=0?1:-1;
 const spec=[
 [mix(hip,knee,.72),.050,.056,[[upper,.55],[bones[upper].parent,.45]],brown],
 [mix(hip,knee,.83),.039,.051,[[upper,.84],[lower,.16]],brown],
 [knee,.039,.043,[[upper,.5],[lower,.5]],brown],
 [mix(knee,ankle,.20),.032,.038,[[upper,.12],[lower,.88]],brown],
 [mix(knee,ankle,.75),.024,.031,[[lower,1]],brown],
 [ankle,.033,.041,[[lower,.45],[hoof,.55]],dark],
 [[ankle[0],.026,ankle[2]+.012],.043,.058,[[hoof,1]],dark],
 [[ankle[0],0,ankle[2]+.014],.038,.050,[[hoof,1]],dark]
 ];for(let s=0;s<spec.length;s++){if(!near&&[1,3,4].includes(s))continue;const [c,rx,rz,w,col]=spec[s],ring=[];for(let k=0;k<N;k++){const a=a0+dir*k*2*Math.PI/N;ring.push(vertex([c[0]+rx*Math.cos(a),c[1],c[2]+rz*Math.sin(a)],col,w));}connect(prev,ring);prev=ring;}
 const c=centerOf(prev),v=vertex(c,dark,[[hoof,1]]);for(let k=0;k<N;k++)tri(prev[k],prev[(k+1)%N],v);
 }else{const sign=h.ear,b=sign<0?earL:earR;const ring=prev.map((id,k)=>{const p=pos(id);return vertex([sign*.16+(p[0]-mid[0])*.54,1.59+(p[1]-mid[1])*.48,.65+(p[2]-mid[2])*.75],k<2?brown:inner,[[b,.85],[head,.15]]);});connect(prev,ring);const v=vertex([sign*.215,1.69,.62],brown,[[b,1]]);for(let k=0;k<ring.length;k++)tri(ring[k],ring[(k+1)%ring.length],v);}
 }
 // Enforce coherent orientation by edge traversal, then orient the whole connected surface outward.
 const edges=new Map(),T=I.length/3;for(let t=0;t<T;t++)for(let k=0;k<3;k++){const a=I[t*3+k],b=I[t*3+(k+1)%3],key=Math.min(a,b)+":"+Math.max(a,b);if(!edges.has(key))edges.set(key,[]);edges.get(key).push({t,sign:a<b?1:-1});}
 const adj=Array.from({length:T},()=>[]);for(const e of edges.values()){if(e.length!==2)throw Error("open or nonmanifold edge");adj[e[0].t].push([e[1].t,e[0].sign===e[1].sign]);adj[e[1].t].push([e[0].t,e[0].sign===e[1].sign]);}
 const flip=Array(T).fill(null);flip[0]=false;const todo=[0];for(let j=0;j<todo.length;j++)for(const [t,s] of adj[todo[j]]){const v=flip[todo[j]]!==s;if(flip[t]===null){flip[t]=v;todo.push(t);}else if(flip[t]!==v)throw Error("nonorientable");}if(todo.length!==T)throw Error("disconnected");
 for(let t=0;t<T;t++)if(flip[t])[I[3*t+1],I[3*t+2]]=[I[3*t+2],I[3*t+1]];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]);
 let volume=0;for(let i=0;i<I.length;i+=3)volume+=dot(pos(I[i]),cross(pos(I[i+1]),pos(I[i+2])))/6;if(volume<0)for(let i=0;i<I.length;i+=3)[I[i+1],I[i+2]]=[I[i+2],I[i+1]];
 // Compact socket interior vertices, calculate area-weighted normals.
 const used=[...new Set(I)].sort((a,b)=>a-b),map=new Map(used.map((i,j)=>[i,j])),p=used.flatMap(pos),c=used.flatMap(i=>C.slice(i*3,i*3+3)),joints=used.flatMap(i=>J.slice(i*4,i*4+4)),weights=used.flatMap(i=>W.slice(i*4,i*4+4)),indices=I.map(i=>map.get(i)),normals=Array(p.length).fill(0);
 for(let k=0;k<indices.length;k+=3){const ids=indices.slice(k,k+3),[a,b,c]=ids.map(i=>p.slice(i*3,i*3+3)),n=cross(sub(b,a),sub(c,a));if(Math.hypot(...n)<1e-10)throw Error("degenerate");for(const i of ids)for(let q=0;q<3;q++)normals[3*i+q]+=n[q];}
 for(let i=0;i<normals.length;i+=3){const l=Math.hypot(...normals.slice(i,i+3));if(l<1e-10)throw Error("normal");for(let q=0;q<3;q++)normals[i+q]/=l;}
 return {kind:"deer",tier,positions:p,normals,colors:c,joints,weights,indices,bones,legs};
}
