// Optional portable animation-track bake, keeps source geometry and original assets untouched.
function secondaryModule(){
 const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",rad=Math.PI/180,cl=(x,a,b)=>Math.max(a,Math.min(b,x)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=a=>a.map(x=>x/Math.hypot(...a)),qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],axis=(i,a)=>{const v=[0,0,0,Math.cos(a*rad/2)];v[i]=Math.sin(a*rad/2);return v;};
 function decode(s){const out=new Uint8Array(Math.floor(s.length*3/4));let a=0,b=0,n=0;for(const c of s){if(c==='=')break;const x=alphabet.indexOf(c);if(x<0)throw Error('invalid base64');a=(a<<6)|x;b+=6;if(b>=8){b-=8;out[n++]=(a>>>b)&255;}}return out.subarray(0,n);}
 function encode(b){let s='';for(let i=0;i<b.length;i+=3){const v=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0);s+=alphabet[(v>>>18)&63]+alphabet[(v>>>12)&63]+(i+1<b.length?alphabet[(v>>>6)&63]:'=')+(i+2<b.length?alphabet[v&63]:'=');}return s;}
 function bytes(doc){if(doc.buffers?.length!==1||!doc.buffers[0].uri.startsWith('data:application/octet-stream;base64,'))throw Error('expected embedded portable glTF');const b=decode(doc.buffers[0].uri.split(',')[1]);if(b.length!==doc.buffers[0].byteLength)throw Error('buffer size');return b;}
 function read(doc,b,index){const a=doc.accessors[index],v=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3,VEC4:4}[a.type],size=a.componentType===5126?4:a.componentType===5123?2:0;if(!n||!size||v.buffer!==0||a.sparse)throw Error('unsupported accessor');const dv=new DataView(b.buffer,b.byteOffset,b.byteLength),start=(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||n*size;return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,j)=>size===4?dv.getFloat32(start+i*stride+j*size,true):dv.getUint16(start+i*stride+j*size,true)));}
 // Analytic bounded periodic lag response, not a physical hair simulation.
 const spec={Walk:[4,3,5,2],Trot:[5,4,4,3],Canter:[6,5,3,4],Gallop:[7,6,2.5,5]};
 function delta(name,gait,p,unmounted){const [tail,tip,ear,head]=spec[gait],t=2*Math.PI*p,s=Math.sin,c=Math.cos;let yaw=0,pitch=0,roll=0;
  if(name==='tail'){yaw=tail*s(t-.55);pitch=tail*.35*s(2*t-.65);}
  else if(name==='tailTip'){yaw=tip*s(t-1.1);pitch=tip*.55*s(2*t-1.2);}
  else if(name==='ear.L'||name==='ear.R'){const side=name.endsWith('L')?1:-1,phase=side===1?.2:1.45;yaw=side*ear*(.45+.55*s(t+phase));pitch=ear*.6*s(2*t+phase);roll=side*ear*.35*c(t+phase);}
  else if(unmounted&&name==='neck'){pitch=head*.45*s(t-.3);yaw=head*.25*s(t-.4);}
  else if(unmounted&&name==='head'){pitch=-head*.55*s(t-.55);yaw=-head*.2*s(t-.65);}
  return unit(qm(qm(axis(1,yaw),axis(2,pitch)),axis(0,roll)));
 }
 function bake(source,{preset='mounted'}={}){
  if(!['mounted','unmounted'].includes(preset))throw Error('invalid secondary preset');const b=bytes(source),doc=JSON.parse(JSON.stringify(source)),chunks=[b],selected=new Set(['tail','tailTip','ear.L','ear.R',...(preset==='unmounted'?['neck','head']:[])]);let offset=b.length,tracks=0;
  for(const a of doc.animations){if(!spec[a.name])throw Error('unexpected gait');const originals=source.animations.find(x=>x.name===a.name);
   for(const c of a.channels){const name=doc.nodes[c.target.node].name;if(!selected.has(name))continue;if(c.target.path!=='rotation')throw Error('unexpected channel');const sam=a.samplers[c.sampler],orig=originals.samplers[c.sampler],ts=read(source,b,orig.input).map(v=>v[0]),qs=read(source,b,orig.output),duration=ts.at(-1);if(!(duration>0)||qs.length!==ts.length)throw Error('invalid clip');const result=qs.map((q,i)=>unit(qm(q,delta(name,a.name,ts[i]/duration,preset==='unmounted'))));for(let i=1;i<result.length;i++)if(dot(result[i-1],result[i])<0)result[i]=result[i].map(x=>-x);result[result.length-1]=[...result[0]];const data=new Uint8Array(result.length*16),dv=new DataView(data.buffer);result.forEach((q,i)=>q.forEach((x,j)=>dv.setFloat32(i*16+j*4,x,true)));const pad=(4-offset%4)%4;if(pad){chunks.push(new Uint8Array(pad));offset+=pad;}const bv=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length})-1;sam.output=doc.accessors.push({bufferView:bv,componentType:5126,count:result.length,type:'VEC4'})-1;chunks.push(data);offset+=data.length;tracks++;
   }
  }
  if(tracks!==selected.size*4)throw Error('incomplete secondary tracks');const out=new Uint8Array(offset);let p=0;for(const c of chunks){out.set(c,p);p+=c.length;}doc.buffers[0]={...doc.buffers[0],byteLength:out.length,uri:'data:application/octet-stream;base64,'+encode(out)};doc.asset.extras={...doc.asset.extras,secondaryMotion:{preset,tracks,method:'bounded periodic additive rotations',nativeValidated:false}};return doc;
 }
 return {bake,bytes,read};
}
export const createHorseSecondaryBaker=secondaryModule;
