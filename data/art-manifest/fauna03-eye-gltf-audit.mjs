import {exportFaunaEyes} from "./fauna03-eye-gltf.mjs";
import {faunaEyeAnchors,buildFaunaEye} from "./fauna03-eye-geometry.mjs";
import {faunaEyeState} from "./fauna03-eye-motion.mjs";
import {eyeVisibility} from "./fauna03-eye-visibility.mjs";
import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerCoatMesh} from "./fauna02-deer-coat-mesh.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
export function auditEyeGltf(d){
 const dec=s=>{const a="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",out=new Uint8Array(Math.floor(s.length*3/4)-(s.endsWith("==")?2:s.endsWith("=")?1:0));for(let i=0,j=0;i<s.length;i+=4){const A=a.indexOf(s[i]),B=a.indexOf(s[i+1]),C=a.indexOf(s[i+2]),D=a.indexOf(s[i+3]);out[j++]=A<<2|B>>4;if(C>=0)out[j++]=(B&15)<<4|C>>2;if(D>=0)out[j++]=(C&3)<<6|D;}return out;};
 let checks=0,frames=0,rows=[];const ok=(x,m)=>{checks++;if(!x)throw Error(m);};
 for(const build of [t=>d.deerCoatMesh(d.buildDeer(t)),d.buildBoar,d.buildRaccoon]){const m=build("near"),g=d.exportFaunaEyes(m),a=d.faunaEyeAnchors(m),bin=dec(g.buffers[0].uri.split(",")[1]),dv=new DataView(bin.buffer);ok(bin.length===g.buffers[0].byteLength,"bytes");
 const read=i=>{const ac=g.accessors[i],bv=g.bufferViews[ac.bufferView],dim={SCALAR:1,VEC3:3}[ac.type],sz=ac.componentType===5126?4:2;ok(bv.byteOffset%4===0&&bv.byteLength===ac.count*dim*sz&&bv.byteOffset+bv.byteLength<=bin.length,"accessor");return Array.from({length:ac.count*dim},(_,j)=>ac.componentType===5126?dv.getFloat32(bv.byteOffset+j*sz,true):dv.getUint16(bv.byteOffset+j*sz,true));};
 const samp=g.animations[0].samplers[0],times=read(samp.input),w=read(samp.output);ok(w.length===times.length*4,"weight count");for(let i=0;i<times.length;i++){const row=w.slice(i*4,i*4+4),s=d.faunaEyeState(m.kind,times[i],{seed:17});ok(row.every(x=>x>=0&&x<=1)&&row.reduce((s,x)=>s+x,0)<=1+1e-6,"weights");ok(Math.abs(row.reduce((s,x,k)=>s+x*(k+1)/4,0)-s.blink)<1e-5,"decoded envelope");if(i)ok(times[i]>times[i-1],"time");}
 let maxVertexDelta=0,maxClosed=0,minOpen=Infinity;for(let j=0;j<2;j++){const globe=g.meshes[j*2].primitives[0],lids=g.meshes[j*2+1].primitives[0],gp=read(globe.attributes.POSITION),lp=read(lids.attributes.POSITION),gi=read(globe.indices),li=read(lids.indices),targets=lids.targets.map(t=>read(t.POSITION));const open=d.buildFaunaEye(a[j]),lidSource=[...new Set(open.indices.slice(open.parts[1].start*3))].sort((a,b)=>a-b);
 for(let q=0;q<=16;q++){const blink=q/16,ww=[1,2,3,4].map(i=>Math.max(0,1-Math.abs(blink*4-i))),p=lp.map((v,i)=>v+targets.reduce((s,t,k)=>s+t[i]*ww[k],0)),ref=d.buildFaunaEye(a[j],{blink});for(let k=0;k<lidSource.length;k++){const id=lidSource[k];maxVertexDelta=Math.max(maxVertexDelta,Math.hypot(...p.slice(k*3,k*3+3).map((v,h)=>v-ref.positions[id*3+h])));}
 const e={anchor:a[j],positions:[...gp,...p],indices:[...gi,...li.map(x=>x+gp.length/3)],parts:[{name:"globe",start:0,count:gi.length/3},{name:"lids",start:gi.length/3,count:li.length/3}]};for(const viewYaw of [-.35,0,.35]){const v=d.eyeVisibility(m,e,{viewYaw,size:48});frames++;if(!q)minOpen=Math.min(minOpen,v.globe);if(q===16){maxClosed=Math.max(maxClosed,v.globe);ok(v.globe===0,"decoded closure");}}
 } }ok(maxVertexDelta<.001,"morph error");rows.push({kind:m.kind,maxVertexDelta,maxClosed,minOpen,bytes:bin.length,keys:times.length});}
 return {checks,frames,rows};
}
console.log(JSON.stringify(auditEyeGltf({exportFaunaEyes,faunaEyeAnchors,buildFaunaEye,faunaEyeState,eyeVisibility,buildDeer,deerCoatMesh,buildBoar,buildRaccoon}),null,2));
