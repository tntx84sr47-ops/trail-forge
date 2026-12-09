// M35-LIT-12A shared datum and sampled triangle support, diagnostic only.
export function decodeGeometry(doc,buffers,mesh){function read(id,n,type){const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],s=type===5126?4:2,off=(v.byteOffset??0)+(a.byteOffset??0),len=a.count*n*s,b=buffers[v.buffer];if(a.componentType!==type||a.sparse||v.byteStride||off<0||off+len>b.length||(a.byteOffset??0)+len>v.byteLength)throw Error("accessor");const dv=new DataView(b.buffer,b.byteOffset+off,len);return Array.from({length:a.count*n},(_,i)=>type===5126?dv.getFloat32(i*4,true):dv.getUint16(i*2,true))}
const tris=[];for(const p of mesh.primitives){const v=read(p.attributes.POSITION,3,5126),idx=read(p.indices,1,5123);if(!v.every(Number.isFinite)||idx.length%3||idx.some(i=>i>=v.length/3))throw Error("geometry");for(let i=0;i<idx.length;i+=3)tris.push(idx.slice(i,i+3).map(j=>v.slice(j*3,j*3+3)))}return tris}
export function fitLitterAnchor(anchor,lods,terrain,{maxSlope=32,maxGap=.008,maxLiftDelta=.004,step=.012,margin=.003}={}){
 if(![anchor.x,anchor.z,anchor.yaw,anchor.scale,maxSlope,maxGap,maxLiftDelta,step,margin].every(Number.isFinite)||anchor.scale<=0||step<=0||maxSlope<0||maxSlope>=85||maxGap<0||maxLiftDelta<0||margin<0||lods.length!==3||lods.some(t=>!t.length))throw Error("fit inputs");
 const c=terrain.sample(anchor.x,anchor.z);if(c.blocked||c.waterDepth>0)return {accepted:false,reason:"mask"};
 const height=terrain.height,eps=.025,dx=(height(anchor.x+eps,anchor.z)-height(anchor.x-eps,anchor.z))/(2*eps),dz=(height(anchor.x,anchor.z+eps)-height(anchor.x,anchor.z-eps))/(2*eps),slope=Math.atan(Math.hypot(dx,dz))*180/Math.PI;if(slope>maxSlope)return {accepted:false,reason:"slope",slope};
 const norm=a=>{const n=Math.hypot(...a);return a.map(v=>v/n)},dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const up=norm([-dx,1,-dz]),yaw=[Math.cos(anchor.yaw),0,Math.sin(anchor.yaw)],right=norm(yaw.map((v,k)=>v-dot(yaw,up)*up[k])),forward=cross(right,up),basis=[right,up,forward],flat=[[Math.cos(anchor.yaw),0,Math.sin(anchor.yaw)],[0,1,0],[-Math.sin(anchor.yaw),0,Math.cos(anchor.yaw)]];
 function transform(p,b){return [0,1,2].map(k=>anchor.scale*(p[0]*b[0][k]+p[1]*b[1][k]+p[2]*b[2][k]))}
 let radius=0;for(const ts of lods)for(const t of ts)for(const p of t){const v=transform(p,basis);radius=Math.max(radius,Math.hypot(v[0],v[2]))}
 if(c.clearance<radius+margin)return {accepted:false,reason:"footprint",radius,clearance:c.clearance};
 const rows=[];let samples=0,relief=0;
 for(const ts of lods){let lift=-Infinity,baselineMin=Infinity,flatLift=-Infinity,flatBase=Infinity;
 for(const tri of ts){const t=tri.map(p=>transform(p,basis)),ft=tri.map(p=>transform(p,flat));
 const n=Math.max(1,Math.ceil(Math.max(...[0,1,2].map(i=>Math.hypot(...t[i].map((v,k)=>v-t[(i+1)%3][k]))))/step));if(n>128)throw Error("sample cap");
 for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const u=i/n,v=j/n,w=1-u-v,q=[0,1,2].map(k=>t[0][k]*u+t[1][k]*v+t[2][k]*w),f=[0,1,2].map(k=>ft[0][k]*u+ft[1][k]*v+ft[2][k]*w),h=height(anchor.x+q[0],anchor.z+q[2])-c.height,fh=height(anchor.x+f[0],anchor.z+f[2])-c.height;
 lift=Math.max(lift,h-q[1]);baselineMin=Math.min(baselineMin,q[1]);flatLift=Math.max(flatLift,fh-f[1]);flatBase=Math.min(flatBase,f[1]);relief=Math.max(relief,Math.abs(h-dx*q[0]-dz*q[2]));samples++}
 }
 rows.push({lift,flatPenetration:Math.max(0,flatLift+flatBase),flatContactGap:Math.max(0,-flatLift-flatBase),samples});
 }
 const shared=Math.max(...rows.map(q=>q.lift)),delta=shared-Math.min(...rows.map(q=>q.lift));if(relief>maxGap)return {accepted:false,reason:"relief",slope,relief,samples};if(delta>maxLiftDelta)return {accepted:false,reason:"lod-contact",slope,delta,relief,samples};
 // One vertical datum for all LODs: no position jump. Individual contact may be above ground by delta.
 const layer=anchor.layer??0;if(!Number.isFinite(layer)||layer<0)throw Error("layer");
 return {accepted:true,position:[anchor.x,c.height+shared+layer,anchor.z],basis,slope,radius,relief,delta,samples,lods:rows.map(q=>({flatPenetration:q.flatPenetration,flatContactGap:q.flatContactGap,contactGap:shared-q.lift+layer}))};
}
