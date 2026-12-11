// Actual helper replay with analytic support/leg reach fixtures, not integrated animation.
function audit(helper){
 const body=helper.slice(helper.indexOf('):void {')+8,helper.lastIndexOf('}')).replace(/:number/g,'');
 const fn=new Function('out','lx','ly','lz','lr','rx','ry','rz','rr','tx','tz','sx','sy','sz','oldX','oldZ','dt',body);
 const def=(x,y,z,r)=>Math.max(0,-y-Math.sqrt(Math.max(.01,r*r-x*x-z*z)));
 let cases=0,nonzero=0,zero=0,clipped=0,maxShift=0,maxDelta=0,improved=0,worse=0,invalid=0,baselineMean=0,newMean=0;
 for(const [lr,rr] of [[.782,.782],[.762,.762],[.642,.642]])for(const [sx,sy,sz] of [[1,1,1],[.94,.8835,.94],[1.1,1.07,1.1]])for(const dt of [1/15,1/30,1/60,1/120])for(const lX of [-.22,-.08,0,.08,.22])for(const rX of [-.22,-.08,0,.08,.22])for(const depth of [.45,.59,.72,.79])for(const z of [-.24,0,.24])for(const side of [-1,1]){
   const ly=-depth,ry=-depth+.06,lz=z,rz=-z,tx=side*.06,tz=z*.15,out={};
   fn(out,lX,ly,lz,lr,rX,ry,rz,rr,tx,tz,sx,sy,sz,0,0,dt);
   const before=Math.max(def(lX,ly,lz,lr),def(rX,ry,rz,rr));
   const after=Math.max(def(lX-out.x/sx,ly,lz-out.z/sz,lr),def(rX-out.x/sx,ry,rz-out.z/sz,rr));
   const delta=(after-before)*sy,dist=Math.hypot(out.x,out.z);cases++;
   if(!Number.isFinite(dist)||dist>.045*sy+1e-10||delta>.008+1e-10)throw Error('budget');
   if(Math.abs(lX-out.x/sx)>Math.max(Math.abs(lX),Math.max(.015,-ly)*Math.tan(.45))+1e-8||Math.abs(rX-out.x/sx)>Math.max(Math.abs(rX),Math.max(.015,-ry)*Math.tan(.45))+1e-8)throw Error('roll budget');
   if(dist>1e-10){nonzero++;const want=Math.min(Math.hypot(tx,tz),.045*sy)*(1-Math.exp(-dt*12));if(dist<want-1e-10)clipped++;}else zero++;
   if(delta<-1e-9)improved++;if(delta>1e-9)worse++;
   maxShift=Math.max(maxShift,dist);maxDelta=Math.max(maxDelta,delta);
   // Proxy: distance from visual body centre to a chosen stance-side point, not actual COM.
   baselineMean+=Math.hypot(side*.1,z*.3);newMean+=Math.hypot(side*.1-out.x,z*.3-out.z);
 }
 let temporal=0,maxTemporal=0,release=0;
 for(const hz of [15,30,60,120])for(const side of [-1,1]){
   const out={},dt=1/hz;let px=0,pz=0;
   for(let i=0;i<3*hz;i++){
    const on=i<hz*2,tx=on?side*.045:0;
    fn(out,0,-.65,0,.782,0,-.6,0,.782,tx,0,1,1,1,px,pz,dt);
    maxTemporal=Math.max(maxTemporal,Math.hypot(out.x-px,out.z-pz));px=out.x;pz=out.z;temporal++;
   }
   if(Math.abs(px)>1e-5)throw Error('release decay');release++;
 }
 for(const v of [NaN,Infinity,-Infinity,0,-1]){const out={x:4,z:4};fn(out,0,-.65,0,.782,0,-.6,0,.782,.03,0,v,1,1,0,0,.016);if(out.x||out.z)throw Error('invalid');invalid++}
 return {cases,nonzero,zero,clipped,maxShiftMm:maxShift*1000,maxDeficitIncreaseMm:maxDelta*1000,improved,worse,baselineProxyMm:baselineMean/cases*1000,newProxyMm:newMean/cases*1000,temporal,maxTemporalMm:maxTemporal*1000,release,invalid};
}
const helper="/** Visual support-foot bias; not mass, force or dynamic stability simulation.\n * Input feet relative to hips in body-local space; output is body-parent-local X/Z. */\nexport function supportShift(out:{x:number;z:number},lx:number,ly:number,lz:number,lr:number,\n  rx:number,ry:number,rz:number,rr:number,tx:number,tz:number,sx:number,sy:number,sz:number,oldX:number,oldZ:number,dt:number):void {\n  out.x=out.z=0;\n  if(!Number.isFinite(lx+ly+lz+lr+rx+ry+rz+rr+tx+tz+sx+sy+sz+oldX+oldZ+dt)||Math.min(sx,sy,sz,lr,rr)<=0||dt<=0)return;\n  const cap=.045*sy,mag=Math.hypot(tx,tz),factor=mag>cap?cap/mag:1,k=1-Math.exp(-Math.min(dt,.15)*12);\n  let x=oldX+(tx*factor-oldX)*k,z=oldZ+(tz*factor-oldZ)*k;\n  const size=Math.hypot(x,z);if(size>cap){x*=cap/size;z*=cap/size;}\n  const deficit=(x:number,y:number,z:number,r:number)=>Math.max(0,-y-Math.sqrt(Math.max(.01,r*r-x*x-z*z)));\n  const before=Math.max(deficit(lx,ly,lz,lr),deficit(rx,ry,rz,rr));\n  // Preserve the existing reach policy to within an 8mm parent-local budget.\n  // Also reject increasing lateral angle beyond the original IK roll clamp.\n  const lcap=Math.max(Math.abs(lx),Math.max(.015,-ly)*Math.tan(.45));\n  const rcap=Math.max(Math.abs(rx),Math.max(.015,-ry)*Math.tan(.45));\n  for(let i=0;i<5;i++){\n    const dx=x/sx,dz=z/sz;\n    const after=Math.max(deficit(lx-dx,ly,lz-dz,lr),deficit(rx-dx,ry,rz-dz,rr));\n    if((after-before)*sy<=.008&&Math.abs(lx-dx)<=lcap+1e-9&&Math.abs(rx-dx)<=rcap+1e-9){out.x=x;out.z=z;return;}\n    x*=.5;z*=.5;\n  }\n}\n";
console.log(JSON.stringify(audit(helper),null,2));
