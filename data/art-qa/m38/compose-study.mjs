// M3.8 calibration floor and M3.7 lighting sidecar; no terrain or runtime ownership.
export function addGroundStudy(actors, surfaces, encodeBase64){
  const d=JSON.parse(JSON.stringify(actors)), floor=["forest_loam","trail_clay","river_gravel"];
  for(const k of ["buffers","bufferViews","accessors","nodes","meshes","materials","images","textures","samplers"])d[k]??=[];
  const sampler=d.samplers.push({magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497})-1;
  const texture=(name,uri)=>{if(typeof uri!=="string"||!uri.startsWith("data:image/png;base64,"))throw Error(name+" expected embedded PNG");const source=d.images.push({name,uri})-1;return d.textures.push({source,sampler})-1;};
  const floorRoot={name:"MaterialCalibrationFloor",children:[]};
  for(const [i,id] of floor.entries()){
    const s=surfaces[id];if(!s||!Number.isFinite(s.meters)||s.meters<=0)throw Error("missing "+id);
    const x0=-6+i*4,x1=x0+4,z=4, u=4/s.meters,v=8/s.meters;
    const streams=[
      {type:"VEC3",values:[x0,0,z,x1,0,z,x1,0,-z,x0,0,-z],min:[x0,0,-z],max:[x1,0,z]},
      {type:"VEC3",values:[0,1,0,0,1,0,0,1,0,0,1,0]},
      {type:"VEC2",values:[0,0,u,0,u,v,0,v]},
      {type:"VEC4",values:[1,0,0,1,1,0,0,1,1,0,0,1,1,0,0,1]},
      {type:"SCALAR",values:[0,1,2,0,2,3],index:true,min:[0],max:[3]}
    ];
    const size=streams.reduce((sum,a)=>sum+a.values.length*(a.index?2:4),0);
    const bytes=new Uint8Array(size), dv=new DataView(bytes.buffer), buffer=d.buffers.length;let off=0;
    const ids=streams.map(a=>{const start=off;for(const n of a.values){if(a.index){dv.setUint16(off,n,true);off+=2;}else{dv.setFloat32(off,n,true);off+=4;}}
      const bufferView=d.bufferViews.push({buffer,byteOffset:start,byteLength:off-start,target:a.index?34963:34962})-1;
      return d.accessors.push({bufferView,componentType:a.index?5123:5126,count:a.index?6:4,type:a.type,...(a.min?{min:a.min,max:a.max}:{})})-1;});
    d.buffers.push({byteLength:size,uri:"data:application/octet-stream;base64,"+encodeBase64(bytes)});
    const color=texture(id+"_albedo",s.albedo),normal=texture(id+"_normal",s.normal),orm=texture(id+"_orm",s.orm);
    const material=d.materials.push({name:id,pbrMetallicRoughness:{baseColorTexture:{index:color},metallicRoughnessTexture:{index:orm},metallicFactor:1,roughnessFactor:1},normalTexture:{index:normal},occlusionTexture:{index:orm}})-1;
    const mesh=d.meshes.push({name:id,primitives:[{attributes:{POSITION:ids[0],NORMAL:ids[1],TEXCOORD_0:ids[2],TANGENT:ids[3]},indices:ids[4],material}]})-1;
    floorRoot.children.push(d.nodes.push({name:id,mesh})-1);
  }
  d.scenes[d.scene].nodes.push(d.nodes.push(floorRoot)-1);
  d.extras={...d.extras,groundStudy:{widthM:12,lengthM:8,ids:floor,notWorldTerrain:true}};
  return d;
}
export function lightingPresets(spec,sampleLighting,chooseShadow){
  const scenarios=[{id:"camp_day",hour:13,weather:"clear",zone:"camp"},{id:"forest_rain",hour:13,weather:"rain",zone:"forest"},{id:"market_dusk",hour:17,weather:"clear",zone:"market"},{id:"stable_night",hour:22,weather:"clear",zone:"stable"}];
  return scenarios.map(s=>{const sample=sampleLighting(spec,{...s,tier:"medium"});if(!Number.isFinite(sample.exposureGain)||sample.sunDirection.some(x=>!Number.isFinite(x)))throw Error("invalid lighting");return {...s,tier:"medium",sample,shadow:chooseShadow(sample),units:"relative linear gains, not lux; native adapter calibration required"};});
}
