// Optional neutral-ended presentation clips for the complete portable horse.
function createHorseIdleBaker(api){
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',rad=Math.PI/180,cl=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=cl(x);return x*x*x*(x*(6*x-15)+10);},unit=q=>q.map(x=>x/Math.hypot(...q)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],axis=(i,a)=>{const q=[0,0,0,Math.cos(a*rad/2)];q[i]=Math.sin(a*rad/2);return q;},orient=(yaw,pitch,roll)=>unit(qm(qm(axis(1,yaw),axis(2,pitch)),axis(0,roll)));
 const clips=[{name:'IdleCalm',seconds:12,turn:7,ear:9,tail:5,breaths:3},{name:'IdleAlert',seconds:12,turn:15,ear:18,tail:7,breaths:4},{name:'IdleSpirited',seconds:12,turn:19,ear:22,tail:12,breaths:5},{name:'AttendLeft',seconds:3,turn:22,ear:24,tail:2,breaths:0,direction:1},{name:'AttendRight',seconds:3,turn:22,ear:24,tail:2,breaths:0,direction:-1}];
 function encode(b){let s='';for(let i=0;i<b.length;i+=3){const v=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0);s+=alphabet[(v>>>18)&63]+alphabet[(v>>>12)&63]+(i+1<b.length?alphabet[(v>>>6)&63]:'=')+(i+2<b.length?alphabet[v&63]:'=');}return s;}
 // All clips return to the same neutral local pose and zero weights. Attention direction +1 means +Z (horse left).
 function sample(spec,t,mounted){
  const u=t/spec.seconds,p=2*Math.PI*u,e=smooth(Math.min(u,1-u)/.12),s=Math.sin,c=Math.cos,dir=spec.direction||0;
  const focus=dir?dir*smooth(u/.22)*smooth((1-u)/.30):e*(.70*s(p)+.30*s(2*p-.6)),yaw=-spec.turn*focus,pitch=dir?0:2.5*e*s(2*p+.2),tail=e*spec.tail*s((dir?1:2)*p-.35),rotations={};
  if(!mounted){rotations.neck=orient(yaw*.58,pitch*.6,0);rotations.head=orient(yaw*.42,pitch*.4,0);}
  for(const side of [1,-1]){const label=side===1?'L':'R',bias=dir?(-dir*spec.ear*(side===dir?.90:.45)*Math.abs(focus)):spec.ear*e*(.55*s(3*p+side*.6)+.20*s(5*p-side*.8));
   rotations['ear.'+label]=orient(bias,3*e*s(2*p+side*.7),side*2*e*s(p));}
  rotations.tail=orient(tail,2*e*s(p),0);rotations.tailTip=orient(tail*.55+2*e*s(2*p-.8),1.5*e*s(p-.5),0);
  for(let i=0;i<6;i++)rotations['mane.'+i]=orient(0,1.2*e*s(2*p-i*.17),2.5*e*s(p-i*.23));
  const breath=spec.breaths?(1-c(spec.breaths*p))*.5:0;
  return {rotations,weights:[breath,0,0,0,0]};
 }
 function bake(source,{mounted=false}={}){
  if(typeof mounted!=='boolean'||source.meshes?.length!==1||JSON.stringify(source.meshes[0].extras?.targetNames)!==JSON.stringify(['breath','flex.FL','flex.FR','flex.HL','flex.HR'])||clips.some(c=>source.animations.some(a=>a.name===c.name)))throw Error('expected unmixed body morph horse');
  const b=api.bytes(source),doc=JSON.parse(JSON.stringify(source)),ids=Object.fromEntries(doc.nodes.map((n,i)=>[n.name,i])),meshNode=doc.nodes.findIndex(n=>n.mesh===0),required=['neck','head','tail','tailTip','ear.L','ear.R',...Array.from({length:6},(_,i)=>'mane.'+i)];
  if(meshNode<0||required.some(n=>ids[n]===undefined)||required.some(n=>doc.nodes[ids[n]].rotation||doc.nodes[ids[n]].scale))throw Error('unsupported rest skeleton');
  const chunks=[b];let offset=b.length;
  function append(rows,type,bounds=false){const n=type==='VEC4'?4:1,data=new Uint8Array(rows.length*n*4),dv=new DataView(data.buffer);rows.forEach((a,i)=>a.forEach((x,j)=>dv.setFloat32((i*n+j)*4,x,true)));const pad=(4-offset%4)%4;if(pad){chunks.push(new Uint8Array(pad));offset+=pad;}const view=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length})-1;chunks.push(data);offset+=data.length;return doc.accessors.push({bufferView:view,componentType:5126,count:rows.length,type,...(bounds?{min:[rows[0][0]],max:[rows.at(-1)[0]]}:{})})-1;}
  for(const spec of clips){const ts=Array.from({length:spec.seconds*30+1},(_,i)=>[i/30]),samples=ts.map(([t])=>sample(spec,t,mounted));const first=sample(spec,0,mounted);samples[0]=first;samples[samples.length-1]=first;const input=append(ts,'SCALAR',true),a={name:spec.name,samplers:[],channels:[],extras:{loop:!spec.direction,oneShot:!!spec.direction,mounted,presentationOnly:true,neutralEndpoints:true,direction:spec.direction||0}};
   function track(node,path,rows,type){const output=append(rows,type),sampler=a.samplers.push({input,output,interpolation:'LINEAR'})-1;a.channels.push({sampler,target:{node,path}});}
   for(const name of Object.keys(first.rotations)){const qs=samples.map(s=>s.rotations[name]);for(let i=1;i<qs.length;i++)if(dot(qs[i-1],qs[i])<0)qs[i]=qs[i].map(x=>-x);track(ids[name],'rotation',qs,'VEC4');}
   track(meshNode,'weights',samples.flatMap(s=>s.weights.map(x=>[x])),'SCALAR');doc.animations.push(a);
  }
  const out=new Uint8Array(offset);let cursor=0;for(const c of chunks){out.set(c,cursor);cursor+=c.length;}doc.buffers[0]={...doc.buffers[0],byteLength:out.length,uri:'data:application/octet-stream;base64,'+encode(out)};doc.asset.extras={...doc.asset.extras,idleMotion:{mounted,clips:clips.map(c=>c.name),nativeValidated:false}};return doc;
 }
 return {bake,sample,clips};
}
export {createHorseIdleBaker};
