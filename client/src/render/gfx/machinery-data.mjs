// MACHINERY-1: visual geometry and authoritative-phase adapter only.
function machineGeometry(kind,tier=1){
 const types=["waterwheel","sawmill","forge","crane","grainmill","loom","pump","winch"];
 if(!types.includes(kind)||![1,2,3].includes(tier))throw Error("invalid machine");
 const parts=[],wood="#89613c",dark="#5b4030",iron="#68727a",stone="#9c9280",bronze="#b59154",cloth="#c5b795";
 const scale=1+(tier-1)*.14;
 const lin=n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4;
 function part(id,pivot,axis,build){const position=[],color=[];
  const tri=(a,b,c,hex)=>{const rgb=[1,3,5].map(i=>lin(parseInt(hex.slice(i,i+2),16)/255));for(const v of [a,b,c]){position.push(...v.map((n,i)=>(n-pivot[i])*scale));color.push(...rgb)}};
  const quad=(a,b,c,d,h)=>{tri(a,b,c,h);tri(a,c,d,h)};
  function prism(poly,z0,z1,h){const A=poly.map(([x,y])=>[x,y,z0]),B=poly.map(([x,y])=>[x,y,z1]);for(let i=1;i<A.length-1;i++){tri(A[0],A[i+1],A[i],h);tri(B[0],B[i],B[i+1],h)}for(let i=0;i<A.length;i++){const j=(i+1)%A.length;quad(A[i],A[j],B[j],B[i],h)}}
  const box=(x,y,z,w,h,d,c)=>prism([[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]],z-d/2,z+d/2,c);
  function ring(cx,cy,z,r,t,d,h,n=12){for(let i=0;i<n;i++){const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;const p=(rr,t)=>[cx+rr*Math.cos(t),cy+rr*Math.sin(t)];prism([p(r-t,a),p(r,a),p(r,b),p(r-t,b)],z-d/2,z+d/2,h)}}
  function disk(cx,cy,z,r,d,h,n=12){prism(Array.from({length:n},(_,i)=>[cx+r*Math.cos(i*2*Math.PI/n),cy+r*Math.sin(i*2*Math.PI/n)]),z-d/2,z+d/2,h)}
  function beam(x,y,z,len,w,d,angle,h){const c=Math.cos(angle),s=Math.sin(angle);const poly=[[-len/2,-w/2],[len/2,-w/2],[len/2,w/2],[-len/2,w/2]].map(([a,b])=>[x+a*c-b*s,y+a*s+b*c]);prism(poly,z-d/2,z+d/2,h)}
  build({box,ring,disk,beam});parts.push({id,pivot:pivot.map(n=>n*scale),axis,position,color,triangles:position.length/9});
 }
 part("base",[0,0,0],"none",({box})=>{
  if(kind==="waterwheel"){for(const z of [-.55,.55])box(0,.72,z,.28,1.44,.28,wood);box(0,.09,0,2.8,.18,1.6,stone)}
  if(kind==="sawmill"){box(0,.22,0,2.8,.44,1.3,dark);for(const x of [-1.15,1.15])box(x,.65,0,.22,.9,1,wood);box(0,1.15,0,2.8,.13,.9,wood)}
  if(kind==="forge"){box(0,.25,0,1.6,.5,1.1,stone);box(0,.68,0,.65,.36,.65,iron);box(0,.89,0,1.1,.14,.6,iron);box(-.67,1.4,0,.22,2.8,.28,wood)}
  if(kind==="crane"){box(0,.18,0,2.4,.36,2.4,stone);box(0,1.7,0,.45,3,.45,wood)}
  if(kind==="grainmill"){box(0,.36,0,1.6,.72,1.6,stone);for(const x of [-.65,.65])box(x,1.1,0,.18,1.05,.18,wood)}
  if(kind==="loom"){for(const x of [-.8,.8])box(x,.95,0,.15,1.9,.8,wood);box(0,1.9,0,1.75,.15,.8,wood);box(0,.35,0,1.75,.15,.8,wood)}
  if(kind==="pump"){box(0,.15,0,1.6,.3,1.4,stone);box(0,.8,0,.5,1.2,.5,iron);box(.45,1.15,0,.65,.15,.15,bronze)}
  if(kind==="winch"){box(0,.12,0,1.5,.24,1.2,stone);for(const x of [-.6,.6])box(x,.64,0,.18,1,.2,wood)}
 });
 if(kind==="waterwheel")part("wheel",[0,1.48,0],"rz",({ring,disk,beam,box})=>{ring(0,1.48,0,1.3,.16,.42,wood);disk(0,1.48,0,.19,.7,iron);for(let i=0;i<8;i++){const a=i*Math.PI/4;beam(0,1.48,0,2.4,.10,.12,a,dark);beam(1.12*Math.cos(a),1.48+1.12*Math.sin(a),0,.40,.13,.64,a+Math.PI/2,wood)}box(0,1.48,0,.18,.18,1.35,iron)});
 if(kind==="sawmill"){part("blade",[0,1.2,0],"rz",({disk,beam})=>{disk(0,1.2,0,.46,.055,iron,16);for(let i=0;i<16;i++){const a=i*Math.PI/8;beam(.46*Math.cos(a),1.2+.46*Math.sin(a),0,.12,.055,.06,a,iron)}});part("feed",[0,1.3,.27],"tx",({box})=>box(0,1.3,.27,1.4,.22,.3,wood))}
 if(kind==="forge")part("hammer",[-.65,2.15,0],"rz",({box,beam})=>{beam(-.13,2.15,0,1.08,.14,.16,0,wood);box(.37,2.13,0,.29,.38,.3,iron)});
 if(kind==="crane"){part("boom",[0,3.1,0],"ry",({box,beam})=>{box(.8,3.1,0,2.7,.25,.3,wood);beam(.42,2.77,0,1.4,.17,.18,.65,dark)});part("load",[1.75,1.2,0],"ty",({box})=>{box(1.75,1.2,0,.65,.55,.65,wood);box(1.75,1.82,0,.045,.65,.045,iron)})}
 if(kind==="grainmill")part("stone",[0,.84,0],"ry",({box})=>{box(0,.84,0,1.25,.23,1.25,stone);box(0,1.1,0,.18,.40,.18,iron);box(.38,1.13,0,.76,.09,.09,wood)});
 if(kind==="loom")part("shuttle",[0,1.07,0],"tx",({box})=>{box(0,1.07,0,.42,.09,.22,wood);box(0,1.02,.14,.58,.10,.12,cloth)});
 if(kind==="pump")part("lever",[0,1.43,0],"rz",({beam,box})=>{beam(.32,1.43,0,1.3,.11,.12,0,wood);box(.88,1.43,0,.16,.14,.26,bronze)});
 if(kind==="winch")part("drum",[0,.92,0],"rz",({disk,box})=>{disk(0,.92,0,.30,.8,wood);disk(0,.92,-.46,.40,.12,iron);disk(0,.92,.46,.40,.12,iron);box(0,.92,0,.10,.10,1.15,iron)});
 return{kind,tier,parts,triangles:parts.reduce((n,p)=>n+p.triangles,0)};
}
function machinePose(kind,state){
 const allowed=["running","idle","blocked","maintenance","unknown"];
 if(!["waterwheel","sawmill","forge","crane","grainmill","loom","pump","winch"].includes(kind)||!state||!allowed.includes(state.status)||!Number.isFinite(state.phase)||state.phase<0||state.phase>1||!Number.isSafeInteger(state.revision)||state.revision<0)return {valid:false,active:false,parts:{},activity:0};
 const p=state.phase*2*Math.PI,s=Math.sin(p),c=(1-Math.cos(p))/2;
 // A stopped station retains the last authoritative phase; no client-simulated progress.
 const active=state.status==="running",parts={};
 if(kind==="waterwheel")parts.wheel={rz:p};
 if(kind==="sawmill"){parts.blade={rz:p*3};parts.feed={tx:c*.65}}
 if(kind==="forge")parts.hammer={rz:-.8*c};
 // Crane boom remains fixed in this pilot so suspended load stays aligned; lift only.
 if(kind==="crane"){parts.boom={ry:0};parts.load={ty:c*1.25}}
 if(kind==="grainmill")parts.stone={ry:p};
 if(kind==="loom")parts.shuttle={tx:s*.50};
 if(kind==="pump")parts.lever={rz:s*.35};
 if(kind==="winch")parts.drum={rz:p};
 return{valid:true,active,parts,activity:active?1:0};
}
function testMachines(){
 const kinds=["waterwheel","sawmill","forge","crane","grainmill","loom","pump","winch"];let checks=0,min=Infinity,max=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 for(const kind of kinds)for(const tier of [1,2,3]){
  const a=machineGeometry(kind,tier);min=Math.min(min,a.triangles);max=Math.max(max,a.triangles);
  ok(a.parts.length<=3&&a.triangles<=1800,"budget");ok(JSON.stringify(a)===JSON.stringify(machineGeometry(kind,tier)),"determinism");
  for(const q of a.parts){ok(q.position.length===q.color.length&&q.position.every(Number.isFinite),"positions");ok(q.color.every(x=>x>=0&&x<=1),"colors");
   for(let i=0;i<q.position.length;i+=9){const a=q.position.slice(i,i+3),b=q.position.slice(i+3,i+6),c=q.position.slice(i+6,i+9),u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]);if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-9)throw Error("degenerate")}}
  for(let i=0;i<=20;i++){const base={revision:1,phase:i/20,status:"running"},p=machinePose(kind,base);ok(p.valid&&p.active&&Object.values(p.parts).every(x=>Object.values(x).every(Number.isFinite)),"pose");ok(JSON.stringify(p.parts)===JSON.stringify(machinePose(kind,{...base,status:"blocked"}).parts),"pause preserves pose");ok(!machinePose(kind,{...base,status:"maintenance"}).active,"maintenance");ok(!machinePose(kind,{...base,status:"idle"}).active,"idle");}
 }
 ok(!machinePose("forge",{status:"running",phase:NaN,revision:1}).valid,"bad phase");ok(!machinePose("forge",{status:"running",phase:.5,revision:-1}).valid,"bad revision");return{checks,models:24,min,max}
}
export {machineGeometry,machinePose,testMachines};
