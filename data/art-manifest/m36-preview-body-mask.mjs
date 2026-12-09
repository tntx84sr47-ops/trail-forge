// Derived preview only: hide source triangles covered by equipped gloves and boots. Rebuild from original on unequip.
export function maskCoveredBody(doc,overlays){
 const d=JSON.parse(JSON.stringify(doc)),abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",raw=d.buffers[0].uri.split(",")[1],bytes=[];
 for(let i=0;i<raw.length;i+=4){const [a,b,c,e]=raw.slice(i,i+4).split("").map(v=>abc.indexOf(v)),v=(a<<18)|(b<<12)|(Math.max(c,0)<<6)|Math.max(e,0);bytes.push(v>>16&255);if(c>=0)bytes.push(v>>8&255);if(e>=0)bytes.push(v&255);}
 const dv=new DataView(Uint8Array.from(bytes).buffer);
 function indices(id){const a=d.accessors[id],b=d.bufferViews[a.bufferView],o=(b.byteOffset||0)+(a.byteOffset||0);if(a.componentType!==5123||a.type!=="SCALAR"||b.byteStride)throw Error("index format");return Array.from({length:a.count},(_,i)=>dv.getUint16(o+i*2,true));}
 if(d.asset.extras?.m36PreviewBodyMask?.length)throw Error('already masked');
 const byPrimitive=new Map();
 for(const o of overlays){if(!["gloves","boots"].includes(o.audit.slot))continue;for(const m of o.sourceMap){const p=m.sourcePrimitive,set=byPrimitive.get(p)||new Set();if(!Array.isArray(m.faceIds))throw Error('exact source face map required');for(const i of m.faceIds){if(set.has(i))throw Error('duplicate source face');set.add(i);}byPrimitive.set(p,set);}}
 const changes=[];
 for(const [id,set] of byPrimitive){const p=d.meshes[0].primitives[id],oldIndex=p.indices,original=indices(oldIndex),next=[];let removed=0;
  for(let k=0;k<original.length;k+=3){const face=original.slice(k,k+3);if(set.has(k/3))removed++;else next.push(...face);}
  if(removed!==set.size||!removed||!next.length)throw Error("mask coverage");
  while(bytes.length%4)bytes.push(0);const offset=bytes.length;for(const n of next)bytes.push(n&255,n>>8);
  const bufferView=d.bufferViews.push({buffer:0,byteOffset:offset,byteLength:next.length*2,target:34963})-1;
  p.indices=d.accessors.push({bufferView,componentType:5123,count:next.length,type:"SCALAR"})-1;changes.push({primitive:id,originalIndexAccessor:oldIndex,maskedIndexAccessor:p.indices,removed,remaining:next.length/3});
 }
 while(bytes.length%4)bytes.push(0);let enc="";for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0,v=(a<<16)|(b<<8)|c;enc+=abc[v>>18&63]+abc[v>>12&63]+(i+1<bytes.length?abc[v>>6&63]:"=")+(i+2<bytes.length?abc[v&63]:"=");}d.buffers[0]={byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+enc};d.asset.extras={...d.asset.extras,m36PreviewBodyMask:changes};
 return {doc:d,changes};
}

// Restore original source index accessors; remove visual slot nodes separately or rebuild from original.
export function restoreCoveredBody(doc){const d=JSON.parse(JSON.stringify(doc)),changes=d.asset.extras?.m36PreviewBodyMask;if(!Array.isArray(changes))throw Error('no mask');for(const c of changes){const p=d.meshes[0].primitives[c.primitive];if(p.indices!==c.maskedIndexAccessor)throw Error('mask mismatch');p.indices=c.originalIndexAccessor;}delete d.asset.extras.m36PreviewBodyMask;return d;}
