// Engine-neutral glTF 2.0 study. Pure JS, no Three/Godot dependencies.
// All units metres, Y up, +Z facing (same source rig). Importer decides facing conversion.
export function heroGltfBuilder(){
 const doc={asset:{version:'2.0',generator:'Trail Frontier portable hero art study'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],skins:[],buffers:[],bufferViews:[],accessors:[]};
 const bytes=[];
 const b64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 function encode(a){let out='';for(let i=0;i<a.length;i+=3){const x=a[i],y=a[i+1]??0,z=a[i+2]??0,v=(x<<16)|(y<<8)|z;out+=b64[(v>>>18)&63]+b64[(v>>>12)&63]+(i+1<a.length?b64[(v>>>6)&63]:'=')+(i+2<a.length?b64[v&63]:'=');}return out;}
 function accessor(values,type,component=5126,target,range=false){
  const n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type],size=component===5126?4:2;
  if(!n||values.length%n||!values.length||!values.every(Number.isFinite))throw Error('invalid accessor '+type);
  while(bytes.length%4)bytes.push(0);const offset=bytes.length,raw=new Uint8Array(values.length*size),dv=new DataView(raw.buffer);
  for(let i=0;i<values.length;i++){if(component===5126)dv.setFloat32(i*4,values[i],true);else{if(!Number.isInteger(values[i])||values[i]<0||values[i]>65535)throw Error('uint16 overflow');dv.setUint16(i*2,values[i],true);}}
  for(const x of raw)bytes.push(x);
  const bv=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:raw.length,...(target?{target}:{})})-1;
  const a={bufferView:bv,componentType:component,count:values.length/n,type};
  if(range){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);for(let i=0;i<values.length;i++){let j=i%n,v=component===5126?Math.fround(values[i]):values[i];a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v);}}
  return doc.accessors.push(a)-1;
 }
 function finish(){while(bytes.length%4)bytes.push(0);doc.buffers=[{byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+encode(bytes)}];return doc;}
 return {doc,accessor,finish};
}
export function weldedNormals(p,indices,ids){
 const sum=new Map();for(let k=0;k<indices.length;k+=3){const [a,b,c]=indices.slice(k,k+3),u=[0,1,2].map(j=>p[b*3+j]-p[a*3+j]),v=[0,1,2].map(j=>p[c*3+j]-p[a*3+j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const i of [a,b,c]){const key=ids[i],s=sum.get(key)??[0,0,0];for(let j=0;j<3;j++)s[j]+=n[j];sum.set(key,s);}}
 return ids.flatMap(id=>{const a=sum.get(id)??[0,1,0],l=Math.hypot(...a);return l>1e-10?a.map(x=>x/l):[0,1,0];});
}
export function portableOutfit(base,tailor){
 const {doc,accessor,finish}=heroGltfBuilder(),t=tailor.trim,n=base.positions.length/3;
 const p=[...tailor.positions,...t.positions],uv=[...base.uv,...t.uv],ids=[...base.sourceIds,...t.sourceIds],index=[...base.indices,...t.indices.map(x=>x+n)];
 const joints=[...base.skinIndices,...t.skinIndices],w=[...base.skinWeights,...t.skinWeights],regions=[...base.region,...t.region],shade=[...tailor.shade,...t.shade];
 for(let i=0;i<w.length;i+=4){const s=w[i]+w[i+1]+w[i+2]+w[i+3];if(s<=0)throw Error('zero weight');for(let j=0;j<4;j++)w[i+j]/=s;}
 const colors=regions.flatMap((r,i)=>(r===1?[.28,.19,.105]:[.105,.14,.16]).map(x=>x*shade[i]));
 const attrs={POSITION:accessor(p,'VEC3',5126,34962,true),NORMAL:accessor(weldedNormals(p,index,ids),'VEC3',5126,34962),TEXCOORD_0:accessor(uv.map((v,i)=>i%2?1-v:v),'VEC2',5126,34962),COLOR_0:accessor(colors,'VEC3',5126,34962),JOINTS_0:accessor(joints,'VEC4',5123,34962),WEIGHTS_0:accessor(w,'VEC4',5126,34962)};
 doc.materials.push({name:'Cloth neutral palette',pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.85},doubleSided:true});
 doc.meshes.push({name:'Tailored outfit proxy',primitives:[{attributes:attrs,indices:accessor(index,'SCALAR',5123,34963),material:0}]});
 const pivots=[[0,.92,0],[.3,1.42,0],[.3,1.12,0],[-.3,1.42,0],[-.3,1.12,0],[.1,.9,0],[.1,.5,0],[-.1,.9,0],[-.1,.5,0]],parents=[-1,0,1,0,3,0,5,0,7];
 doc.nodes.push({name:'HeroOutfit',mesh:0,skin:0});
 for(let i=0;i<pivots.length;i++){const a=pivots[i],parent=parents[i],b=parent<0?[0,0,0]:pivots[parent];doc.nodes.push({name:base.boneNames[i],translation:a.map((v,j)=>v-b[j])});}
 for(let i=1;i<parents.length;i++){const node=doc.nodes[parents[i]+1];(node.children??=[]).push(i+1);}
 const ibm=pivots.flatMap(([x,y,z])=>[1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1]);
 doc.skins.push({name:'Nine joint garment pilot',skeleton:1,joints:pivots.map((_,i)=>i+1),inverseBindMatrices:accessor(ibm,'MAT4')});
 doc.scenes[0].nodes=[0,1];doc.asset.extras={source:base.source,tailoring:tailor.source,limitations:'Clothed rest proxy; no boots/hands, clips, texture maps or corrective shapes. LBS only.'};
 return finish();
}
export function portableHead(base,young,expression){
 const {doc,accessor,finish}=heroGltfBuilder();
 const eye=base.eyes.positions.map((v,i)=>v+(young.eyes[i]??0));const mid=k=>{const a=eye.filter((_,i)=>i%3===k);return (Math.min(...a)+Math.max(...a))/2;};const offset=[mid(0),mid(1)-.03,mid(2)-.14];
 doc.materials.push({name:'Neutral skin',pbrMetallicRoughness:{baseColorFactor:[.48,.29,.19,1],metallicFactor:0,roughnessFactor:.82}},{name:'Untextured eye placeholder',pbrMetallicRoughness:{baseColorFactor:[.72,.68,.60,1],metallicFactor:0,roughnessFactor:.26}});
 for(const key of ['head','eyes']){
  const d=base[key],p=d.positions.map((v,i)=>v+(young[key][i]??0)-offset[i%3]),index=d.indices;
  const prim={attributes:{POSITION:accessor(p,'VEC3',5126,34962,true),NORMAL:accessor(weldedNormals(p,index,d.sourceMap),'VEC3',5126,34962),TEXCOORD_0:accessor(d.uv.map((v,i)=>i%2?1-v:v),'VEC2',5126,34962)},indices:accessor(index,'SCALAR',5123,34963),material:key==='head'?0:1};
  const mesh={name:key,primitives:[prim]};
  if(key==='head'){prim.targets=[];const names=[];for(const target of expression.targets){const map=new Map();for(let i=0;i<target.data.length;i+=4)map.set(target.data[i],target.data.slice(i+1,i+4));const delta=d.sourceMap.flatMap(id=>map.get(id)??[0,0,0]);prim.targets.push({POSITION:accessor(delta,'VEC3',5126,34962,true)});names.push(target.name);}mesh.weights=names.map(()=>0);mesh.extras={targetNames:names};}
  doc.meshes.push(mesh);doc.nodes.push({name:key,mesh:doc.meshes.length-1});
 }
 doc.scenes[0].nodes=[0,1];doc.asset.extras={source:base.source,young:young.source,expression:expression.source,limitations:'Neutral adult head study, local head anchor; eyes untextured, no hair/neck/age interpolation; position-only expression targets.'};
 return finish();
}
