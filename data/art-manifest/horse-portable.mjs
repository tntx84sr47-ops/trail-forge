import {heroGltfBuilder,weldedNormals} from './hero-portable-export.mjs';
// Portable HORSE-2 study, derived from existing horse-anatomy.ts and horse-motion.ts.
// +X forward, Y up, metres. One skin, four material batches. Not a scanned horse.
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1)),cl=x=>Math.max(0,Math.min(1,x)),smooth=x=>{let t=cl(x);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t,qz=a=>[0,0,Math.sin(a/2),Math.cos(a/2)];
export const HORSE_GAIT_SPEC=[
 {name:'Walk',offset:[.25,.75,0,.5],duty:.65,reach:.21,lift:.08,rate:1.12},
 {name:'Trot',offset:[0,.5,.5,0],duty:.48,reach:.31,lift:.14,rate:1.62},
 {name:'Canter',offset:[.52,.72,.15,0],duty:.43,reach:.40,lift:.18,rate:1.75},
 {name:'Gallop',offset:[.64,.83,.16,0],duty:.34,reach:.49,lift:.23,rate:2.05}
];
export function portableHorse(detail='near'){
 const {doc,accessor,finish}=heroGltfBuilder(),h=1.58,l=h*1.12,w=h*.36,leg=h*.65,hoof=h*.07;
 const names=['trunk'],pivots=[[0,0,0]],parents=[-1],joint=(name,p,parent)=>{names.push(name);pivots.push(p);parents.push(parent);return names.length-1;};
 const neck=joint('neck',[l*.30,h*.91,0],0),head=joint('head',[l*.59,h*1.26,0],neck),tail=joint('tail',[-l*.46,h*.98,0],0),tailTip=joint('tailTip',[-l*.63,h*.59,0],tail);
 const surf=()=>({p:[],uv:[],ix:[],j:[],w:[],c:[]}),coats=surf(),points=surf(),hair=surf(),hooves=surf(),rigid=j=>[[j,0,0,0],[1,0,0,0]],blend=(a,b,t)=>[[a,b,0,0],[1-t,t,0,0]];
 const coat=[.27,.105,.042],point=[.075,.036,.019],dark=[.028,.018,.012],horn=[.055,.047,.041];
 function vertex(s,p,u,v,weight,color){s.p.push(...p);s.uv.push(u,v);s.j.push(...weight[0]);s.w.push(...weight[1]);s.c.push(...color);return s.p.length/3-1;}
 // Elliptical cross sections perpendicular to path. Last radius axis chosen
 // consistently so the surface normals point outward on any path direction.
 function loft(s,rows,n,weight,color){
  const start=s.p.length/3,m=rows.length;
  for(let i=0;i<m;i++){const row=rows[i],p=row.slice(0,3),a=unit(sub(rows[Math.min(i+1,m-1)].slice(0,3),rows[Math.max(0,i-1)].slice(0,3))),u=unit(cross([0,0,1],a)),v=cross(a,u);
   for(let j=0;j<=n;j++){const t=j%n/n*Math.PI*2,q=add(p,add(mul(u,row[3]*Math.cos(t)),mul(v,row[4]*Math.sin(t))));const c=typeof color==='function'?color(q,t,i/(m-1)):color;vertex(s,q,j/n,i/(m-1),weight(q),c);}}
  for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){const a=start+i*(n+1)+j,b=a+1,c=a+n+1,d=c+1;s.ix.push(a,b,c,b,d,c);}
  for(const i of [0,m-1]){const p=rows[i].slice(0,3),k=vertex(s,p,.5,.5,weight(p),typeof color==='function'?color(p,0,i/(m-1)):color);for(let j=0;j<n;j++){const a=start+i*(n+1)+j,b=a+1;if(i===0)s.ix.push(k,b,a);else s.ix.push(k,a,b);}}
 }
 const seg=detail==='near'?28:14,cy=h*.80;
 const bodyRows=[[-l*.53,cy,0,h*.12,w*.20],[-l*.43,cy,0,h*.22,w*.44],[-l*.24,cy-h*.015,0,h*.22,w*.50],[0,cy-h*.02,0,h*.20,w*.49],[l*.23,cy,0,h*.20,w*.43],[l*.38,cy+h*.02,0,h*.18,w*.35],[l*.48,cy+h*.01,0,h*.11,w*.22]];
 const shade=(p,t)=>coat.map(v=>v*(.80+.24*smooth((p[1]-h*.50)/(h*.55))+.055*Math.cos(t*2)));
 loft(coats,bodyRows,seg,()=>rigid(0),shade);
 const nr=[[0,-h*.10,0,h*.18,w*.36],[l*.09,h*.04,0,h*.19,w*.28],[l*.18,h*.18,0,h*.17,w*.22],[l*.25,h*.31,0,h*.12,w*.16],[l*.32,h*.36,0,h*.07,w*.12]].map(r=>[...add(r.slice(0,3),pivots[neck]),r[3],r[4]]);
 loft(coats,nr,seg,p=>blend(0,neck,smooth((p[1]-h*.86)/(h*.23))),shade);
 const q=h*.32,hr=[[-q*.22,0,0,q*.19,q*.15],[0,0,0,q*.27,q*.23],[q*.30,-q*.10,0,q*.22,q*.17],[q*.68,-q*.25,0,q*.13,q*.14],[q*.85,-q*.27,0,q*.11,q*.13]].map(r=>[...add(r.slice(0,3),pivots[head]),r[3],r[4]]);
 loft(coats,hr,seg,()=>rigid(head),shade);
 const oval=(s,center,radii,j,color)=>{const [x,y,z]=center,[a,b,c]=radii;loft(s,[-.98,-.65,0,.65,.98].map(t=>[x+a*t,y,z,b*Math.sqrt(1-t*t),c*Math.sqrt(1-t*t)]),detail==='near'?12:8,()=>rigid(j),color);};
 oval(points,add(pivots[head],[q*.79,-q*.27,0]),[q*.13,q*.11,q*.14],head,point);
 for(const side of [1,-1]){
  oval(points,add(pivots[head],[q*.06,q*.055,side*q*.216]),[q*.047,q*.044,q*.025],head,dark);
  oval(points,add(pivots[head],[q*.80,-q*.24,side*q*.12]),[q*.036,q*.024,q*.015],head,dark);
  const ep=add(pivots[head],[-q*.08,q*.19,side*q*.13]),ear=joint('ear.'+(side>0?'L':'R'),ep,head);
  loft(coats,[[...ep,q*.074,q*.045],[...add(ep,[-q*.015,q*.15,side*q*.025]),q*.049,q*.03],[...add(ep,[-q*.026,q*.28,side*q*.045]),q*.009,q*.008]],12,()=>rigid(ear),coat);
 }
 const legs=[];
 for(let i=0;i<4;i++){
  const hind=i>=2,side=i%2===0?1:-1,suffix=['FL','FR','HL','HR'][i],p=[l*(hind?-.35:.32),leg,side*w*(hind?.35:.33)],upper=leg*(hind?.53:.47),lower=leg-upper-hoof;
  const hip=joint('hip.'+suffix,p,0),knee=joint('knee.'+suffix,add(p,[0,-upper,0]),hip),ankle=joint('ankle.'+suffix,add(p,[0,-upper-lower,0]),knee);
  const r=h*(hind?.067:.052)*1.085,rows=[[.07,r*.8,r*.86],[0,r*1.10,r],[ -upper*.26,r*1.02,r*.95],[-upper*.65,r*.77,r*.72],[-upper+.035,h*.046,h*.044],[-upper,h*.042,h*.040],[-upper-.06,h*.038,h*.037],[-upper-lower*.60,h*.029,h*.028],[-upper-lower,h*.027,h*.026]].map(([dy,a,b])=>[p[0],p[1]+dy,p[2],a,b]);
  loft(coats,rows,seg,pv=>blend(hip,knee,smooth((p[1]-upper+.08-pv[1])/.16)),(pv)=>coat.map((x,j)=>mix(point[j],x,smooth((pv[1]-.22)/.50))));
  const a=pivots[ankle];loft(hooves,[[a[0]+h*.015,a[1]+.014,a[2],h*.035,h*.036],[a[0]+h*.015,.038,a[2],h*.047,h*.044],[a[0]+h*.015,0,a[2],h*.052,h*.046]],16,()=>rigid(ankle),horn);
  legs.push({hip,knee,ankle,upper,lower,hind,p});
 }
 const tp=pivots[tail];loft(hair,[[...tp,.043,.04],[...add(tp,[-.14,-.18,0]),.061,.054],[...pivots[tailTip],.070,.065],[...add(pivots[tailTip],[-.08,-.28,0]),.057,.048],[...add(pivots[tailTip],[-.09,-.50,0]),.012,.013]],seg,p=>blend(tail,tailTip,smooth((tp[1]-.25-p[1])/.30)),dark);
 // Layered mane sections, aligned along crest rather than a single floating slab.
 for(let i=0;i<(detail==='near'?12:6);i++){let t=i/(detail==='near'?11:5),p=add(pivots[neck],[l*.05+l*.25*t,h*(.11+.31*t),0]);loft(hair,[[...p,.025,.040],[...add(p,[-.04,-.06,.035]),.040,.027],[...add(p,[-.065,-.17,.045]),.010,.008]],10,()=>rigid(neck),dark);}
 const batches=[coats,points,hair,hooves],materials=['Bay coat','Muzzle and eyes','Mane and tail','Hoof keratin'];
 materials.forEach((name,i)=>doc.materials.push({name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:i===1?.58:.86}}));
 function primitive(s,material){const ids=s.p.filter((_,i)=>i%3===0).map((_,i)=>s.p.slice(i*3,i*3+3).map(v=>Math.round(v*1e7)).join(':'));return {attributes:{POSITION:accessor(s.p,'VEC3',5126,34962,true),NORMAL:accessor(weldedNormals(s.p,s.ix,ids),'VEC3',5126,34962),TEXCOORD_0:accessor(s.uv,'VEC2',5126,34962),COLOR_0:accessor(s.c,'VEC3',5126,34962),JOINTS_0:accessor(s.j,'VEC4',5123,34962),WEIGHTS_0:accessor(s.w,'VEC4',5126,34962)},indices:accessor(s.ix,'SCALAR',5123,34963),material};}
 doc.meshes.push({name:'Bay horse pilot',primitives:batches.map(primitive)});doc.nodes.push({name:'Horse',mesh:0,skin:0});
 names.forEach((name,i)=>doc.nodes.push({name,translation:sub(pivots[i],parents[i]<0?[0,0,0]:pivots[parents[i]])}));for(let i=1;i<names.length;i++)(doc.nodes[parents[i]+1].children??=[]).push(i+1);
 const saddle=doc.nodes.push({name:'SaddleAttachment',translation:[-l*.05,h*1.04,0]})-1;(doc.nodes[1].children??=[]).push(saddle);const reins=doc.nodes.push({name:'BridleAttachment',translation:[q*.60,-q*.20,0]})-1;(doc.nodes[head+1].children??=[]).push(reins);
 doc.skins.push({name:'Horse pilot skin',skeleton:1,joints:names.map((_,i)=>i+1),inverseBindMatrices:accessor(pivots.flatMap(([x,y,z])=>[1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1]),'MAT4')});doc.scenes[0].nodes=[0,1];
 const metrics=[];doc.animations=[];
 for(const spec of HORSE_GAIT_SPEC){const duration=1/spec.rate,speed=2*spec.reach*spec.rate/spec.duty,n=Math.ceil(duration*80),phases=[...Array.from({length:n+1},(_,i)=>i/n),...spec.offset,...spec.offset.map(o=>(o+spec.duty)%1)].map(x=>Math.round(x*1e9)/1e9).sort((a,b)=>a-b).filter((x,i,a)=>i===0||x-a[i-1]>1e-7),times=phases.map(x=>duration*x),samples=[];let maxIK=0,maxDrift=0;
  for(let f=0;f<phases.length;f++){const phase=phases[f],feet=legs.map((leg,i)=>{const t=((phase-spec.offset[i])%1+1)%1;if(t<=spec.duty)return {x:mix(spec.reach,-spec.reach,t/spec.duty),y:0,stance:true};const s=(t-spec.duty)/(1-spec.duty);return {x:mix(-spec.reach,spec.reach,smooth(s)),y:spec.lift*Math.sin(Math.PI*s)**2,stance:false};});
   // Lower trunk only enough for reach; all foot targets lie on one plane in stance.
   const required=Math.max(...legs.map((a,i)=>{const t=feet[i],r=a.upper+a.lower-.004;return a.upper+a.lower-t.y-Math.sqrt(Math.max(.001,r*r-t.x*t.x));})),drop=Math.max(.045,required+.012),rot=names.map(()=>[0,0,0,1]),root=[0,-drop,0];
   legs.forEach((a,i)=>{const t=feet[i],y=-(a.upper+a.lower)+drop+t.y,x=t.x,dist=Math.hypot(x,y);if(dist>a.upper+a.lower||dist<Math.abs(a.upper-a.lower))throw Error('unreachable horse foot');
    const bend=(a.hind?1:-1)*Math.acos(Math.max(-1,Math.min(1,(dist*dist-a.upper*a.upper-a.lower*a.lower)/(2*a.upper*a.lower)))),hip=Math.atan2(x,-y)-Math.atan2(a.lower*Math.sin(bend),a.upper+a.lower*Math.cos(bend));
    rot[a.hip]=qz(hip);rot[a.knee]=qz(bend);rot[a.ankle]=qz(-hip-bend);
    const px=a.upper*Math.sin(hip)+a.lower*Math.sin(hip+bend),py=-a.upper*Math.cos(hip)-a.lower*Math.cos(hip+bend);maxIK=Math.max(maxIK,Math.hypot(px-x,py-y));if(f&&t.stance&&samples[f-1].feet[i].stance&&Math.abs(t.x-samples[f-1].feet[i].x)<spec.reach)maxDrift=Math.max(maxDrift,Math.abs(t.x-samples[f-1].feet[i].x+speed*(times[f]-times[f-1])));
   });
   rot[neck]=qz(.025*Math.sin(phase*Math.PI*4));rot[head]=qz(-.018*Math.sin(phase*Math.PI*4));rot[tail]=qz(.045*Math.sin(phase*Math.PI*2));rot[tailTip]=qz(.035*Math.sin(phase*Math.PI*2-.6));samples.push({root,rot,feet});
  }
  const input=accessor(times,'SCALAR',5126,undefined,true),a={name:spec.name,samplers:[],channels:[],extras:{referenceSpeed:speed,loop:true,rootMotion:false}};
  function track(node,path,values,type){const output=accessor(values,type),sampler=a.samplers.push({input,output,interpolation:'LINEAR'})-1;a.channels.push({sampler,target:{node,path}});}
  track(1,'translation',samples.flatMap(s=>s.root),'VEC3');for(let i=1;i<names.length;i++)track(i+1,'rotation',samples.flatMap(s=>s.rot[i]),'VEC4');
  const first=samples[0],last=samples.at(-1),loop=Math.max(Math.hypot(...sub(first.root,last.root)),...first.rot.map((q,i)=>Math.hypot(...sub(q,last.rot[i]))));if(Math.max(maxIK,maxDrift,loop)>1e-5)throw Error('horse motion audit '+spec.name+' '+[maxIK,maxDrift,loop]);
  metrics.push({name:spec.name,samples:samples.length,speed,duration,maxIK,maxDrift,loop});doc.animations.push(a);
 }
 doc.asset.extras={source:'Trail Frontier HORSE-2 horse-anatomy.ts and horse-motion.ts, portable adaptation, no external art',detail,shape:{height:h,build:.5,ageYears:5},motion:metrics,limitations:'Procedural bay pilot with separate intersecting surfaces, no scan/mocap, no tack geometry, reference speeds differ from game, sampled ankle constraints only; no native import/render.'};
 return finish();
}
