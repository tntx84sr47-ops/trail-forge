// M3.8 isolated glTF actor study; no gameplay authority or engine runtime.
export function composeActors(sources,lod="mid"){
  if(!["near","mid"].includes(lod))throw Error("invalid LOD");
  const keys=["body","head","eyes","hair","horse",...(sources.helmet?["helmet"]:[])];
  const arrays=["nodes","meshes","materials","skins","buffers","bufferViews","accessors","animations","images","samplers","textures"];
  const out={asset:{version:"2.0",generator:"Trail Frontier M3.8 portable actor assembly"},scene:0,scenes:[{name:"M38 actor import study",nodes:[]}],extras:{study:true,lod,units:"metres",notGoldenScene:true}};
  arrays.forEach(k=>out[k]=[]);
  const parts={};
  for(const key of keys){
    const s=JSON.parse(JSON.stringify(sources[key]));
    if(s.asset?.version!=="2.0"||s.extensionsUsed?.length||s.extensionsRequired?.length||s.extensions)throw Error(key+" unsupported glTF");
    const off=Object.fromEntries(arrays.map(k=>[k,out[k].length]));
    const remap=(k,i)=>{if(!Number.isInteger(i)||i<0||i>=(s[k]||[]).length)throw Error(key+" bad "+k+" reference "+i);return i+off[k]};
    const maybe=(x,k,a)=>{if(x[k]!==undefined)x[k]=remap(a,x[k]);};
    const tex=x=>{if(x)maybe(x,"index","textures")};
    const attrs=x=>{for(const k of Object.keys(x||{}))x[k]=remap("accessors",x[k]);};
    for(const a of s.buffers||[])if(!/^data:.*;base64,/.test(a.uri||""))throw Error(key+" external buffer not supported");
    for(const a of s.bufferViews||[])maybe(a,"buffer","buffers");
    for(const a of s.accessors||[]){maybe(a,"bufferView","bufferViews");if(a.sparse){maybe(a.sparse.indices,"bufferView","bufferViews");maybe(a.sparse.values,"bufferView","bufferViews");}}
    for(const a of s.images||[]){maybe(a,"bufferView","bufferViews");if(a.uri&&!a.uri.startsWith("data:"))throw Error(key+" external image not supported");}
    for(const a of s.textures||[]){maybe(a,"source","images");maybe(a,"sampler","samplers");}
    for(const a of s.materials||[]){if(a.extensions)throw Error(key+" material extension unsupported");tex(a.normalTexture);tex(a.occlusionTexture);tex(a.emissiveTexture);tex(a.pbrMetallicRoughness?.baseColorTexture);tex(a.pbrMetallicRoughness?.metallicRoughnessTexture);}
    for(const a of s.meshes||[])for(const p of a.primitives){if(p.extensions)throw Error(key+" primitive extension unsupported");attrs(p.attributes);maybe(p,"indices","accessors");maybe(p,"material","materials");for(const t of p.targets||[])attrs(t);}
    for(const a of s.nodes||[]){if(a.extensions||a.camera!==undefined)throw Error(key+" node extension/camera unsupported");maybe(a,"mesh","meshes");maybe(a,"skin","skins");if(a.children)a.children=a.children.map(i=>remap("nodes",i));}
    for(const a of s.skins||[]){maybe(a,"skeleton","nodes");maybe(a,"inverseBindMatrices","accessors");a.joints=a.joints.map(i=>remap("nodes",i));}
    for(const a of s.animations||[]){a.name=key+"_"+(a.name||"clip");for(const t of a.samplers){maybe(t,"input","accessors");maybe(t,"output","accessors");}for(const c of a.channels){if(!Number.isInteger(c.sampler)||!a.samplers[c.sampler])throw Error(key+" invalid animation sampler");maybe(c.target,"node","nodes");}}
    const roots=(s.scenes?.[s.scene??0]?.nodes||[]).map(i=>remap("nodes",i));
    if(!roots.length)throw Error(key+" no scene roots");
    const byName=n=>{const indices=(s.nodes||[]).map((x,i)=>x.name===n?i+off.nodes:-1).filter(i=>i>=0);if(indices.length!==1)throw Error(key+" expected unique "+n);return indices[0];};
    parts[key]={roots,byName};
    for(const k of arrays)out[k].push(...(s[k]||[]));
  }
  const group=(name,children,translation,rotation)=>{const index=out.nodes.length;out.nodes.push({name,children,...(translation?{translation}:{}),...(rotation?{rotation}:{})});return index};
  const head=parts.head.byName("head"), placeholder=parts.head.byName("eyes"), socket=parts.body.byName("HeadAttachment");
  if(!parts.head.roots.includes(head)||!parts.head.roots.includes(placeholder))throw Error("unexpected head hierarchy");
  delete out.nodes[placeholder].mesh;out.nodes[placeholder].name="DisabledLegacyEyes";
  const headGroup=group("HeroHeadKit",[head,...parts.eyes.roots,...parts.hair.roots]);
  if(parts.helmet){if(sources.helmet.skins?.length||sources.helmet.animations?.length)throw Error("helmet must be rigid");out.nodes[socket].children=[...(out.nodes[socket].children||[]),group("HeroHelmet",parts.helmet.roots)];}
  out.nodes[socket].children=[...(out.nodes[socket].children||[]),headGroup];
  const hero=group("HeroActor",parts.body.roots,[-1.5,0,0]);
  const horse=group("HorseActor",parts.horse.roots,[1.5,0,0],[0,-Math.SQRT1_2,0,Math.SQRT1_2]);
  out.scenes[0].nodes=[hero,horse];
  for(const k of arrays)if(!out[k].length)delete out[k];
  return out;
}
export function inspectAssembly(d){
  const parents=new Map(), visited=new Set();
  const walk=(i,anc=new Set())=>{
    if(!Number.isInteger(i)||!d.nodes[i]||anc.has(i)||visited.has(i))throw Error("invalid node graph");
    visited.add(i);const next=new Set(anc);next.add(i);
    for(const c of d.nodes[i].children||[]){parents.set(c,i);walk(c,next);}
  };
  for(const i of d.scenes[d.scene].nodes)walk(i);
  const refs=(n,k)=>{if(!Number.isInteger(n)||!d[k]?.[n])throw Error("invalid "+k+" reference");};
  const tex=t=>{if(t)refs(t.index,"textures")};
  for(const t of d.textures||[]){refs(t.source,"images");if(t.sampler!==undefined)refs(t.sampler,"samplers");}
  for(const b of d.bufferViews){refs(b.buffer,"buffers");if((b.byteOffset||0)+b.byteLength>d.buffers[b.buffer].byteLength)throw Error("bufferView range");}
  for(const a of d.accessors)if(a.bufferView!==undefined)refs(a.bufferView,"bufferViews");
  for(const m of d.materials||[]){tex(m.normalTexture);tex(m.occlusionTexture);tex(m.emissiveTexture);tex(m.pbrMetallicRoughness?.baseColorTexture);tex(m.pbrMetallicRoughness?.metallicRoughnessTexture);}
  let triangles=0,primitives=0;
  for(const i of visited){const n=d.nodes[i];if(n.skin!==undefined)refs(n.skin,"skins");if(n.mesh===undefined)continue;refs(n.mesh,"meshes");for(const p of d.meshes[n.mesh].primitives){if((p.mode??4)!==4)throw Error("non-triangle primitive");for(const x of Object.values(p.attributes))refs(x,"accessors");for(const t of p.targets||[])for(const x of Object.values(t))refs(x,"accessors");if(p.material!==undefined)refs(p.material,"materials");if(p.indices!==undefined)refs(p.indices,"accessors");const count=d.accessors[p.indices??p.attributes.POSITION].count;if(count%3!==0)throw Error("non-triangle count");triangles+=count/3;primitives++;}}
  for(const s of d.skins||[]){refs(s.inverseBindMatrices,"accessors");if(!visited.has(s.skeleton)||s.joints.some(j=>!visited.has(j)))throw Error("unreachable joint");if(d.accessors[s.inverseBindMatrices].count!==s.joints.length)throw Error("bind count");}
  for(const a of d.animations||[]){for(const s of a.samplers){refs(s.input,"accessors");refs(s.output,"accessors");}for(const c of a.channels)if(!visited.has(c.target.node)||!a.samplers[c.sampler])throw Error("unreachable animation target");}
  const named=name=>{const x=[...visited].filter(i=>d.nodes[i].name===name);if(x.length!==1)throw Error("expected "+name);return x[0]};
  const head=named("HeroHeadKit");if(parents.get(head)!==named("HeadAttachment"))throw Error("head not on neck socket");
  for(const name of ["head","EyeNegativeX","EyePositiveX","Scalp","HairRibbons"]){const matches=(d.nodes[head].children||[]).filter(i=>d.nodes[i].name===name);if(matches.length!==1||parents.get(matches[0])!==head)throw Error(name+" attachment");}
  const helmet=[...visited].filter(i=>d.nodes[i].name==="HeroHelmet");if(helmet.length>1||helmet.length&&parents.get(helmet[0])!==named("HeadAttachment"))throw Error("helmet attachment");
  if([...visited].some(i=>d.nodes[i].name==="eyes"||d.nodes[i].name==="DisabledLegacyEyes"))throw Error("legacy eyes visible");
  return {visibleNodes:visited.size,triangles,primitives,joints:d.skins.map(s=>s.joints.length),animations:(d.animations||[]).map(a=>a.name),bufferBytes:d.buffers.reduce((n,b)=>n+b.byteLength,0)};
}
