// Actual triangle crossing audit: strict interior segment/triangle intersections; ignores tangency and coplanarity. No render.
export function auditEyes(face,eyes){
 const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 function read(g){const b=new Uint8Array(g.buffers[0].byteLength);let n=0,a=0,k=0;for(const c of g.buffers[0].uri.split(",")[1]){if(c==="=")break;a=(a<<6)|abc.indexOf(c);k+=6;if(k>=8){k-=8;b[n++]=(a>>>k)&255;}}if(n!==b.length)throw Error("buffer");return i=>{const x=g.accessors[i],v=g.bufferViews[x.bufferView],o=(v.byteOffset||0)+(x.byteOffset||0),l=x.count*(x.type==="VEC3"?3:x.type==="VEC2"?2:1);return Array.from(x.componentType===5126?new Float32Array(b.buffer,o,l):new Uint16Array(b.buffer,o,l));};}
 const F=read(face),E=read(eyes),pr=face.meshes[0].primitives[0],p=F(pr.attributes.POSITION),ix=F(pr.indices),d=pr.targets.map(t=>F(t.POSITION));
 const v=(p,i)=>p.slice(i*3,i*3+3),sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 function box(t){return [0,1,2].map(i=>[Math.min(...t.map(v=>v[i])),Math.max(...t.map(v=>v[i]))]);}
 const intersects=(a,b)=>a.every((x,i)=>x[0]<=b[i][1]+1e-10&&x[1]>=b[i][0]-1e-10);
 function segment(a,b,t){const dir=sub(b,a),u=sub(t[1],t[0]),v=sub(t[2],t[0]),h=cross(dir,v),det=dot(u,h);if(Math.abs(det)<1e-14)return false;const s=sub(a,t[0]),x=dot(s,h)/det,q=cross(s,u),y=dot(dir,q)/det,z=dot(v,q)/det;return x>1e-7&&y>1e-7&&x+y<1-1e-7&&z>1e-7&&z<1-1e-7;}
 function crossing(a,b){return [0,1,2].some(i=>segment(a[i],a[(i+1)%3],b)||segment(b[i],b[(i+1)%3],a));}
 const rot=(v,yaw,pitch)=>{const x=v[0],y=v[1]*Math.cos(pitch)-v[2]*Math.sin(pitch),z=v[1]*Math.sin(pitch)+v[2]*Math.cos(pitch);return [x*Math.cos(yaw)+z*Math.sin(yaw),y,-x*Math.sin(yaw)+z*Math.cos(yaw)];};
 const rows=[];
 for(const closure of [0,.25,.5,.75,1]){
  const fp=p.map((x,i)=>x+closure*(d[0][i]+d[1][i]));const ft=[];for(let k=0;k<ix.length;k+=3){const t=ix.slice(k,k+3).map(i=>v(fp,i));ft.push({t,b:box(t),id:k/3});}
  for(const n of eyes.nodes){const ep=eyes.meshes[n.mesh].primitives[0],pos=E(ep.attributes.POSITION),idx=E(ep.indices),center=n.translation;
   const nearby=ft.filter(f=>intersects(f.b,center.map(x=>[x-.025,x+.025])));
   for(const yawDeg of [-15,-10,-5,0,5,10,15])for(const pitchDeg of [-8,0,8]){
    const yaw=yawDeg*Math.PI/180,pitch=pitchDeg*Math.PI/180;
    const pts=Array.from({length:pos.length/3},(_,i)=>rot(v(pos,i),yaw,pitch).map((x,j)=>x+center[j]));
    let pairs=0;const faces=new Set();
    for(let k=0;k<idx.length;k+=3){const t=idx.slice(k,k+3).map(i=>pts[i]),b=box(t);for(const f of nearby)if(intersects(b,f.b)&&crossing(t,f.t)){pairs++;faces.add(f.id);}}
    rows.push({eye:n.name,closure,yawDeg,pitchDeg,pairs,faceTriangles:faces.size});
   }
  }
 }
 const baseline=rows.filter(r=>r.yawDeg===0&&r.pitchDeg===0);
 const compared=rows.filter(r=>r.yawDeg||r.pitchDeg).map(r=>({...r,baseline:baseline.find(b=>b.eye===r.eye&&b.closure===r.closure).pairs}));return {rows,baseline,summary:{poses:rows.length,baselineCrossings:baseline.map(r=>r.pairs),rotatedCases:compared.length,moreCrossings:compared.filter(r=>r.pairs>r.baseline).length,equalCrossings:compared.filter(r=>r.pairs===r.baseline).length,fewerCrossings:compared.filter(r=>r.pairs<r.baseline).length,maxIncrease:Math.max(...compared.map(r=>r.pairs-r.baseline)),minPairs:Math.min(...rows.map(r=>r.pairs)),maxPairs:Math.max(...rows.map(r=>r.pairs))}};
}
