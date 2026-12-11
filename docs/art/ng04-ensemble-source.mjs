export const specs=[
  {
    "id": "house",
    "file": "house_a_refined_open",
    "x": -4.5,
    "z": -5,
    "yaw": 0,
    "r": 2.3,
    "doorX": -1.05,
    "doorZ": 2.9,
    "sha": "64e35ea9f3347e0a59bc938821ada3e6dc84c093"
  },
  {
    "id": "workshop",
    "file": "workshop_pilot_open",
    "x": 4.5,
    "z": -5,
    "yaw": 0,
    "r": 1.9,
    "doorX": -1.55,
    "doorZ": 3.5,
    "sha": "55ef117e93f255703190720c597807fb67081850"
  },
  {
    "id": "warehouse",
    "file": "warehouse_pilot_open",
    "x": -4.5,
    "z": 5,
    "yaw": 3.141592653589793,
    "r": 2.6,
    "doorX": 0,
    "doorZ": 3.28,
    "sha": "6aaea65b47761bc0a370f36e1583ae1b0230b723"
  },
  {
    "id": "forge",
    "file": "forge_pilot_open",
    "x": 4.5,
    "z": 5,
    "yaw": 3.141592653589793,
    "r": 1.9,
    "doorX": -1.55,
    "doorZ": 3.5,
    "sha": "58517294f8450034196c52e185fb7a8da68a9ea7"
  }
];
export function unpack(a){const d=new DataView(a.buffer,a.byteOffset,a.byteLength);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==a.length)throw Error("GLB");const n=d.getUint32(12,true),j=JSON.parse(String.fromCharCode(...a.subarray(20,20+n))),off=28+n,len=d.getUint32(20+n,true);if(d.getUint32(24+n,true)!==0x004e4942||off+len!==a.length)throw Error("bin");return {j,bin:a.subarray(off,off+len)};}
export function world(s,x,z){const c=Math.cos(s.yaw),v=Math.sin(s.yaw);return [s.x+c*x+v*z,s.z-v*x+c*z];}
export function audit(inputs){
 const bounds=[],tris=[];let checks=0,vertices=0,triangles=0;
 for(const {spec:s,j,bin} of inputs){const dv=new DataView(bin.buffer,bin.byteOffset,bin.byteLength),lo=[Infinity,Infinity],hi=[-Infinity,-Infinity],low=[];for(const p of j.meshes[0].primitives){const a=j.accessors[p.attributes.POSITION],v=j.bufferViews[a.bufferView];if(a.componentType!==5126||a.type!=="VEC3"||a.count%3!==0)throw Error("accessor");const pos=Array.from({length:a.count},(_,i)=>Array.from({length:3},(_,k)=>dv.getFloat32((v.byteOffset||0)+(a.byteOffset||0)+i*12+k*4,true)));vertices+=a.count;triangles+=a.count/3;for(const [x,y,z] of pos){const q=world(s,x,z);for(let k=0;k<2;k++){lo[k]=Math.min(lo[k],q[k]);hi[k]=Math.max(hi[k],q[k]);}}for(let i=0;i<pos.length;i+=3){const t=pos.slice(i,i+3);if(Math.max(...t.map(p=>p[1]))<.04||Math.min(...t.map(p=>p[1]))>1.8)continue;const q=t.map(p=>world(s,p[0],p[2]));const l=[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1]))],h=[Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))];low.push({q,l,h});}}bounds.push({id:s.id,lo,hi,door:world(s,s.doorX,s.doorZ),r:s.r,x:s.x,z:s.z});tris.push(...low);}
 const dist=(x,z,t)=>{const a=t.q,cr=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]),v=[x,z],c=[cr(a[0],a[1],v),cr(a[1],a[2],v),cr(a[2],a[0],v)];if(Math.abs(cr(...a))>1e-10&&(c.every(x=>x>=0)||c.every(x=>x<=0)))return 0;let m=Infinity;for(let i=0;i<3;i++){const p=a[i],q=a[(i+1)%3],dx=q[0]-p[0],dz=q[1]-p[1],l=dx*dx+dz*dz,k=l?Math.max(0,Math.min(1,((x-p[0])*dx+(z-p[1])*dz)/l)):0;m=Math.min(m,Math.hypot(x-p[0]-k*dx,z-p[1]-k*dz));}return m;};
 // Route to each exterior approach point from center of street. Conservative 0.35m margin,
 // includes existing NPC circle and actual projected low geometry. Not physical traversal.
 const routes=[];for(const s of bounds){const way=[[0,0],[s.door[0],0],s.door];let count=0,minCircle=Infinity,minGeom=Infinity;for(let i=1;i<way.length;i++){const a=way[i-1],b=way[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.05);for(let k=0;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;for(const q of bounds)minCircle=Math.min(minCircle,Math.hypot(x-q.x,z-q.z)-q.r);for(const q of tris){if(x<q.l[0]-1||x>q.h[0]+1||z<q.l[1]-1||z>q.h[1]+1)continue;minGeom=Math.min(minGeom,dist(x,z,q));}count++;}}routes.push({id:s.id,way,count,minCircle,minGeom,pass:minCircle>=.35&&minGeom>=.35});checks++;}
 let minGap=Infinity;for(let i=0;i<bounds.length;i++)for(let j=i+1;j<bounds.length;j++){const a=bounds[i],b=bounds[j],dx=Math.max(0,a.lo[0]-b.hi[0],b.lo[0]-a.hi[0]),dz=Math.max(0,a.lo[1]-b.hi[1],b.lo[1]-a.hi[1]);minGap=Math.min(minGap,Math.hypot(dx,dz));checks++;}
 return {vertices,triangles,groups:inputs.reduce((n,x)=>n+x.j.meshes[0].primitives.length,0),bounds,minGap,routes,checks};
}

export function assemble(inputs){
 const j={asset:{version:"2.0",generator:"Trail Frontier NG04 review ensemble"},scene:0,scenes:[{name:"Four-role architectural review",nodes:[]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[]};
 for(const {spec:s,j:a,bin} of inputs){
  if(a.meshes.length!==1||a.nodes.length!==1||a.buffers.length!==1||a.buffers[0].byteLength!==bin.length)throw Error("unexpected source");
  const ai=j.accessors.length,vi=j.bufferViews.length,mi=j.materials.length,bi=j.buffers.length;
  j.buffers.push({uri:s.id+".bin",byteLength:bin.length});
  for(const v of a.bufferViews)j.bufferViews.push({...v,buffer:bi});
  for(const v of a.accessors)j.accessors.push({...v,bufferView:v.bufferView+vi});
  j.materials.push(...a.materials.map(v=>({...v,name:s.id+"/"+v.name})));
  const primitives=a.meshes[0].primitives.map(p=>({...p,material:p.material+mi,attributes:Object.fromEntries(Object.entries(p.attributes).map(([k,v])=>[k,v+ai]))}));
  j.meshes.push({name:s.id,primitives});
  j.scenes[0].nodes.push(j.nodes.length);j.nodes.push({name:s.id,mesh:j.meshes.length-1,translation:[s.x,0,s.z],rotation:[0,Math.sin(s.yaw/2),0,Math.cos(s.yaw/2)],extras:{reviewOnly:true,sourceBlob:s.sha}});
 }
 return j;
}
