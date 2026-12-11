// Pure target heading and projected ankle-heading model, no Three or visual rig.
function audit(helper,heading){
 const wrap=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const C=new Function('smooth','angleDelta',helper.replace('export class','class').replaceAll('private ','').replaceAll('readonly ','').replace(/:number|:void/g,'')+';return PivotContacts;')(x=>x*x*(3-2*x),wrap);
 const fn=new Function('clamp',heading.replace('export function','function').replace(/:ArrayLike<number>|:number/g,'')+';return pivotAnkleYaw;')(clamp);
 let routes=0,frames=0,locked=0,slip=0,oldSlip=0,maxLag=0,capped=0,finalMax=0,double=0,positionSlip=0,crossed=0,actualSlip=0,actualMax=0;
 for(const scale of [.78,1,1.07])for(const width of [.12,.18,.24])for(const hz of [15,30,60,120])for(const rate of [1.5,3,6])for(const dir of [-1,1])for(const kind of ['arc','reverse']){
 const f=new C(),dt=1/hz;let prev=null;
 for(let i=0;i<=Math.ceil(4.5*hz);i++){
 const t=i*dt,a=3+dir*(kind==='arc'?Math.min(Math.PI,rate*t):rate*(t<.65?t:t<1.3?1.3-t:t<1.95?t-1.3:t<2.6?2.6-t:0)),w=width*scale;
 const nom=[-w*Math.cos(a),w*Math.sin(a),w*Math.cos(a),-w*Math.sin(a)];f.update(...nom,dt,scale,a);
 const v=[f.L.x,f.L.z,f.R.x,f.R.z],l=[f.L.lift,f.R.lift],y=[f.L.yaw,f.R.yaw],render=[];
 const m=[Math.cos(a),0,-Math.sin(a),0,0,1,0,0,Math.sin(a),0,Math.cos(a),0];
 if(l[0]>1e-9&&l[1]>1e-9)double++;
 if(((v[2]-v[0])*Math.cos(a)-(v[3]-v[1])*Math.sin(a))/scale<0)crossed++;
 for(let k=0;k<2;k++){
 const lag=Math.abs(wrap(y[k],a));maxLag=Math.max(maxLag,lag);if(lag>Math.PI/4)capped++;
 render[k]=a+fn(y[k],0,m);
 if(prev&&l[k]<=1e-9&&prev.l[k]<=1e-9){locked++;if(Math.abs(wrap(y[k],prev.y[k]))>1e-9)slip++;if(Math.abs(wrap(a,prev.a))>1e-9)oldSlip++;if(Math.hypot(v[k*2]-prev.v[k*2],v[k*2+1]-prev.v[k*2+1])>1e-9)positionSlip++;
 const d=Math.abs(wrap(render[k],prev.render[k]));if(d>1e-9)actualSlip++;actualMax=Math.max(actualMax,d);}
 }
 prev={v,l,y,a,render};frames++;
 }
 finalMax=Math.max(finalMax,Math.abs(wrap(prev.y[0],prev.a)),Math.abs(wrap(prev.y[1],prev.a)));routes++;
 }
 let matrixCases=0,exact=0,limited=0,maxError=0;
 for(const w of [.94,1,1.1])for(const h of [.8835,1,1.07])for(const a of [-2.9,0,.7,2.8])for(const roll of [-.45,0,.45])for(const target of [-1,-.6,-.3,0,.3,.6,1]){
 const m=[Math.cos(a)*w,0,-Math.sin(a)*w,0,0,h,0,0,Math.sin(a)*w,0,Math.cos(a)*w,0];
 const y=a+target,phi=fn(y,roll,m),x=Math.cos(roll)*m[0]*Math.sin(phi)+m[8]*Math.cos(phi),z=Math.cos(roll)*m[2]*Math.sin(phi)+m[10]*Math.cos(phi),e=Math.abs(wrap(Math.atan2(x,z),y));
 matrixCases++;if(Math.abs(phi)>Math.PI/4+1e-12)throw Error('cap');
 if(Math.abs(phi)<Math.PI/4-1e-9){exact++;if(e>1e-10)throw Error('heading');}else{limited++;maxError=Math.max(maxError,e);}
 }
 if(slip||double||crossed||positionSlip)throw Error('target regression');
 return {routes,frames,locked,slip,oldSlip,maxLagDeg:maxLag*180/Math.PI,capped,finalMaxDeg:finalMax*180/Math.PI,double,positionSlip,crossed,actualSlip,actualMaxDeg:actualMax*180/Math.PI,matrixCases,exact,limited,maxErrorDeg:maxError*180/Math.PI};
}
const helper="/** Review-only alternating pivot contacts. World X/Z and heading targets, not balance physics. */\nexport class PivotContacts {\n  readonly L={x:0,z:0,lift:0,yaw:0};readonly R={x:0,z:0,lift:0,yaw:0};\n  private have=false;private swing=0;private last=1;private t=0;private sx=0;private sz=0;private cx=0;private cz=0;private duration=.22;private syaw=0;\n  reset():void{this.have=false;this.swing=0;this.t=0;this.L.lift=this.R.lift=0;}\n  update(lx:number,lz:number,rx:number,rz:number,dt:number,scale:number,yaw=0):void{\n    if(!Number.isFinite(lx+lz+rx+rz+dt+scale+yaw)||dt<=0||dt>.15||scale<=0){this.reset();return;}\n    const L=this.L,R=this.R;\n    const dl=Math.hypot(lx-L.x,lz-L.z),dr=Math.hypot(rx-R.x,rz-R.z);\n    const cx=(lx+rx)*.5,cz=(lz+rz)*.5;\n    const relocated=Math.hypot(cx-this.cx,cz-this.cz)>.32*scale;\n    this.cx=cx;this.cz=cz;\n    if(!this.have||relocated){\n      L.x=lx;L.z=lz;R.x=rx;R.z=rz;L.lift=R.lift=0;L.yaw=R.yaw=yaw;this.have=true;this.swing=0;this.t=0;return;\n    }\n    const el=Math.max(dl/scale,.175*Math.abs(angleDelta(yaw,L.yaw))),er=Math.max(dr/scale,.175*Math.abs(angleDelta(yaw,R.yaw)));\n    if(!this.swing&&Math.max(el,er)>.035){\n      this.swing=el>.035&&er>.035?-this.last:el>er?-1:1;\n      const f=this.swing<0?L:R;this.sx=f.x;this.sz=f.z;this.syaw=f.yaw;this.t=0;\n      this.duration=.22-.10*smooth(Math.min(1,Math.max(0,(Math.max(el,er)-.07)/.20)));\n    }\n    if(!this.swing)return;\n    const urgent=Math.max(el,er);\n    this.duration=Math.min(this.duration,.22-.10*smooth(Math.min(1,Math.max(0,(urgent-.07)/.20))));\n    this.t=Math.min(1,this.t+dt/this.duration);\n    const f=this.swing<0?L:R,q=smooth(this.t),x=this.swing<0?lx:rx,z=this.swing<0?lz:rz;\n    f.x=this.sx+(x-this.sx)*q;f.z=this.sz+(z-this.sz)*q;f.yaw=this.syaw+angleDelta(yaw,this.syaw)*q;\n    f.lift=.055*scale*Math.sin(Math.PI*this.t)**2;\n    if(this.t>=1){f.yaw=yaw;f.lift=0;this.last=this.swing;this.swing=0;}\n  }\n}\n",heading="/** Invert the projected forward basis of the existing roll-only sole, then cap local ankle yaw. */\nexport function pivotAnkleYaw(yaw:number,roll:number,m:ArrayLike<number>):number{\n  const c=Math.cos(roll),s=Math.sin(roll),ax=c*m[0]+s*m[4],az=c*m[2]+s*m[6],bx=m[8],bz=m[10];\n  const det=ax*bz-az*bx;\n  if(!Number.isFinite(det+yaw)||det<1e-6)return 0;\n  const x=Math.sin(yaw),z=Math.cos(yaw);\n  return clamp(Math.atan2((bz*x-bx*z)/det,(ax*z-az*x)/det),-Math.PI/4,Math.PI/4);\n}\n";
console.log(JSON.stringify(audit(helper,heading),null,2));
