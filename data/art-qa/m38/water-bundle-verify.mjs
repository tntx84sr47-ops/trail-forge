// Compare the entire staging bundle, not just the glTF row used by the native converter.
export function verifyWaterBundle({manifest,files,payload,expectedPins,sha256,decode,guardedNativePayload}){
 const need=(v,m)=>{if(!v)throw Error(m);};
 const names=['golden-water-staging.gltf','lake-water-mask.rg8','rivers-water-mask.rg8'];
 need(manifest?.schema===1&&manifest.reviewOnly===true&&manifest.nativeAcceptance===false,'manifest scope');
 need(manifest.pins?.revision===expectedPins.revision&&JSON.stringify(manifest.pins.files)===JSON.stringify(expectedPins.files),'world pins');
 need(Array.isArray(manifest.outputs)&&manifest.outputs.length===3&&new Set(manifest.outputs.map(v=>v.path)).size===3,'output inventory');
 for(const name of names){
  const rows=manifest.outputs.filter(v=>v.path===name);need(rows.length===1,'missing '+name);
  const row=rows[0],bytes=files[name];need(bytes instanceof Uint8Array&&bytes.length===row.bytes&&sha256(bytes)===row.sha256,'digest '+name);
 }
 const doc=JSON.parse(decode(files[names[0]])),reference=guardedNativePayload(doc);
 need(payload.schema===reference.schema&&payload.reviewOnly===true&&payload.coordinateSpace===reference.coordinateSpace,'payload identity');
 need(JSON.stringify(payload.surfaces)===JSON.stringify(reference.surfaces),'payload channel identity');
 need(payload.source?.gltfSHA256===manifest.outputs.find(v=>v.path===names[0]).sha256&&JSON.stringify(payload.source.pins)===JSON.stringify(expectedPins),'payload provenance');
 const result={};
 for(const kind of ['lake','rivers']){
  const m=reference.surfaces[kind],n=m.positions.length/3,rg=files[kind+'-water-mask.rg8'],s=manifest.stats[kind];
  need(rg.length===2*n&&s.vertices===n&&s.rg8Bytes===2*n&&s.glTFMaskBytes===4*n&&s.floatMaskBytes===8*n,'mask layout '+kind);
  for(let i=0;i<n;i++)need(rg[i*2]===m.masks[i*4]&&rg[i*2+1]===m.masks[i*4+1]&&m.masks[i*4+2]===0&&m.masks[i*4+3]===0,'mask mismatch '+kind+' '+i);
  result[kind]={vertices:n,triangles:m.indices.length/3,rg8Bytes:rg.length};
 }
 return result;
}
