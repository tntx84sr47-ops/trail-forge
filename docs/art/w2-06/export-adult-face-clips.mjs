// Offline append-only portable glTF facial animation export. No runtime hook.
export function exportAdultFaceClips(original,tracks){
 const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 function decode(s,n){const out=new Uint8Array(n);let pos=0,acc=0,bits=0;for(const c of s){if(c==="=")break;const v=alphabet.indexOf(c);if(v<0)throw Error("base64");acc=(acc<<6)|v;bits+=6;if(bits>=8){bits-=8;out[pos++]=(acc>>>bits)&255;}}if(pos!==n)throw Error("buffer length");return out;}
 function encode(a){let chunks=[],s="";for(let i=0;i<a.length;i+=3){const x=(a[i]<<16)|((a[i+1]||0)<<8)|(a[i+2]||0);s+=alphabet[(x>>>18)&63]+alphabet[(x>>>12)&63]+(i+1<a.length?alphabet[(x>>>6)&63]:"=")+(i+2<a.length?alphabet[x&63]:"=");if(s.length>=16384){chunks.push(s);s="";}}return chunks.join("")+s;}
 const g=JSON.parse(JSON.stringify(original));
 if(g.buffers.length!==1||!g.buffers[0].uri.startsWith("data:application/octet-stream;base64,"))throw Error("embedded buffer required");
 const bytes=decode(g.buffers[0].uri.split(",")[1],g.buffers[0].byteLength);
 const targetNames=["eye-left-closure","eye-right-closure","mouth-open"];
 if(JSON.stringify(tracks.names)!==JSON.stringify(targetNames))throw Error("track names");
 const node=tracks.tracks[0]?.node,m=g.meshes[g.nodes[node]?.mesh];
 if(JSON.stringify(m?.extras?.targetNames)!==JSON.stringify(targetNames)||m.primitives.length!==1||m.primitives[0].targets.length!==3)throw Error("asset target order");
 const seen=new Set(g.animations?.map(a=>a.name)||[]);
 const chunks=[bytes];let len=bytes.length;g.animations??=[];
 function append(values,times=false){if(values.some(x=>!Number.isFinite(x)))throw Error("nonfinite");const padding=(4-len%4)%4;if(padding){chunks.push(new Uint8Array(padding));len+=padding;}const b=new Uint8Array(values.length*4),v=new DataView(b.buffer);values.forEach((x,i)=>v.setFloat32(i*4,x,true));const vi=g.bufferViews.length;g.bufferViews.push({buffer:0,byteOffset:len,byteLength:b.length});chunks.push(b);len+=b.length;const ai=g.accessors.length;g.accessors.push({bufferView:vi,componentType:5126,count:values.length,type:"SCALAR",...(times?{min:[values[0]],max:[values.at(-1)]}:{})});return ai;}
 for(const tr of tracks.tracks){if(tr.node!==node||tr.times[0]!==0||tr.times.at(-1)!==tr.duration||tr.times.some((x,i)=>i>0&&Math.fround(x)<=Math.fround(tr.times[i-1]))||tr.weights.length!==3*tr.times.length||tr.weights.some(x=>!Number.isFinite(x)||x<0||x>1)||tr.weights.slice(0,3).some(Boolean)||tr.weights.slice(-3).some(Boolean))throw Error("invalid track");const name="L2_Face_"+tr.id;if(seen.has(name))throw Error("duplicate clip");seen.add(name);const input=append(tr.times,true),output=append(tr.weights);g.animations.push({name,samplers:[{input,output,interpolation:"LINEAR"}],channels:[{sampler:0,target:{node,path:"weights"}}]});}
 const all=new Uint8Array(len);let off=0;for(const c of chunks){all.set(c,off);off+=c.length;}g.buffers[0]={...g.buffers[0],byteLength:len,uri:"data:application/octet-stream;base64,"+encode(all)};
 const check=decode(g.buffers[0].uri.split(",")[1],len);if(check.some((x,i)=>x!==all[i])||bytes.some((x,i)=>x!==check[i]))throw Error("round trip");
 for(let i=0;i<tracks.tracks.length;i++){const tr=tracks.tracks[i],a=g.animations[g.animations.length-tracks.tracks.length+i],s=a.samplers[0];for(const [idx,vs] of [[s.input,tr.times],[s.output,tr.weights]]){const ac=g.accessors[idx],bv=g.bufferViews[ac.bufferView],dv=new DataView(check.buffer,bv.byteOffset,bv.byteLength);if(ac.count!==vs.length||bv.byteOffset%4||vs.some((v,j)=>dv.getFloat32(j*4,true)!==Math.fround(v)))throw Error("accessor round trip");}}
 return g;
}
