// M3.8 source-derived landscape inspection assets. No new world geometry authority.
export function terrainReviewGltf(g,patch,encode,{name="GoldenTerrain",material="relief"}={}){
 const doc={asset:{version:"2.0",generator:"M3.8 offline Golden landscape review"},scene:0,scenes:[{nodes:[0]}],nodes:[{name,mesh:0}],meshes:[],materials:[{name:material,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],roughnessFactor:.95,metallicFactor:0}}],buffers:[],bufferViews:[],accessors:[],extras:{reviewOnly:true,worldSeed:42,worldV:2,sourceHeightStep:g.meta.hStep,step:patch.step,worldCoordinates:true,notRuntime:true}};
 const put=(v,type,count,component=5126,target=34962,bounds=false)=>{
  const bytes=new Uint8Array(v.length*(component===5123?2:4)),dv=new DataView(bytes.buffer);
  v.forEach((x,i)=>{if(!Number.isFinite(x))throw Error("nonfinite");if(component===5123)dv.setUint16(i*2,x,true);else if(component===5125)dv.setUint32(i*4,x,true);else dv.setFloat32(i*4,x,true);});
  const bi=doc.buffers.push({byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encode(bytes)})-1,vi=doc.bufferViews.push({buffer:bi,byteLength:bytes.length,target})-1;
  const a={bufferView:vi,componentType:component,count,type};
  if(bounds){const k=type==="VEC3"?3:1,min=Array(k).fill(Infinity),max=Array(k).fill(-Infinity);for(let i=0;i<v.length;i++){const x=component===5126?Math.fround(v[i]):v[i];min[i%k]=Math.min(min[i%k],x);max[i%k]=Math.max(max[i%k],x);}a.min=min;a.max=max;}
  return doc.accessors.push(a)-1;
 };
 const color=[];
 for(let i=0;i<patch.p.length;i+=3){
  const h=patch.p[i+1],slope=1-patch.norm[i+1],w=g.meta.waterLevel;
  let c=h<w-.4?[.08,.15,.13]:h<w+.6?[.45,.38,.23]:slope>.3?[.29,.27,.24]:slope>.12?[.25,.18,.10]:[.14+.05*Math.min(1,Math.max(0,(h-w)/30)),.24,.095];
  color.push(...c);
 }
 const n=patch.p.length/3;
 const position=put(patch.p,"VEC3",n,5126,34962,true),normal=put(patch.norm,"VEC3",n),uv=put(patch.uv,"VEC2",n),col=put(color,"VEC3",n),index=put(patch.indices,"SCALAR",patch.indices.length,n>65535?5125:5123,34963,true);
 doc.meshes.push({primitives:[{attributes:{POSITION:position,NORMAL:normal,TEXCOORD_0:uv,COLOR_0:col},indices:index,material:0}]});
 return doc;
}
export function goldenOverviewSvg(g,stage){
 const W=920,H=700,scale=1.12,ox=36,oy=36,px=x=>ox+(x-g.w.minX)*scale,pz=z=>oy+(z-g.w.minZ)*scale,fmt=x=>Number(x).toFixed(2);
 const e=[],push=s=>e.push(s);push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#14251f"/><g font-family="system-ui, sans-serif">`);
 const step=5;
 for(let z=0;z<g.n-1;z+=step)for(let x=0;x<g.n-1;x+=step){
  const cx=x+2,cz=z+2,h=g.at(cx,cz),n=g.normal(cx,cz),wx=g.w.minX+cx*g.c,wz=g.w.minZ+cz*g.c;
  const lake=Math.hypot(wx-stage.lake.x,wz-stage.lake.z)<=stage.lake.r;
  const wet=lake&&h<stage.waterLevel;
  const base=wet?[44,97,105]:h<stage.waterLevel+.6?[133,128,87]:[70+Math.min(25,h*1.2),104+Math.min(30,h*1.2),61];
  const light=Math.max(.65,Math.min(1.32,.92+n[0]*.48+n[1]*.16-n[2]*.36));
  const rgb=base.map(v=>Math.round(Math.min(255,Math.max(0,v*light))));
  push(`<rect x="${fmt(px(g.w.minX+x*g.c))}" y="${fmt(pz(g.w.minZ+z*g.c))}" width="${fmt(step*g.c*scale+.03)}" height="${fmt(step*g.c*scale+.03)}" fill="rgb(${rgb.join(",")})"/>`);
 }
 push(`<defs><clipPath id="window"><rect x="${ox}" y="${oy}" width="${500*scale}" height="${500*scale}"/></clipPath></defs><g clip-path="url(#window)">`);
 for(const r of stage.riverCenterlines)push(`<polyline points="${r.pts.map(p=>`${fmt(px(p[0]))},${fmt(pz(p[1]))}`).join(" ")}" fill="none" stroke="#6ec4d5" stroke-width="2.2" opacity=".9"/>`);
 for(const a of stage.rocks)push(`<circle cx="${fmt(px(a.x))}" cy="${fmt(pz(a.z))}" r="1.1" fill="#dfd6ac" opacity=".7"/>`);
 for(const a of stage.trees)push(`<circle cx="${fmt(px(a.x))}" cy="${fmt(pz(a.z))}" r="2.1" fill="#123b2b" stroke="#8bbd6e" stroke-width=".5"/>`);
 for(const a of stage.buildings)push(`<circle cx="${fmt(px(a.x))}" cy="${fmt(pz(a.z))}" r="${fmt(Math.max(2,a.r*scale))}" fill="#caa271" stroke="#2c271c" stroke-width=".8"/>`);
 const s=stage.stable;push(`<rect x="${fmt(px(s.x)-s.w*scale/2)}" y="${fmt(pz(s.z)-s.d*scale/2)}" width="${fmt(s.w*scale)}" height="${fmt(s.d*scale)}" fill="#e1bd82" stroke="#392d22" transform="rotate(${fmt(-s.yaw*180/Math.PI)} ${fmt(px(s.x))} ${fmt(pz(s.z))})"/>`);
 for(const q of stage.checkpoints){
  const x=px(q.x),y=pz(q.z);push(`<rect x="${fmt(x-20*scale)}" y="${fmt(y-20*scale)}" width="${40*scale}" height="${40*scale}" stroke="#f6d17b" stroke-width="1.5" fill="none" stroke-dasharray="4 3"/><path d="M${fmt(x)} ${fmt(y)}l${fmt(Math.sin(q.heading)*28)} ${fmt(Math.cos(q.heading)*28)}" stroke="#fff3cb" stroke-width="2"/><circle cx="${fmt(x)}" cy="${fmt(y)}" r="4" fill="#fff3cb" stroke="#17251d"/>`);
 }
 push(`</g><rect x="${ox}" y="${oy}" width="560" height="560" fill="none" stroke="#9daf9b" stroke-width="1.2"/>`);
 push(`<text x="624" y="57" font-size="23" font-weight="700" fill="#e8e7d2">GOLDEN SCENE</text><text x="624" y="81" font-size="13" fill="#b9ccaf">WORLD v2 / seed 42 / 500 × 500 m</text>`);
 let y=132;for(const q of stage.checkpoints){push(`<text x="624" y="${y}" fill="#f6d17b" font-size="17" font-weight="600">${q.id.toUpperCase()}</text><text x="624" y="${y+24}" fill="#e1e5d9" font-size="13">x ${q.x.toFixed(2)} · z ${q.z.toFixed(2)}</text><text x="624" y="${y+43}" fill="#e1e5d9" font-size="13">ground ${q.y.toFixed(2)} m</text>`);y+=91;}
 push(`<text x="624" y="420" fill="#b9ccaf" font-size="14">87 harvest trees · 228 rocks</text><text x="624" y="443" fill="#b9ccaf" font-size="14">14 buildings + stable</text><text x="624" y="466" fill="#b9ccaf" font-size="14">3 river centre lines</text><text x="624" y="510" fill="#f6d17b" font-size="13">Dashed: 40 m review patches</text><text x="624" y="530" fill="#b9ccaf" font-size="12">Water extent is schematic.</text><text x="624" y="550" fill="#b9ccaf" font-size="12">No decorative forest or building meshes.</text>`);
 push(`<path d="M36 620h112" stroke="#e8e7d2" stroke-width="2"/><text x="36" y="640" fill="#e8e7d2" font-size="12">100 m</text><text x="36" y="675" fill="#b9ccaf" font-size="13">Source-derived topographic overview · 10 m shaded cells · not a game screenshot</text></g></svg>`);
 return e.join("\n");
}
