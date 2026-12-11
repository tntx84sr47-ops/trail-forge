// Replays the previous helper and current replacement on identical synthetic target routes. No Three or renderer.
export function audit(helper){
const js=helper.replace('export class','class').replaceAll('private ','').replaceAll('readonly ','').replace(/:number|:void/g,'');
const C=new Function('smooth',js+';return PivotContacts;')(x=>x*x*(3-2*x));
let routes=0,frames=0,steps=0,double=0,sliding=0,maxFinal=0,maxLift=0,reset=0,baseTravel=0,newTravel=0,maxLag=0,crossed=0,nearCross=0,maxJump=0,lagOver=0;
for(const scale of [.78,1,1.07])for(const width of [.12,.18,.24])for(const deg of [-180,-90,-45,45,90,180])for(const hz of [15,30,60,120])for(const dur of [.5,1,2]){
 const f=new C(),dt=1/hz;let prev=null,nomPrev=null,routeSteps=0;
 for(let i=0;i<=Math.ceil((dur+1.5)*hz);i++){
  const a=deg*Math.PI/180*Math.min(1,i*dt/dur),w=width*scale;
  const nom=[-w*Math.cos(a),w*Math.sin(a),w*Math.cos(a),-w*Math.sin(a)];
  f.update(...nom,dt,scale);const v=[f.L.x,f.L.z,f.R.x,f.R.z],l=[f.L.lift,f.R.lift];
  const lag=Math.max(Math.hypot(v[0]-nom[0],v[1]-nom[1]),Math.hypot(v[2]-nom[2],v[3]-nom[3]))/scale;
  maxLag=Math.max(maxLag,lag);if(lag>.32)lagOver++;
  const separation=((v[2]-v[0])*Math.cos(a)-(v[3]-v[1])*Math.sin(a))/scale;
  if(separation<0)crossed++;if(separation<.06)nearCross++;
  if(l[0]>1e-9&&l[1]>1e-9)double++;maxLift=Math.max(maxLift,...l);
  if(prev){for(let k=0;k<2;k++){const j=k*2,d=Math.hypot(v[j]-prev.v[j],v[j+1]-prev.v[j+1]);baseTravel+=Math.hypot(nom[j]-nomPrev[j],nom[j+1]-nomPrev[j+1]);if(l[k]<=1e-9&&prev.l[k]<=1e-9&&d>1e-9){sliding++;newTravel+=d;maxJump=Math.max(maxJump,d);}if(l[k]>1e-9&&prev.l[k]<=1e-9){steps++;routeSteps++;}}}
  prev={v,l};nomPrev=nom;frames++;
 }
 const e=Math.max(Math.hypot(f.L.x-nomPrev[0],f.L.z-nomPrev[1]),Math.hypot(f.R.x-nomPrev[2],f.R.z-nomPrev[3]));
 maxFinal=Math.max(maxFinal,e);if(e>.035*scale+1e-9||f.L.lift!==0||f.R.lift!==0)throw Error('settle '+e);routes++;
}
for(const dt of [1/15,1/60,1/120])for(const off of [.5,2,10]){const f=new C();f.update(-.18,0,.18,0,dt,1);f.update(off-.18,0,off+.18,0,dt,1);if(f.L.x!==off-.18||f.R.x!==off+.18||f.L.lift||f.R.lift)throw Error('large relocation');f.reset();f.update(-.18,0,.18,0,dt,1);if(f.L.x!==-.18||f.R.x!==.18)throw Error('explicit reset');reset++;}
if(double)throw Error('double swing');
return {routes,frames,steps,double,sliding,maxFinal,maxLift,reset,baseTravel,newTravel,maxLag,crossed,nearCross,maxJump,lagOver};
}
const old="/** Review-only alternating pivot contacts. World X/Z targets, not foot yaw or balance physics. */\nexport class PivotContacts {\n  readonly L={x:0,z:0,lift:0};readonly R={x:0,z:0,lift:0};\n  private have=false;private swing=0;private last=1;private t=0;private sx=0;private sz=0;\n  reset():void{this.have=false;this.swing=0;this.t=0;this.L.lift=this.R.lift=0;}\n  update(lx:number,lz:number,rx:number,rz:number,dt:number,scale:number):void{\n    if(!Number.isFinite(lx+lz+rx+rz+dt+scale)||dt<=0||dt>.15||scale<=0){this.reset();return;}\n    const L=this.L,R=this.R;\n    const dl=Math.hypot(lx-L.x,lz-L.z),dr=Math.hypot(rx-R.x,rz-R.z);\n    if(!this.have||Math.max(dl,dr)>.32*scale){\n      L.x=lx;L.z=lz;R.x=rx;R.z=rz;L.lift=R.lift=0;this.have=true;this.swing=0;this.t=0;return;\n    }\n    if(!this.swing&&Math.max(dl,dr)>.035*scale){\n      this.swing=dl>.035*scale&&dr>.035*scale?-this.last:dl>dr?-1:1;\n      const f=this.swing<0?L:R;this.sx=f.x;this.sz=f.z;this.t=0;\n    }\n    if(!this.swing)return;\n    this.t=Math.min(1,this.t+dt/.22);\n    const f=this.swing<0?L:R,q=smooth(this.t),x=this.swing<0?lx:rx,z=this.swing<0?lz:rz;\n    f.x=this.sx+(x-this.sx)*q;f.z=this.sz+(z-this.sz)*q;\n    f.lift=.055*scale*Math.sin(Math.PI*this.t)**2;\n    if(this.t>=1){f.lift=0;this.last=this.swing;this.swing=0;}\n  }\n}\n";
const next="/** Review-only alternating pivot contacts. World X/Z targets, not foot yaw or balance physics. */\nexport class PivotContacts {\n  readonly L={x:0,z:0,lift:0};readonly R={x:0,z:0,lift:0};\n  private have=false;private swing=0;private last=1;private t=0;private sx=0;private sz=0;private cx=0;private cz=0;private duration=.22;\n  reset():void{this.have=false;this.swing=0;this.t=0;this.L.lift=this.R.lift=0;}\n  update(lx:number,lz:number,rx:number,rz:number,dt:number,scale:number):void{\n    if(!Number.isFinite(lx+lz+rx+rz+dt+scale)||dt<=0||dt>.15||scale<=0){this.reset();return;}\n    const L=this.L,R=this.R;\n    const dl=Math.hypot(lx-L.x,lz-L.z),dr=Math.hypot(rx-R.x,rz-R.z);\n    const cx=(lx+rx)*.5,cz=(lz+rz)*.5;\n    const relocated=Math.hypot(cx-this.cx,cz-this.cz)>.32*scale;\n    this.cx=cx;this.cz=cz;\n    if(!this.have||relocated){\n      L.x=lx;L.z=lz;R.x=rx;R.z=rz;L.lift=R.lift=0;this.have=true;this.swing=0;this.t=0;return;\n    }\n    if(!this.swing&&Math.max(dl,dr)>.035*scale){\n      this.swing=dl>.035*scale&&dr>.035*scale?-this.last:dl>dr?-1:1;\n      const f=this.swing<0?L:R;this.sx=f.x;this.sz=f.z;this.t=0;\n      this.duration=.22-.10*smooth(Math.min(1,Math.max(0,(Math.max(dl,dr)/scale-.07)/.20)));\n    }\n    if(!this.swing)return;\n    const urgent=Math.max(dl,dr)/scale;\n    this.duration=Math.min(this.duration,.22-.10*smooth(Math.min(1,Math.max(0,(urgent-.07)/.20))));\n    this.t=Math.min(1,this.t+dt/this.duration);\n    const f=this.swing<0?L:R,q=smooth(this.t),x=this.swing<0?lx:rx,z=this.swing<0?lz:rz;\n    f.x=this.sx+(x-this.sx)*q;f.z=this.sz+(z-this.sz)*q;\n    f.lift=.055*scale*Math.sin(Math.PI*this.t)**2;\n    if(this.t>=1){f.lift=0;this.last=this.swing;this.swing=0;}\n  }\n}\n";
const before=audit(old),after=audit(next);
if(after.sliding||after.double||after.crossed||after.lagOver)throw Error('regression');
console.log(JSON.stringify({before,after},null,2));
