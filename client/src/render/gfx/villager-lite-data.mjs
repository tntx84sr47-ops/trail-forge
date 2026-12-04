// T31 lightweight village rig: deterministic rigid-skin mesh data, linear vertex colors.
// Node: import {testVillager} from './villager-lite-data.mjs'; console.log(testVillager())
function buildVillager(seed,job,body="adult"){
 if(!Number.isSafeInteger(seed)||!["adult","child","elder"].includes(body)||!["fish","chop","saw","forge","trade","sweep","carry","feed_chickens","feed_horse","chase","sit_fire","weave","sort_goods","repair_cart"].includes(job))throw Error("invalid rig");
 const pos=[],color=[],joint=[],weights=[];
 let s=seed>>>0; s=Math.imul(s^(s>>>16),0x7feb352d)>>>0; s=Math.imul(s^(s>>>15),0x846ca68b)>>>0; s=(s^(s>>>16))>>>0;const random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
 const palette=[["#514c39","#94734c"],["#535e64","#aeb2a0"],["#6e413b","#a27b57"],["#3a5551","#c2a578"],["#6a6547","#817a60"],["#53516a","#9b8870"]];
 const [cloth,trim]=palette[Math.floor(random()*palette.length)],skin=["#d5a07c","#b9825d","#946041","#e3b797"][Math.floor(random()*4)],hair=["#3a2c23","#68503b","#b18a53","#62584e"][Math.floor(random()*4)],boot="#49382c",metal="#a4a8a4";
 const scale=body==="child"?.68:body==="elder"?.94:1;
 const breadth=.92+random()*.17;
 const bones=[["root",-1,0,0,0],["torso",0,0,.87,0],["head",1,0,1.50,0],["shoulderL",1,-.265*breadth,1.39,0],["elbowL",3,-.265*breadth,1.105,0],["shoulderR",1,.265*breadth,1.39,0],["elbowR",5,.265*breadth,1.105,0],["hipL",0,-.105,.85,0],["kneeL",7,-.105,.45,0],["hipR",0,.105,.85,0],["kneeR",9,.105,.45,0]];
 const lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
 const rgb=hex=>[1,3,5].map(i=>lin(parseInt(hex.slice(i,i+2),16)/255));
 function tri(a,b,c,hex,bone){const col=rgb(hex);for(const p of [a,b,c]){pos.push(...p.map(x=>x*scale));color.push(...col);joint.push(bone,0,0,0);weights.push(1,0,0,0)}}
 function tube(cx,cz,rings,hex,bone,n=8){const rows=rings.map(([y,rx,rz])=>Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n;return[cx+rx*Math.cos(a),y,cz+rz*Math.sin(a)]}));
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const k=(i+1)%n,a=rows[j][i],b=rows[j][k],c=rows[j+1][k],d=rows[j+1][i];tri(a,d,c,hex,bone);tri(a,c,b,hex,bone)}
  for(let i=0;i<n;i++){const k=(i+1)%n;tri([cx,rings[0][0],cz],rows[0][i],rows[0][k],hex,bone);tri([cx,rings.at(-1)[0],cz],rows.at(-1)[k],rows.at(-1)[i],hex,bone)}
 }
 function box(x,y,z,w,h,d,c,b){
 const a=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+u*w/2,y-h/2,z+v*d/2]);
 const t=a.map(([px,py,pz])=>[px,py+h,pz]);
 for(let i=0;i<4;i++){const j=(i+1)%4;tri(a[i],t[i],t[j],c,b);tri(a[i],t[j],a[j],c,b)}
 tri(a[0],a[1],a[2],c,b);tri(a[0],a[2],a[3],c,b);tri(t[0],t[2],t[1],c,b);tri(t[0],t[3],t[2],c,b);
 }
 tube(0,0,[[.82,.15*breadth,.11],[.94,.18*breadth,.12],[1.13,.17*breadth,.125],[1.35,.225*breadth,.12],[1.43,.14*breadth,.09]],cloth,1,10);
 tube(0,0,[[.81,.17*breadth,.115],[.88,.18*breadth,.12],[.92,.17*breadth,.11]],boot,0,8);
 tube(0,0,[[1.39,.066,.062],[1.53,.07,.07]],skin,1);
 tube(0,.006,[[1.48,.075,.074],[1.54,.115,.095],[1.65,.125,.105],[1.73,.09,.08]],skin,2,10);
 tube(0,-.012,[[1.66,.127,.108],[1.73,.13,.112],[1.79,.065,.061]],hair,2,10);
 if(seed%3===0)tube(0,-.07,[[1.42,.105,.06],[1.67,.13,.085]],hair,2);
 if(seed%4===0&&body!=="child")tube(0,.018,[[1.67,.21,.17],[1.69,.21,.17],[1.71,.11,.09]],trim,2,12);
 for(const x of [-.265*breadth,.265*breadth]){const a=x<0?3:5,b=a+1;
  tube(x,0,[[1.08,.055,.055],[1.32,.069,.07],[1.41,.079,.077]],cloth,a);
  tube(x,0,[[.84,.042,.045],[1.06,.054,.053],[1.12,.056,.056]],skin,b);
  tube(x,.012,[[.76,.042,.038],[.84,.047,.047],[.89,.042,.041]],skin,b);
 }
 for(const x of [-.105,.105]){const a=x<0?7:9,b=a+1;
  tube(x,0,[[.43,.074,.068],[.78,.093,.09],[.88,.093,.083]],boot,a);
  tube(x,0,[[.11,.063,.061],[.42,.073,.071],[.48,.074,.068]],cloth,b);
  tube(x,.04,[[.015,.081,.127],[.10,.081,.12],[.17,.064,.065]],boot,b);
 }
 // Profession-specific visible geometry in the SAME material and draw.
 if(job==="forge"||job==="repair_cart"||job==="saw"){box(0,1.10,.114,.24,.43,.03,trim,1);box(0,.85,.105,.23,.22,.035,trim,1)}
 if(job==="trade"||job==="weave"){tube(0,.018,[[1.16,.184*breadth,.126],[1.21,.184*breadth,.126]],trim,1)}
 if(job==="chop"||job==="forge"||job==="repair_cart"||job==="sweep"||job==="fish"||job==="saw"){
  const x=.265*breadth;const length=job==="fish"?1.13:job==="sweep"?.81:.48;box(x,.83+length*.42,.048,.035,length,.035,boot,6);
  if(job!=="fish")box(x,.83+length*.86,.048,job==="saw"?.12:.17,.09,.065,job==="sweep"?trim:metal,6)
 }
 if(["carry","sort_goods","feed_horse","feed_chickens"].includes(job))tube(0,.19,[[.91,.10,.075],[1.01,.17,.10],[1.25,.15,.10],[1.31,.07,.06]],trim,1,8);
 const defs=bones.map(([name,parent,x,y,z])=>({name,parent,position:[x*scale,y*scale,z*scale]}));
 // Triangle inequality bounds any rotation of any parent chain, including long tools.
 const lengths=defs.map((b,i)=>{let total=0;while(b.parent>=0){const p=defs[b.parent];total+=Math.hypot(...b.position.map((v,j)=>v-p.position[j]));b=p;}return total;});
 let poseRadius=0;
 for(let i=0;i<pos.length;i+=3){const j=joint[i/3*4],b=defs[j];poseRadius=Math.max(poseRadius,lengths[j]+Math.hypot(...b.position.map((v,k)=>pos[i+k]-v)));}
 return {position:pos,color,skinIndex:joint,skinWeight:weights,bones:defs,headY:1.84*scale,poseRadius:poseRadius+.025,triangles:pos.length/9};
}
function testVillager(){
 let count=0,min=Infinity,max=0;const jobs=["fish","chop","saw","forge","trade","sweep","carry","feed_chickens","feed_horse","chase","sit_fire","weave","sort_goods","repair_cart"];
 for(let seed=0;seed<10;seed++)for(const job of jobs)for(const body of ["adult","child","elder"]){
 const a=buildVillager(seed,job,body),n=a.position.length/3;const ok=(v)=>{if(!v)throw Error("rig invariant");count++};
 ok(a.triangles<=1200&&a.triangles>0);ok(a.color.length===n*3&&a.skinIndex.length===n*4&&a.skinWeight.length===n*4);ok(a.position.every(Number.isFinite)&&a.color.every(x=>x>=0&&x<=1));ok(a.skinIndex.every(x=>x>=0&&x<a.bones.length));ok(a.skinWeight.every((x,i)=>x===(i%4===0?1:0)));ok(JSON.stringify(a)===JSON.stringify(buildVillager(seed,job,body)));
 for(let i=0;i<a.position.length;i+=9){const p=a.position.slice(i,i+3),q=a.position.slice(i+3,i+6),r=a.position.slice(i+6,i+9),u=q.map((v,j)=>v-p[j]),v=r.map((x,j)=>x-p[j]);if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-8)throw Error("degenerate")}
 min=Math.min(min,a.triangles);max=Math.max(max,a.triangles);
 }
 return {rigs:420,checks:count,min,max}
}
function testReview(){
 let checks=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 const palettes=new Set();for(let i=0;i<64;i++){const a=buildVillager(i,"trade");palettes.add(a.color.slice(0,3).join(","));}
 ok(palettes.size>=5,"adjacent seeds should not all have same clothing");
 const jobs=["fish","chop","saw","forge","trade","sweep","carry","feed_chickens","feed_horse","chase","sit_fire","weave","sort_goods","repair_cart"];
 let minRadius=Infinity,maxRadius=0;
 for(let seed=0;seed<12;seed++)for(const job of jobs)for(const body of ["adult","child","elder"]){
 const a=buildVillager(seed,job,body);minRadius=Math.min(minRadius,a.poseRadius);maxRadius=Math.max(maxRadius,a.poseRadius);
 ok(Number.isFinite(a.poseRadius)&&a.poseRadius>=a.headY-.1&&a.poseRadius<4,"bounds");
 ok(a.position.every((v,i)=>i%3!==0||Math.hypot(v,a.position[i+1],a.position[i+2])<=a.poseRadius),"rest pose enclosed");
 // Test rigid transforms under 3 deterministic sets of joint rotations; parent rotation is composed in local order.
 for(const t of [0.35,1.2,-1.3]){
  const def=a.bones;
  function rot(v,angle,axis){const c=Math.cos(angle),s=Math.sin(angle);return axis==="y"?[v[0]*c+v[2]*s,v[1],-v[0]*s+v[2]*c]:[v[0],v[1]*c-v[2]*s,v[1]*s+v[2]*c]}
  for(let i=0;i<a.position.length;i+=9){
   let j=a.skinIndex[i/3*4],v=a.position.slice(i,i+3).map((x,k)=>x-def[j].position[k]);
   while(j>=0){const b=def[j],p=b.parent>=0?def[b.parent].position:[0,0,0];v=rot(v,t*Math.sin(j+1),j===2?"y":"x").map((x,k)=>x+b.position[k]-p[k]);j=b.parent}
   if(Math.hypot(...v)>a.poseRadius+1e-8)throw Error("animated pose escapes bounds");
  }
  checks++;
 }
 }
 return {checks,palettes:palettes.size,rigs:504,minRadius,maxRadius};
}
export {buildVillager,testVillager,testReview};
