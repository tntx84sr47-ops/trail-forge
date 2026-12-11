import {heroGltfBuilder,weldedNormals} from './hero-portable-export.mjs';
// Separate portable portrait attachments avoid duplicating an 800KB image in every head.
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1)),at=(a,i)=>a.slice(i*3,i*3+3),clamp=x=>Math.max(0,Math.min(1,x));
function anchored(base,young,key){
 const eye=base.eyes.positions.map((v,i)=>v+(young.eyes[i]??0)),mid=k=>{const a=eye.filter((_,i)=>i%3===k);return (Math.min(...a)+Math.max(...a))/2;},offset=[mid(0),mid(1)-.03,mid(2)-.14];
 return base[key].positions.map((v,i)=>v+(young[key][i]??0)-offset[i%3]);
}
function subset(d,p,tri){
 const map=new Map(),ix=[],positions=[],uv=[],ids=[];
 for(const i of tri){if(!map.has(i)){map.set(i,map.size);positions.push(...at(p,i));uv.push(d.uv[i*2],1-d.uv[i*2+1]);ids.push(d.sourceMap[i]);}ix.push(map.get(i));}
 return {positions,uv,ids,index:ix};
}
export function portableEyes(base,young,image){
 const {doc,accessor,finish}=heroGltfBuilder(),d=base.eyes,p=anchored(base,young,'eyes');
 if(!image.data.startsWith('iVBORw0KGgo'))throw Error('eye texture is not PNG');
 doc.images=[{name:'MakeHuman brown iris',uri:'data:image/png;base64,'+image.data}];doc.samplers=[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}];doc.textures=[{sampler:0,source:0}];
 doc.materials.push({name:'Brown iris',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.26}});
 for(const sign of [-1,1]){
  const tri=[];for(let k=0;k<d.indices.length;k+=3){const f=d.indices.slice(k,k+3);if(f.every(i=>p[i*3]*sign>0))tri.push(...f);}
  const q=subset(d,p,tri),center=[0,1,2].map(k=>{const a=q.positions.filter((_,i)=>i%3===k);return (Math.min(...a)+Math.max(...a))/2;});
  const local=q.positions.map((v,i)=>v-center[i%3]),name=sign>0?'EyePositiveX':'EyeNegativeX';
  const attrs={POSITION:accessor(local,'VEC3',5126,34962,true),NORMAL:accessor(weldedNormals(local,q.index,q.ids),'VEC3',5126,34962),TEXCOORD_0:accessor(q.uv,'VEC2',5126,34962)};
  doc.meshes.push({name,primitives:[{attributes:attrs,indices:accessor(q.index,'SCALAR',5123,34963),material:0}]});
  doc.nodes.push({name,mesh:doc.meshes.length-1,translation:center});doc.scenes[0].nodes.push(doc.nodes.length-1);
 }
 doc.asset.extras={source:base.source,eyeTexture:{source:image.source,blob:image.blob,license:image.license},contract:'Same neutral adult head-local coordinates as hero-portable-head. Hide its placeholder eyes; attach these two independent pivots.'};
 return finish();
}
export function portableHair(base,young,count=620){
 if(!Number.isInteger(count)||count<1||count>1000)throw Error('invalid groom count');
 const {doc,accessor,finish}=heroGltfBuilder(),d=base.head,p=anchored(base,young,'head'),fullN=weldedNormals(p,d.indices,d.sourceMap),tri=[];
 for(let k=0;k<d.indices.length;k+=3){const f=d.indices.slice(k,k+3);if(f.every(i=>p[i*3+1]>.056+.054*clamp((p[i*3+2]-.018)/.12)))tri.push(...f);}
 const capP=p.map((v,i)=>v+.003*fullN[i]),q=subset(d,capP,tri),capN=weldedNormals(q.positions,q.index,q.ids);
 doc.materials.push({name:'Short crop scalp',pbrMetallicRoughness:{baseColorFactor:[.075,.045,.025,1],metallicFactor:0,roughnessFactor:.84}},{name:'Short crop fibres',pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.78},doubleSided:true});
 doc.meshes.push({name:'Scalp',primitives:[{attributes:{POSITION:accessor(q.positions,'VEC3',5126,34962,true),NORMAL:accessor(capN,'VEC3',5126,34962),TEXCOORD_0:accessor(q.uv,'VEC2',5126,34962)},indices:accessor(q.index,'SCALAR',5123,34963),material:0}]});
 const areas=[],faces=[];let total=0;
 for(let i=0;i<q.index.length;i+=3){const f=q.index.slice(i,i+3),a=at(q.positions,f[0]),b=at(q.positions,f[1]),c=at(q.positions,f[2]),area=Math.hypot(...cross(sub(b,a),sub(c,a)))*.5;if(area<1e-10)continue;total+=area;areas.push(total);faces.push(f);}
 let seed=84291;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const positions=[],colors=[],index=[];
 for(let i=0;i<count;i++){
  const pick=rand()*total;let lo=0,hi=areas.length-1;while(lo<hi){const mid=(lo+hi)>>>1;if(areas[mid]<pick)lo=mid+1;else hi=mid;}
  const f=faces[lo],u=Math.sqrt(rand()),v=rand(),w=[1-u,u*(1-v),u*v];
  let root=[0,0,0],n=[0,0,0];for(let j=0;j<3;j++){root=add(root,mul(at(q.positions,f[j]),w[j]));n=add(n,mul(at(capN,f[j]),w[j]));}n=norm(n);
  let flow=[.25+(rand()-.5)*.30,-.15,-1];flow=sub(flow,mul(n,dot(flow,n)));if(dot(flow,flow)<.0001)flow=sub([1,0,0],mul(n,n[0]));flow=norm(flow);const side=norm(cross(n,flow));
  const len=(.010+.015*clamp((root[1]-.07)/.09))*(.65+.7*rand()),width=.0016+.0012*rand(),shade=.72+.4*rand(),start=positions.length/3;
  for(let j=0;j<4;j++){const t=j/3,center=add(add(root,mul(n,.0005+len*.42*Math.sin(t*Math.PI*.76))),mul(flow,len*t*.86)),half=width*(1-t*.94),k=shade*(.72+.37*t);for(const sign of [-1,1]){positions.push(...add(center,mul(side,half*sign)));colors.push(...[.075,.045,.025].map(x=>x*k));}if(j<3){const a=start+j*2;index.push(a,a+2,a+1,a+1,a+2,a+3);}}
 }
 const normals=weldedNormals(positions,index,Array.from({length:positions.length/3},(_,i)=>i));
 doc.meshes.push({name:'HairRibbons',primitives:[{attributes:{POSITION:accessor(positions,'VEC3',5126,34962,true),NORMAL:accessor(normals,'VEC3',5126,34962),COLOR_0:accessor(colors,'VEC3',5126,34962)},indices:accessor(index,'SCALAR',5123,34963),material:1}]});
 doc.nodes=[{name:'Scalp',mesh:0},{name:'HairRibbons',mesh:1}];doc.scenes[0].nodes=[0,1];
 doc.asset.extras={source:base.source,contract:'Neutral adult head-local coordinates; original procedural short crop, fixed dark brown palette, no age morph or simulation.',ribbons:count};
 return finish();
}
