// MARINE-29 CPU linear blend skinning for the exact pinned hero glTF; fail closed on unsupported layout.
import {marine19Decode} from './marine19-mapping.mjs';
export function marine29Skin(doc,pilot,{weightOverride=null}={}){
 if(doc.buffers.length!==1||!doc.buffers[0].uri.startsWith('data:application/octet-stream;base64,')||doc.skins.length!==1||doc.nodes[0].mesh!==0||doc.nodes[0].skin!==0||doc.nodes[0].translation||doc.nodes[0].rotation||doc.nodes[0].matrix||doc.nodes[0].scale)throw Error('unsupported hero layout');
 const data=marine19Decode(doc.buffers[0].uri.split(',')[1]),v=new DataView(data.buffer,data.byteOffset,data.byteLength),skin=doc.skins[0];
 if(data.length!==doc.buffers[0].byteLength)throw Error('buffer length');
 function read(i,type,component){const a=doc.accessors[i],b=doc.bufferViews[a.bufferView],w={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type],bytes=component===5126?4:2;if(!w||a.type!==type||a.componentType!==component||a.sparse||a.normalized||b.buffer!==0||(b.byteStride&&b.byteStride!==w*bytes))throw Error('accessor layout');const start=(b.byteOffset??0)+(a.byteOffset??0);if(start+a.count*w*bytes>(b.byteOffset??0)+b.byteLength)throw Error('accessor bounds');return Array.from({length:a.count},(_,j)=>Array.from({length:w},(_,k)=>component===5126?v.getFloat32(start+(j*w+k)*bytes,true):v.getUint16(start+(j*w+k)*bytes,true)));}
 const ibm=read(skin.inverseBindMatrices,'MAT4',5126),prims=doc.meshes[0].primitives.map(p=>{const a=p.attributes,P=read(a.POSITION,'VEC3',5126),J=read(a.JOINTS_0,'VEC4',5123),W=read(a.WEIGHTS_0,'VEC4',5126),I=read(p.indices,'SCALAR',5123).flat();if(weightOverride)for(let i=0;i<P.length;i++){const r=weightOverride({position:P[i],joints:J[i],weights:W[i],material:p.material,skin,doc});if(r){J[i]=r.joints;W[i]=r.weights;}}
 if(P.length!==J.length||P.length!==W.length||I.length%3||I.some(i=>i>=P.length))throw Error('mesh cardinality');for(let i=0;i<P.length;i++)if(J[i].some(j=>j>=skin.joints.length)||W[i].some(w=>!Number.isFinite(w)||w<0)||Math.abs(W[i].reduce((a,b)=>a+b,0)-1)>1e-5)throw Error('skin weights');return {P,J,W,I,material:p.material};});
 const rotate=(q,p)=>{const [x,y,z,w]=q,[a,b,c]=p,tx=2*(y*c-z*b),ty=2*(z*a-x*c),tz=2*(x*b-y*a);return [a+w*tx+y*tz-z*ty,b+w*ty+z*tx-x*tz,c+w*tz+x*ty-y*tx];};
 const apply=(m,p)=>[0,1,2].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);
 const bind=prims.map(p=>p.P.map((x,i)=>p.J[i].map((j,k)=>p.W[i][k]>0?apply(ibm[j],x):null)));
 function sample(pose){const g=pilot.globals(pose);return prims.map((p,i)=>({material:p.material,I:p.I,P:p.P.map((_,j)=>{const out=[0,0,0];for(let k=0;k<4;k++){const w=p.W[j][k];if(!w)continue;const t=g[skin.joints[p.J[j][k]]],r=rotate(t.q,bind[i][j][k]);for(let a=0;a<3;a++)out[a]+=w*(r[a]+t.t[a]);}return out;})}));}
 return {prims,sample};
}
