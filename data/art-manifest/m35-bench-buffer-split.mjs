// Partition shared geometry by buffer-view boundaries for small portable files.
// No accessor data or triangle changes. Both glTF documents share exact buffers.
export function splitBenchKit(g,maxBytes=120000){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1024)throw Error("invalid buffer limit");
 const control=JSON.parse(JSON.stringify(g.control)),pbr=JSON.parse(JSON.stringify(g.pbr)),files={};
 const views=control.bufferViews.map((v,i)=>({i,start:v.byteOffset??0,end:(v.byteOffset??0)+v.byteLength})).sort((a,b)=>a.start-b.start);
 let chunks=[],start=0,end=0,group=[];
 function flush(){if(!group.length)return;const index=chunks.length,name="geometry-"+index+".bin",data=g.binary.slice(start,end);files[name]=data;chunks.push({uri:name,byteLength:data.length});for(const q of group){for(const doc of [control,pbr]){doc.bufferViews[q.i].buffer=index;doc.bufferViews[q.i].byteOffset=q.start-start;}}group=[];}
 for(const v of views){if(v.end-v.start>maxBytes||v.end>g.binary.length||v.start%4)throw Error("invalid or oversize view");if(group.length&&v.end-start>maxBytes)flush();if(!group.length)start=v.start;end=v.end;group.push(v);}
 flush();control.buffers=chunks;pbr.buffers=chunks;return {control,pbr,files};
}
