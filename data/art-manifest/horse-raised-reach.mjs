// Optional elevated feeding/drinking reach animation; unmounted presentation only.
function createHorseReachBaker(api){
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',rad=Math.PI/180,cl=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=cl(x);return x*x*x*(x*(6*x-15)+10);},qz=a=>[0,0,Math.sin(a*rad/2),Math.cos(a*rad/2)],add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),rot=(a,[x,y,z])=>[Math.cos(a*rad)*x-Math.sin(a*rad)*y,Math.sin(a*rad)*x+Math.cos(a*rad)*y,z];
 const specs=[{name:'FeedRaised55',height:.55},{name:'DrinkRaised65',height:.65},{name:'DrinkRaised85',height:.85}];
 function encode(b){let s='';for(let i=0;i<b.length;i+=3){const v=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0);s+=alphabet[(v>>>18)&63]+alphabet[(v>>>12)&63]+(i+1<b.length?alphabet[(v>>>6)&63]:'=')+(i+2<b.length?alphabet[v&63]:'=');}return s;}
 function inspect(doc){
  const b=api.bytes(doc),neck=doc.nodes.find(n=>n.name==='neck'),head=doc.nodes.find(n=>n.name==='head'),prim=doc.meshes[0].primitives[1],skin=doc.skins[0],headSlot=skin.joints.indexOf(doc.nodes.indexOf(head));
  if(!neck||!head||neck.rotation||head.rotation||neck.scale||head.scale||doc.materials[prim.material].name!=='Muzzle and eyes')throw Error('unsupported reach rig');
  const ps=api.read(doc,b,prim.attributes.POSITION),j=api.read(doc,b,prim.attributes.JOINTS_0),w=api.read(doc,b,prim.attributes.WEIGHTS_0),origin=add(neck.translation,head.translation),points=ps.filter((p,i)=>p[0]>1.37&&j[i][0]===headSlot&&w[i][0]===1).map(p=>sub(p,origin));
  if(points.length<100)throw Error('missing muzzle geometry');
  function lowest(a,h){const o=add(neck.translation,rot(a,head.translation));let best=null;for(const p of points){const x=add(o,rot(a+h,p));if(!best||x[1]<best[1])best=x;}return best;}
  const theoreticalMin=neck.translation[1]-Math.hypot(...head.translation)-Math.max(...points.map(p=>Math.hypot(...p)));
  return {lowest,theoreticalMin};
 }
 function solve(doc,height){
  if(!Number.isFinite(height)||height<.50||height>.95)return {ok:false,reason:'outside elevated pilot surface range'};
  const {lowest,theoreticalMin}=inspect(doc),target=height+.01;let best=null;
  for(let h=-25;h<=25;h+=5)for(let a=-100;a<0;a++){
   const p=lowest(a,h),q=lowest(a+1,h);if((p[1]-target)*(q[1]-target)>0)continue;
   let lo=a,hi=a+1;for(let i=0;i<26;i++){const m=(lo+hi)/2;if((lowest(lo,h)[1]-target)*(lowest(m,h)[1]-target)<=0)hi=m;else lo=m;}
   const neck=(lo+hi)/2,point=lowest(neck,h);if(point[0]<.85||point[0]>1.65)continue;
   const cost=Math.abs(h+10)*.003+Math.abs(neck)*.0002;if(!best||cost<best.cost)best={ok:true,neckDeg:neck,headDeg:h,muzzle:point,surfaceY:height,theoreticalMin,cost};
  }return best||{ok:false,reason:'no bounded forward reach',theoreticalMin};
 }
 function bake(source){
  if(source.asset.extras.idleMotion?.mounted!==false||specs.some(s=>source.animations.some(a=>a.name===s.name)))throw Error('requires unmounted idle variant, not already baked');
  const b=api.bytes(source),doc=JSON.parse(JSON.stringify(source)),ids=Object.fromEntries(doc.nodes.map((n,i)=>[n.name,i])),chunks=[b];let offset=b.length;
  function append(rows,type,bounds=false){const n=type==='VEC4'?4:1,data=new Uint8Array(rows.length*n*4),dv=new DataView(data.buffer);rows.forEach((a,i)=>a.forEach((x,j)=>dv.setFloat32((i*n+j)*4,x,true)));const pad=(4-offset%4)%4;if(pad){chunks.push(new Uint8Array(pad));offset+=pad;}const view=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length})-1;chunks.push(data);offset+=data.length;return doc.accessors.push({bufferView:view,componentType:5126,count:rows.length,type,...(bounds?{min:[rows[0][0]],max:[rows.at(-1)[0]]}:{})})-1;}
  for(const spec of specs){const pose=solve(source,spec.height);if(!pose.ok)throw Error(pose.reason);const ts=Array.from({length:211},(_,i)=>[i/30]),input=append(ts,'SCALAR',true),a={name:spec.name,channels:[],samplers:[],extras:{oneShot:true,loop:false,mounted:false,neutralEndpoints:true,presentationOnly:true,surfaceY:spec.height,nominalMuzzle:pose.muzzle,dwell:[2,5],mouthContact:false}};
   function track(name,angle){const qs=ts.map(([t])=>{const e=t<2?smooth(t/2):t>5?smooth((7-t)/2):1-.004*Math.sin((t-2)*Math.PI*2)**2;return qz(angle*e);});qs[0]=[0,0,0,1];qs[qs.length-1]=[0,0,0,1];const output=append(qs,'VEC4'),sampler=a.samplers.push({input,output,interpolation:'LINEAR'})-1;a.channels.push({sampler,target:{node:ids[name],path:'rotation'}});}
   track('neck',pose.neckDeg);track('head',pose.headDeg);doc.animations.push(a);
  }
  const out=new Uint8Array(offset);let cur=0;for(const c of chunks){out.set(c,cur);cur+=c.length;}doc.buffers[0]={...doc.buffers[0],byteLength:out.length,uri:'data:application/octet-stream;base64,'+encode(out)};doc.asset.extras={...doc.asset.extras,raisedReach:{clips:specs.map(s=>s.name),range:[.50,.95],nativeValidated:false}};return doc;
 }
 return {inspect,solve,bake};
}
export {createHorseReachBaker};
