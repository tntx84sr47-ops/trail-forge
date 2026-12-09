// Metric material coordinates for the actual boat triangles. Preserve all source positions/normals/colors.
export function marine19MapMesh(mesh,tile=.6){
 if(!Number.isFinite(tile)||tile<=0)throw Error('invalid tile');
 const P=mesh.positions,N=mesh.normals,U=[],T=[],axisCounts={};let tagEnd=0,tagIndex=0,tags=Object.entries(mesh.tags??{oar:P.length/9});
 tagEnd=tags[0][1];
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(x=>x/Math.hypot(...a));
 for(let i=0;i<P.length;i+=9){
  const tri=i/9;while(tri>=tagEnd&&tagIndex<tags.length-1){tagIndex++;tagEnd+=tags[tagIndex][1];}const tag=tags[tagIndex][0],n=unit(N.slice(i,i+3));
  let axis=['deck','seats'].includes(tag)?[1,0,0]:['oar','rowlocks','ribs'].includes(tag)?[0,1,0]:[0,0,1];
  if(tag==='rails'){
   // Twelve triangles per authored box; choose its longest geometric axis.
   const start=(tri-(tri-(tagEnd-tags[tagIndex][1]))%12)*9,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(let j=start;j<start+108;j++) {lo[j%3]=Math.min(lo[j%3],P[j]);hi[j%3]=Math.max(hi[j%3],P[j]);}
   const dims=hi.map((v,j)=>v-lo[j]),k=dims.indexOf(Math.max(...dims));axis=[0,0,0];axis[k]=1;
  }
  let v=axis.map((x,j)=>x-dot(axis,n)*n[j]);
  if(Math.hypot(...v)<.12){const alt=Math.abs(n[1])<.8?[0,1,0]:[1,0,0];v=alt.map((x,j)=>x-dot(alt,n)*n[j]);}
  v=unit(v);const u=unit(cross(v,n));axisCounts[tag]=(axisCounts[tag]??0)+1;
  for(let j=0;j<3;j++){const p=P.slice(i+j*3,i+j*3+3),k=i/3+j;if(tag==='hull'&&mesh.marine23HullUV){U.push(...mesh.marine23HullUV.slice(k*2,k*2+2).map(x=>x*.6/tile));T.push(...mesh.marine23HullTangents.slice(k*4,k*4+4));}else{U.push(dot(p,u)/tile,dot(p,v)/tile);T.push(...u,1);}}
 }
 return {...mesh,uv:U,tangents:T,axisCounts};
}
export function marine19Index(mesh){
 const m=marine19MapMesh(mesh),p=[],n=[],c=[],u=[],t=[],indices=[],seen=new Map();
 for(let i=0;i<m.positions.length/3;i++){const P=m.positions.slice(i*3,i*3+3).map(Math.fround),N=m.normals.slice(i*3,i*3+3).map(Math.fround),C=m.colors.slice(i*3,i*3+3).map(Math.fround),U=m.uv.slice(i*2,i*2+2).map(Math.fround),T=m.tangents.slice(i*4,i*4+4).map(Math.fround),key=[...P,...N,...C,...U,...T].join(',');let j=seen.get(key);if(j===undefined){j=p.length/3;seen.set(key,j);p.push(...P);n.push(...N);c.push(...C);u.push(...U);t.push(...T);}indices.push(j);}
 if(p.length/3>65535)throw Error('index budget');return {positions:Float32Array.from(p),normals:Float32Array.from(n),colors:Float32Array.from(c),uv:Float32Array.from(u),tangents:Float32Array.from(t),indices:Uint16Array.from(indices),bytes:(p.length+n.length+c.length+u.length+t.length)*4+indices.length*2};
}
export function marine19Decode(encoded){
 const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',n=encoded.length;if(n%4)throw Error('invalid base64');const out=new Uint8Array(n/4*3-(encoded.endsWith('==')?2:encoded.endsWith('=')?1:0));let o=0;for(let i=0;i<n;i+=4){const v=(a.indexOf(encoded[i])<<18)|(a.indexOf(encoded[i+1])<<12)|((a.indexOf(encoded[i+2])&63)<<6)|(a.indexOf(encoded[i+3])&63);if(o<out.length)out[o++]=v>>16&255;if(o<out.length)out[o++]=v>>8&255;if(o<out.length)out[o++]=v&255;}return out;
}
