// Opt-in glTF review export; no edits to source rig or production assets.
import { HERO_NARRATIVE_CLIPS, sampleNarrativePose } from './hero-narrative-performance.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
function encode64(bytes){
 const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let out="";
 for(let i=0;i<bytes.length;i+=3){let n=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);
 out+=alphabet[n>>>18]+alphabet[(n>>>12)&63]+(i+1<bytes.length?alphabet[(n>>>6)&63]:"=")+(i+2<bytes.length?alphabet[n&63]:"=");}
 return out;
}
export function appendNarrativeAnimations(input,clips,sample,hz=60){
 if(!Number.isInteger(hz)||hz<24||hz>120)throw RangeError("sampling rate");
 const d=JSON.parse(JSON.stringify(input));
 if(!d.nodes?.length||!d.skins?.length||!d.accessors||!d.bufferViews||!d.buffers)throw Error("complete skinned glTF required");
 d.animations??=[];
 const values=[],bi=d.buffers.length;
 function acc(data,type,count,bounds){
  const offset=values.length*4;for(const x of data){if(!Number.isFinite(x))throw Error("nonfinite");values.push(x);}
  const view=d.bufferViews.push({buffer:bi,byteOffset:offset,byteLength:data.length*4})-1;
  return d.accessors.push({bufferView:view,componentType:5126,count,type,...bounds})-1;
 }
 for(const [name,c] of Object.entries(clips)){
  const animationName="Narrative_"+name;
  if(d.animations.some(a=>a.name===animationName))throw Error("duplicate "+animationName);
  const n=Math.ceil(c.duration*hz),times=Array.from({length:n+1},(_,i)=>Math.fround(c.duration*i/n));
  const time=acc(times,"SCALAR",times.length,{min:[times[0]],max:[times.at(-1)]});
  const frames=times.map((_,i)=>sample(name,c.duration*i/n));
  const animation={name:animationName,samplers:[],channels:[],extras:{loop:false,rootMotion:false,reviewOnly:true,restRelativeSource:true,sampleRate:hz}};
  for(const bone of Object.keys(c.tracks)){
   const matches=d.nodes.map((v,i)=>v.name===bone?i:-1).filter(i=>i>=0);
   if(matches.length!==1)throw Error("ambiguous or missing "+bone);
   const node=matches[0],rest=d.nodes[node];
   if(!d.skins.some(s=>s.joints.includes(node))||rest.matrix||rest.rotation?.some((v,i)=>Math.abs(v-[0,0,0,1][i])>1e-8))throw Error("incompatible rest joint "+bone);
   const qs=[];let prev=[0,0,0,1];
   for(const frame of frames){let q=frame[bone];if(q.reduce((s,x,i)=>s+x*prev[i],0)<0)q=q.map(x=>-x);qs.push(...q);prev=q;}
   const output=acc(qs,"VEC4",times.length),sampler=animation.samplers.push({input:time,output,interpolation:"LINEAR"})-1;
   animation.channels.push({sampler,target:{node,path:"rotation"}});
  }
  d.animations.push(animation);
 }
 const bytes=new Uint8Array(values.length*4),view=new DataView(bytes.buffer);
 values.forEach((x,i)=>view.setFloat32(i*4,x,true));
 d.buffers.push({byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encode64(bytes)});
 return {doc:d,bytes};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input,output]=process.argv.slice(2);if(!input||!output||input===output)throw Error('usage: node hero-narrative-export.mjs INPUT.gltf NEW-OUTPUT.gltf');
 const {doc,bytes}=appendNarrativeAnimations(JSON.parse(readFileSync(input,'utf8')),HERO_NARRATIVE_CLIPS,sampleNarrativePose);
 writeFileSync(output,JSON.stringify(doc),{flag:'wx'});console.log(JSON.stringify({newClips:3,addedBytes:bytes.length,output}));
}
