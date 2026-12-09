// Experimental glTF EXT_mesh_gpu_instancing candidate; no native importer acceptance.
export function capInstancingStudy(control,pbr){
 const clone=x=>JSON.parse(JSON.stringify(x)),c=clone(control),p=clone(pbr),groups=new Map(),bytes=[];let checks=0,maxError=0;
 const ok=(v,m)=>{checks++;if(!v)throw Error(m)};
 ok(JSON.stringify(c.nodes)===JSON.stringify(p.nodes)&&JSON.stringify(c.accessors)===JSON.stringify(p.accessors),"paired source");
 const sourceCount=c.nodes.length,meshCount=c.meshes.length,initial=c.nodes.reduce((s,n)=>s+c.meshes[n.mesh].primitives.length,0);
 function trs(m){
  const s=[Math.hypot(...m.slice(0,3)),Math.hypot(...m.slice(4,7)),Math.hypot(...m.slice(8,11))];ok(s.every(v=>v>0&&Number.isFinite(v)),"scale");
  const [a,d,g]=m.slice(0,3).map(v=>v/s[0]),[b,e,h]=m.slice(4,7).map(v=>v/s[1]),[z,f,i]=m.slice(8,11).map(v=>v/s[2]);let x,y,k,w;
  const trace=a+e+i;
  if(trace>0){const q=2*Math.sqrt(trace+1);w=q/4;x=(h-f)/q;y=(z-g)/q;k=(d-b)/q}
  else if(a>e&&a>i){const q=2*Math.sqrt(1+a-e-i);w=(h-f)/q;x=q/4;y=(b+d)/q;k=(z+g)/q}
  else if(e>i){const q=2*Math.sqrt(1+e-a-i);w=(z-g)/q;x=(b+d)/q;y=q/4;k=(f+h)/q}
  else{const q=2*Math.sqrt(1+i-a-e);w=(d-b)/q;x=(z+g)/q;y=(f+h)/q;k=q/4}
  const norm=Math.hypot(x,y,k,w),r=[x/norm,y/norm,k/norm,w/norm].map(Math.fround),t=m.slice(12,15).map(Math.fround),scale=s.map(Math.fround);[x,y,k,w]=r;
  const out=[(1-2*(y*y+k*k))*scale[0],2*(x*y+k*w)*scale[0],2*(x*k-y*w)*scale[0],0,2*(x*y-k*w)*scale[1],(1-2*(x*x+k*k))*scale[1],2*(y*k+x*w)*scale[1],0,2*(x*k+y*w)*scale[2],2*(y*k-x*w)*scale[2],(1-2*(x*x+y*y))*scale[2],0,...t,1];
  for(let j=0;j<16;j++){const err=Math.abs(out[j]-m[j]);maxError=Math.max(maxError,err);ok(err<1e-5,"TRS matrix reconstruction")}
  return {TRANSLATION:t,ROTATION:r,SCALE:scale};
 }
 function acc(values,n){const start=bytes.length,b=new Uint8Array(values.length*4),d=new DataView(b.buffer);values.forEach((v,i)=>d.setFloat32(i*4,v,true));for(const x of b)bytes.push(x);const view=c.bufferViews.push({buffer:c.buffers.length,byteOffset:start,byteLength:b.length,target:34962})-1;return c.accessors.push({bufferView:view,componentType:5126,count:values.length/n,type:"VEC"+n})-1}
 for(let i=0;i<sourceCount;i++){const n=c.nodes[i],mesh=p.meshes[n.mesh];if(JSON.parse(mesh.name)[2])continue;const j=mesh.primitives.findIndex(q=>q.material===3);if(j<0)continue;if(!groups.has(n.mesh))groups.set(n.mesh,{j,nodes:[]});groups.get(n.mesh).nodes.push(n)}
 let multiGroups=0,capInstances=0,capTriangles=0;
 for(const [mesh,{j,nodes}] of groups){const cc=c.meshes[mesh].primitives.splice(j,1)[0],pp=p.meshes[mesh].primitives.splice(j,1)[0];ok(c.meshes[mesh].primitives.length>0&&cc.indices===pp.indices,"paired cap");
 const idx=c.meshes.length,name="instanced-cap-"+mesh;c.meshes.push({name,primitives:[cc]});p.meshes.push({name,primitives:[pp]});capInstances+=nodes.length;capTriangles+=nodes.length*c.accessors[cc.indices].count/3;
 let n={name,mesh:idx,extras:{sourceNodes:nodes.map(n=>n.name)}};
 if(nodes.length===1)n.matrix=nodes[0].matrix;else{multiGroups++;const ts=nodes.map(n=>trs(n.matrix)),attributes={};for(const [k,v] of [["TRANSLATION",3],["ROTATION",4],["SCALE",3]])attributes[k]=acc(ts.flatMap(t=>t[k]),v);n.extensions={EXT_mesh_gpu_instancing:{attributes}}}
 const ni=c.nodes.length;for(const d of [c,p]){d.nodes.push(clone(n));d.scenes[d.scene].nodes.push(ni)}
 }
 c.buffers=c.buffers.map(b=>({...b,uri:"../m35-market-wood-kit/"+b.uri}));if(bytes.length)c.buffers.push({uri:"cap-instances.bin",byteLength:bytes.length});p.buffers=c.buffers;p.bufferViews=c.bufferViews;p.accessors=c.accessors;
 if(multiGroups)for(const d of [c,p]){d.extensionsUsed=[...new Set([...(d.extensionsUsed??[]),"EXT_mesh_gpu_instancing"])];d.extensionsRequired=[...new Set([...(d.extensionsRequired??[]),"EXT_mesh_gpu_instancing"])]}
 for(const d of [c,p])d.asset.generator="Trail Frontier M3.5 V11c.5 experimental cap instancing";
 const submitted=c.nodes.reduce((s,n)=>s+c.meshes[n.mesh].primitives.length,0);
 const triangles=c.nodes.reduce((s,n)=>s+c.meshes[n.mesh].primitives.reduce((a,q)=>a+c.accessors[q.indices].count/3,0)*(n.extensions?.EXT_mesh_gpu_instancing?c.accessors[n.extensions.EXT_mesh_gpu_instancing.attributes.TRANSLATION].count:1),0);
 ok(triangles===9596,"triangle count");ok(JSON.stringify(c.nodes.slice(0,sourceCount))===JSON.stringify(control.nodes),"original nodes changed");
 return {control:c,pbr:p,binary:Uint8Array.from(bytes),metrics:{checks,sourceNodes:sourceCount,sourceMeshes:meshCount,capInstances,capGroups:groups.size,multiGroups,capTriangles,submittedBefore:initial,submittedAfter:submitted,triangles,addedBytes:bytes.length,maxMatrixElementError:maxError}};
}
