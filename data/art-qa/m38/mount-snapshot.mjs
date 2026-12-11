// M3.8 static mounted review asset; preserves inverse binds, never a gameplay clip.
export function mountSnapshot(assembled,body,horse,pose,tack,encode){
 const d=JSON.parse(JSON.stringify(assembled)),heroIndex=d.nodes.findIndex(n=>n.name==="HeroActor"),horseIndex=d.nodes.findIndex(n=>n.name==="HorseActor");
 if(heroIndex<0||horseIndex<0||pose.heroPose.length!==body.nodes.length||pose.horsePose.length!==horse.nodes.length)throw Error("mounted source mismatch");
 // Original body and horse node order is preserved by composeActors. Identify horse offset via root index.
 const start=d.nodes[horseIndex].children[0]-(horse.scenes[horse.scene??0].nodes[0]);
 const apply=(doc,local,offset)=>{for(let i=0;i<doc.nodes.length;i++){const n=d.nodes[offset+i],p=local[i];if(!n||n.name!==doc.nodes[i].name||n.matrix||p.t.length!==3||p.q.length!==4||![...p.t,...p.q].every(Number.isFinite)||Math.abs(Math.hypot(...p.q)-1)>1e-6)throw Error("bad posed node "+i);n.translation=[...p.t];n.rotation=[...p.q];}};
 apply(body,pose.heroPose,0);apply(horse,pose.horsePose,start);
 for(const i of [heroIndex,horseIndex]){delete d.nodes[i].translation;delete d.nodes[i].rotation;}
 // Static review only: do not allow independent gait animations to move away from frozen tack.
 delete d.animations;
 const tackRoot={name:"MountedTackStatic",children:[]};
 let triangles=0;
 for(const b of tack){
  const count=b.positions.length/3;
  if(!Number.isInteger(count)||count<3||b.normals.length!==b.positions.length||b.indices.length%3||count>65535||!b.indices.every(i=>Number.isInteger(i)&&i>=0&&i<count)||![...b.positions,...b.normals,...b.color].every(Number.isFinite))throw Error("invalid tack batch");
  const bytes=new Uint8Array(count*24+b.indices.length*2),v=new DataView(bytes.buffer),buffer=d.buffers.length;
  for(const [a,off] of [[b.positions,0],[b.normals,count*12]])a.forEach((x,i)=>v.setFloat32(off+i*4,x,true));
  b.indices.forEach((x,i)=>v.setUint16(count*24+i*2,x,true));
  d.buffers.push({byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encode(bytes)});
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  b.positions.forEach((x,i)=>{min[i%3]=Math.min(min[i%3],x);max[i%3]=Math.max(max[i%3],x);});
  function acc(offset,length,type,component,n,target,range={}){const bufferView=d.bufferViews.push({buffer,byteOffset:offset,byteLength:length,target})-1;return d.accessors.push({bufferView,componentType:component,count:n,type,...range})-1;}
  const p=acc(0,count*12,"VEC3",5126,count,34962,{min,max}),n=acc(count*12,count*12,"VEC3",5126,count,34962),idx=acc(count*24,b.indices.length*2,"SCALAR",5123,b.indices.length,34963);
  const material=d.materials.push({name:b.key,pbrMetallicRoughness:{baseColorFactor:[...b.color,1],metallicFactor:b.material==="metal"?.8:0,roughnessFactor:b.material==="metal"?.42:.75}})-1;
  const mesh=d.meshes.push({name:b.key,primitives:[{attributes:{POSITION:p,NORMAL:n},indices:idx,material}]})-1;
  tackRoot.children.push(d.nodes.push({name:"Tack_"+b.key,mesh})-1);triangles+=b.indices.length/3;
 }
 const t=d.nodes.push(tackRoot)-1;
 const mounted=d.nodes.push({name:"MountedPair",rotation:[0,-Math.SQRT1_2,0,Math.SQRT1_2],children:[heroIndex,horseIndex,t]})-1;
 d.scenes[d.scene].nodes=[mounted,...d.scenes[d.scene].nodes.filter(i=>i!==heroIndex&&i!==horseIndex)];
 d.extras={...d.extras,staticMountedStudy:true,tackTriangles:triangles,animationDisabled:"fixed mounted pose, static tack; use source pilot for dynamic runtime"};
 return d;
}
