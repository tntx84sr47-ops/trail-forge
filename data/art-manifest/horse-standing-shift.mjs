// Optional unmounted flat-ground standing posture animation. No physical balance claim.
function createHorseWeightShift(api){
 const rad=Math.PI/180,ids=['FL','FR','HL','HR'],alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',cl=(x,a,b)=>Math.max(a,Math.min(b,x)),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),rotate=(a,[x,y,z])=>[Math.cos(a)*x-Math.sin(a)*y,Math.sin(a)*x+Math.cos(a)*y,z],qz=a=>[0,0,Math.sin(a/2),Math.cos(a/2)];
 function encode(b){let s='';for(let i=0;i<b.length;i+=3){const v=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0);s+=alphabet[(v>>>18)&63]+alphabet[(v>>>12)&63]+(i+1<b.length?alphabet[(v>>>6)&63]:'=')+(i+2<b.length?alphabet[v&63]:'=');}return s;}
 function rig(doc){const nodes=Object.fromEntries(doc.nodes.map(n=>[n.name,n])),legs=ids.map(id=>{const hip=nodes['hip.'+id].translation,k=nodes['knee.'+id].translation,l=nodes['ankle.'+id].translation;if(k[0]||k[2]||l[0]||l[2]||k[1]>=0||l[1]>=0)throw Error('unsupported legs');return {id,hip,u:-k[1],l:-l[1],ankle:add(add(hip,k),l)};});return legs;}
 function pose(legs,{x=0,drop=0,pitchDeg=0}={}){
  if(![x,drop,pitchDeg].every(Number.isFinite)||Math.abs(x)>.10||drop<0||drop>.28||Math.abs(pitchDeg)>5)return {ok:false,reason:'pose envelope'};
  const pitch=pitchDeg*rad,pivot=[0,1.25,0],T=add(sub(pivot,rotate(pitch,pivot)),[x,-drop,0]),rotations={trunk:qz(pitch)},angles={};
  for(const leg of legs){const d=sub(rotate(-pitch,sub(leg.ankle,T)),leg.hip),length=Math.hypot(d[0],d[1]);if(Math.abs(d[2])>1e-8||length>leg.u+leg.l+1e-9||length<Math.abs(leg.u-leg.l)+1e-9)return {ok:false,reason:'leg reach',leg:leg.id};
   const knee=(leg.id[0]==='F'?-1:1)*Math.acos(cl((length**2-leg.u**2-leg.l**2)/(2*leg.u*leg.l),-1,1)),hip=Math.atan2(d[0],-d[1])-Math.atan2(leg.l*Math.sin(knee),leg.u+leg.l*Math.cos(knee)),ankle=-pitch-hip-knee,a=[hip,knee,ankle].map(v=>Math.abs(v/rad));if(a.some((v,i)=>v>[72,115,100][i]+1e-7))return {ok:false,reason:'joint limit',leg:leg.id};angles[leg.id]=a;rotations['hip.'+leg.id]=qz(hip);rotations['knee.'+leg.id]=qz(knee);rotations['ankle.'+leg.id]=qz(ankle);
  }return {ok:true,T,rotations,angles};
 }
 function bake(source){
  if(source.asset.extras.idleMotion?.mounted!==false||source.animations.some(a=>a.name.startsWith('StandShift')))throw Error('requires unmounted idle model');
  const legs=rig(source),b=api.bytes(source),doc=JSON.parse(JSON.stringify(source)),nodes=Object.fromEntries(doc.nodes.map((n,i)=>[n.name,i])),chunks=[b];let offset=b.length;
  function append(rows,type,bounds=false){const n={VEC4:4,VEC3:3,SCALAR:1}[type],data=new Uint8Array(rows.length*n*4),dv=new DataView(data.buffer);rows.forEach((a,i)=>a.forEach((x,j)=>dv.setFloat32((i*n+j)*4,x,true)));const pad=(4-offset%4)%4;if(pad){chunks.push(new Uint8Array(pad));offset+=pad;}const view=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length})-1;chunks.push(data);offset+=data.length;return doc.accessors.push({bufferView:view,componentType:5126,count:rows.length,type,...(bounds?{min:[rows[0][0]],max:[rows.at(-1)[0]]}:{})})-1;}
  for(const dir of [1,-1]){const ts=Array.from({length:181},(_,i)=>[i/30]),samples=ts.map(([t])=>{const e=Math.sin(Math.PI*t/6)**2;const p=pose(legs,{x:dir*.06*e,drop:.055*e**2,pitchDeg:-dir*1.2*e**2});if(!p.ok)throw Error(p.reason+' '+t);return p;});const a={name:dir===1?'StandShiftForward':'StandShiftBack',samplers:[],channels:[],extras:{oneShot:true,loop:false,mounted:false,neutralEndpoints:true,presentationOnly:true,flatGround:true,physicalBalance:false}},input=append(ts,'SCALAR',true);
   function track(name,path,rows,type){const output=append(rows,type),sampler=a.samplers.push({input,output,interpolation:'LINEAR'})-1;a.channels.push({sampler,target:{node:nodes[name],path}});}
   track('trunk','translation',samples.map(s=>s.T),'VEC3');for(const name of Object.keys(samples[0].rotations)){const q=samples.map(s=>s.rotations[name]);q[0]=[0,0,0,1];q[q.length-1]=[0,0,0,1];track(name,'rotation',q,'VEC4');}doc.animations.push(a);
  }
  const out=new Uint8Array(offset);let cur=0;for(const c of chunks){out.set(c,cur);cur+=c.length;}doc.buffers[0]={...doc.buffers[0],byteLength:out.length,uri:'data:application/octet-stream;base64,'+encode(out)};doc.asset.extras={...doc.asset.extras,standingShift:{clips:['StandShiftForward','StandShiftBack'],nativeValidated:false}};return doc;
 }
 return {rig,pose,bake};
}
export {createHorseWeightShift};
