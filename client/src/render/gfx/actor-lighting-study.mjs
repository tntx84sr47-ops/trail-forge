import {shadeActorProbe,contactTransmittance,displayRGB} from './actor-lighting-probe.mjs';
/** Orthographic synthetic material/foot contact study; identical geometry both modes. */
const shapes=[];
const ell=(kind,c,r,albedo,thickness=0,accept=()=>true)=>shapes.push({kind,c,r,albedo,thickness,accept});
ell('linen',[0,.95,0],[.96,.76,.43],[.115,.18,.20]);
ell('skin',[0,1.52,0],[.20,.38,.22],[.50,.265,.17]);
ell('skin',[0,2.04,0],[.46,.65,.40],[.50,.265,.17],.12);
ell('skin',[-.45,2.05,0],[.105,.19,.105],[.50,.265,.17],.8);
ell('skin',[.45,2.05,0],[.105,.19,.105],[.50,.265,.17],.8);
ell('skin',[0,2.02,.39],[.095,.15,.12],[.50,.265,.17],.28);
ell('hair',[0,2.16,-.025],[.485,.57,.426],[.045,.025,.016],.12,(x,y)=>y>2.42-.095*x);
for(const side of [-1,1]){
 ell('hair',[side*.18,2.19,.346],[.13,.033,.03],[.046,.025,.016]);
 ell('eye',[side*.17,2.115,.354],[.107,.048,.045],[.59,.57,.51]);
 ell('eye',[side*.17,2.115,.395],[.036,.037,.017],[.08,.12,.10]);
 ell('eye',[side*.17,2.115,.41],[.016,.022,.009],[.012,.012,.012]);
}
ell('skin',[0,1.82,.353],[.125,.025,.032],[.34,.13,.105]);
ell('leather',[-.40,.87,.35],[.10,.55,.10],[.16,.08,.035]);
ell('iron',[.47,.89,.36],[.13,.14,.06],[.35,.36,.38]);
const normalize=v=>{const m=Math.hypot(...v);return v.map(x=>x/m);};
export function renderActorStudy(width,height,enhanced){
 const pixels=new Uint8ClampedArray(width*height*4);
 const L=normalize([-.76,.57,.31]);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=(i+.5-width/2)/height*3.35,y=2.95-(j+.5)/height*3.35;
  let hit=null,z=-Infinity;
  for(const s of shapes){
   const u=(x-s.c[0])/s.r[0],v=(y-s.c[1])/s.r[1],q=1-u*u-v*v;
   if(q<=0||!s.accept(x,y))continue;
   const w=Math.sqrt(q),d=s.c[2]+w*s.r[2];
   if(d>z){z=d;hit={...s,normal:normalize([u/s.r[0],v/s.r[1],w/s.r[2]])};}
  }
  let rgb;
  if(hit){
   const grain=(Math.sin(x*87+y*67)*Math.sin(y*91-x*51))*.012;
   const color=hit.albedo.map(c=>c*(1+grain));
   const occlusion=hit.kind==='skin'?Math.max(.58,1-.30*Math.exp(-((y-1.52)**2)/.022)-.14*Math.exp(-((y-2.15)**2)/.002)):hit.kind==='linen'?Math.max(.65,1-.22*Math.exp(-((x)**2)/.10)):1;
   rgb=displayRGB(shadeActorProbe({kind:hit.kind,albedo:color,normal:hit.normal,view:[0,0,1],light:L,occlusion,thickness:hit.thickness,enhanced}));
  }else{
   const a=Math.max(0,1-Math.hypot(x*.7,(y-1.5)*.38));rgb=[Math.round(26+15*a),Math.round(34+15*a),Math.round(39+15*a)];
  }
  const k=(j*width+i)*4;pixels.set([...rgb,255],k);
 }
 return pixels;
}
export function renderContactStudy(width,height,enhanced){
 const pixels=new Uint8ClampedArray(width*height*4),contacts=[
 {x:-.45,z:0,height:0,rx:.49,rz:.55,yaw:.1,weight:1,grounded:true,receiver:'floor'},
 {x:.43,z:0,height:0,rx:.39,rz:.43,yaw:-.2,weight:1,grounded:true,receiver:'floor'}];
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=(i+.5-width/2)/width*2.8,z=(j+.5-height/2)/height*1.7;
  const foot=contacts.find(c=>((x-c.x)/(.48*c.rx))**2+((z-c.z)/(.55*c.rz))**2<1);
  const tile=(Math.floor(x*3)+Math.floor(z*3))%2===0?.95:1;
  const occ=enhanced?contactTransmittance({x,z,receiver:'floor'},contacts):1;
  const rgb=foot?displayRGB(shadeActorProbe({kind:foot.x<0?'leather':'hoof',albedo:[.12,.075,.045],normal:normalize([(x-foot.x)*1.7,1,(z-foot.z)*1.4]),view:[0,1,0],light:[-.5,.7,.4],enhanced:true})):displayRGB(shadeActorProbe({kind:'ground',albedo:[.20*tile,.23*tile,.19*tile],normal:[0,1,0],view:[0,1,0],light:[-.5,.7,.4],direct:.26,ambient:.85,occlusion:occ,enhanced:true}));
  pixels.set([...rgb,255],(j*width+i)*4);
 }
 return pixels;
}
