// Synthetic reversal and slow translation stress; diagnostic, not an acceptance test.
function stress(helper){
const C=new Function('smooth',helper.replace('export class','class').replaceAll('private ','').replaceAll('readonly ','').replace(/:number|:void/g,'')+';return PivotContacts;')(x=>x*x*(3-2*x));
let routes=0,frames=0,crossed=0,near=0,sliding=0,double=0,maxLag=0,maxJump=0,unsettled=0;
for(const scale of [.78,1,1.07])for(const width of [.12,.18,.24])for(const hz of [15,30,60,120])for(const rate of [1.5,3,6])for(const drift of [0,.06,.12])for(const dir of [-1,1]){
 const f=new C(),dt=1/hz;let prev,nom;
 for(let i=0;i<=Math.ceil(4.5*hz);i++){
 const t=i*dt,a=dir*rate*(t<.65?t:t<1.3?1.3-t:t<1.95?t-1.3:t<2.6?2.6-t:0),w=width*scale,cx=drift*Math.min(t,2.6);
 nom=[cx-w*Math.cos(a),w*Math.sin(a),cx+w*Math.cos(a),-w*Math.sin(a)];
 f.update(...nom,dt,scale);const v=[f.L.x,f.L.z,f.R.x,f.R.z],l=[f.L.lift,f.R.lift];
 const sep=((v[2]-v[0])*Math.cos(a)-(v[3]-v[1])*Math.sin(a))/scale;
 if(sep<0)crossed++;if(sep<.06)near++;
 if(l[0]>1e-9&&l[1]>1e-9)double++;
 maxLag=Math.max(maxLag,Math.hypot(v[0]-nom[0],v[1]-nom[1])/scale,Math.hypot(v[2]-nom[2],v[3]-nom[3])/scale);
 if(prev)for(let k=0;k<2;k++){const j=k*2,d=Math.hypot(v[j]-prev.v[j],v[j+1]-prev.v[j+1]);if(l[k]<=1e-9&&prev.l[k]<=1e-9&&d>1e-9){sliding++;maxJump=Math.max(maxJump,d)}}
 prev={v,l};frames++;
 }
 const e=Math.max(Math.hypot(f.L.x-nom[0],f.L.z-nom[1]),Math.hypot(f.R.x-nom[2],f.R.z-nom[3]));if(e>.035*scale+1e-9||f.L.lift||f.R.lift)unsettled++;
 routes++;
}
return {routes,frames,crossed,near,sliding,double,maxLag,maxJump,unsettled};
}
const old="/** Review-only alternating pivot contacts. World X/Z targets, not foot yaw or balance physics. */\nexport class PivotContacts {\n  readonly L={x:0,z:0,lift:0};readonly R={x:0,z:0,lift:0};\n  private have=false;private swing=0;private last=1;private t=0;private sx=0;private sz=0;\n  reset():void{this.have=false;this.swing=0;this.t=0;this.L.lift=this.R.lift=0;}\n  update(lx:number,lz:number,rx:number,rz:number,dt:number,scale:number):void{\n    if(!Number.isFinite(lx+lz+rx+rz+dt+scale)||dt<=0||dt>.15||scale<=0){this.reset();return;}\n    const L=this.L,R=this.R;\n    const dl=Math.hypot(lx-L.x,lz-L.z),dr=Math.hypot(rx-R.x,rz-R.z);\n    if(!this.have||Math.max(dl,dr)>.32*scale){\n      L.x=lx;L.z=lz;R.x=rx;R.z=rz;L.lift=R.lift=0;this.have=true;this.swing=0;this.t=0;return;\n    }\n    if(!this.swing&&Math.max(dl,dr)>.035*scale){\n      this.swing=dl>.035*scale&&dr>.035*scale?-this.last:dl>dr?-1:1;\n      const f=this.swing<0?L:R;this.sx=f.x;this.sz=f.z;this.t=0;\n    }\n    if(!this.swing)return;\n    this.t=Math.min(1,this.t+dt/.22);\n    const f=this.swing<0?L:R,q=smooth(this.t),x=this.swing<0?lx:rx,z=this.swing<0?lz:rz;\n    f.x=this.sx+(x-this.sx)*q;f.z=this.sz+(z-this.sz)*q;\n    f.lift=.055*scale*Math.sin(Math.PI*this.t)**2;\n    if(this.t>=1){f.lift=0;this.last=this.swing;this.swing=0;}\n  }\n}\n",next="/** Review-only alternating pivot contacts. World X/Z targets, not foot yaw or balance physics. */\nexport class PivotContacts {\n  readonly L={x:0,z:0,lift:0};readonly R={x:0,z:0,lift:0};\n  private have=false;private swing=0;private last=1;private t=0;private sx=0;private sz=0;private cx=0;private cz=0;private duration=.22;\n  reset():void{this.have=false;this.swing=0;this.t=0;this.L.lift=this.R.lift=0;}\n  update(lx:number,lz:number,rx:number,rz:number,dt:number,scale:number):void{\n    if(!Number.isFinite(lx+lz+rx+rz+dt+scale)||dt<=0||dt>.15||scale<=0){this.reset();return;}\n    const L=this.L,R=this.R;\n    const dl=Math.hypot(lx-L.x,lz-L.z),dr=Math.hypot(rx-R.x,rz-R.z);\n    const cx=(lx+rx)*.5,cz=(lz+rz)*.5;\n    const relocated=Math.hypot(cx-this.cx,cz-this.cz)>.32*scale;\n    this.cx=cx;this.cz=cz;\n    if(!this.have||relocated){\n      L.x=lx;L.z=lz;R.x=rx;R.z=rz;L.lift=R.lift=0;this.have=true;this.swing=0;this.t=0;return;\n    }\n    if(!this.swing&&Math.max(dl,dr)>.035*scale){\n      this.swing=dl>.035*scale&&dr>.035*scale?-this.last:dl>dr?-1:1;\n      const f=this.swing<0?L:R;this.sx=f.x;this.sz=f.z;this.t=0;\n      this.duration=.22-.10*smooth(Math.min(1,Math.max(0,(Math.max(dl,dr)/scale-.07)/.20)));\n    }\n    if(!this.swing)return;\n    const urgent=Math.max(dl,dr)/scale;\n    this.duration=Math.min(this.duration,.22-.10*smooth(Math.min(1,Math.max(0,(urgent-.07)/.20))));\n    this.t=Math.min(1,this.t+dt/this.duration);\n    const f=this.swing<0?L:R,q=smooth(this.t),x=this.swing<0?lx:rx,z=this.swing<0?lz:rz;\n    f.x=this.sx+(x-this.sx)*q;f.z=this.sz+(z-this.sz)*q;\n    f.lift=.055*scale*Math.sin(Math.PI*this.t)**2;\n    if(this.t>=1){f.lift=0;this.last=this.swing;this.swing=0;}\n  }\n}\n";
console.log(JSON.stringify({before:stress(old),after:stress(next)},null,2));
