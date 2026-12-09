// Original head-bound antler geometry; branch/body seating intentionally overlapping.
export function addAgeAntlers(mesh){
 if(mesh.kind!=="deer"||mesh.stage!=="adultMale")return mesh;
 const a={...mesh,positions:[...mesh.positions],normals:[...mesh.normals],colors:[...mesh.colors],indices:[...mesh.indices],joints:[...mesh.joints],weights:[...mesh.weights]},head=a.bones.findIndex(b=>b.name==="head"),center=a.bones[head].pos,parts=[{name:"body",start:0,count:a.indices.length/3}];
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 // Seated branches are distinct closed components. Local head-relative rack shape.
 const N=mesh.tier==="near"?7:5,scale=mesh.ageProfile.scale;
 for(const sign of [-1,1]){
 const map=p=>[center[0]+sign*p[0]*scale,center[1]+p[1]*scale,center[2]+p[2]*scale];
 const paths=[{p:[[.065,.085,-.025],[.104,.19,-.085],[.16,.29,-.13],[.21,.36,-.07],[.225,.395,.012]],r:[.019,.017,.014,.010,.0028]},{p:[[.105,.18,-.082],[.125,.245,.012],[.133,.31,.048]],r:[.013,.009,.0025]},{p:[[.162,.285,-.125],[.18,.37,-.15],[.177,.44,-.143]],r:[.012,.008,.0025]}];
 for(const [j,path] of paths.entries()){
 const start=a.indices.length/3,rings=[],pts=path.p.map(map);
 const vertex=(p,n,t)=>{const id=a.positions.length/3;a.positions.push(...p);a.normals.push(...n);const c=[.48,.33,.18].map((v,i)=>v+( [.31,.28,.22][i])*t);a.colors.push(...c);a.joints.push(head,0,0,0);a.weights.push(1,0,0,0);return id;};
 for(let i=0;i<pts.length;i++){const tangent=unit(sub(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)])),u=unit(cross(tangent,[0,0,1])),v=cross(tangent,u),ring=[];for(let k=0;k<N;k++){const t=k*2*Math.PI/N,n=u.map((q,j)=>q*Math.cos(t)+v[j]*Math.sin(t));ring.push(vertex(pts[i].map((q,j)=>q+n[j]*path.r[i]*scale),n,i/(pts.length-1)));}rings.push(ring);}
 for(let i=0;i<rings.length-1;i++)for(let k=0;k<N;k++){let l=(k+1)%N;a.indices.push(rings[i][k],rings[i][l],rings[i+1][l],rings[i][k],rings[i+1][l],rings[i+1][k]);}
 const lo=vertex(pts[0],unit(sub(pts[0],pts[1])),0),hi=vertex(pts.at(-1),unit(sub(pts.at(-1),pts.at(-2))),1);for(let k=0;k<N;k++){let l=(k+1)%N;a.indices.push(lo,rings[0][l],rings[0][k],hi,rings.at(-1)[k],rings.at(-1)[l]);}
 // Orient closed component by signed volume, preserve smooth radial normals.
 let vol=0;for(let i=start*3;i<a.indices.length;i+=3){const [p,q,t]=a.indices.slice(i,i+3).map(j=>a.positions.slice(j*3,j*3+3));vol+=dot(p,cross(q,t));}if(vol<0)for(let i=start*3;i<a.indices.length;i+=3)[a.indices[i+1],a.indices[i+2]]=[a.indices[i+2],a.indices[i+1]];
 parts.push({name:"antler_"+sign+"_"+j,start,count:a.indices.length/3-start});
 }}
 return {...a,parts,components:parts.length,antlers:"two three-branch racks, intentionally seated separate closed components"};
}
