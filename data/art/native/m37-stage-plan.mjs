/** Pure staging plan: exact allowlisted source/destination families, no file writes. */
const srcPattern=/^data\/art\/(?:native\/m37-[a-z0-9-]+\.(?:gd|json)|native\/(?:test_m37_native|m37_capture|m37_calibration)\.gd|cinematic-lighting-v1\.json)$/;
const dstPattern=/^(?:scripts\/m37-[a-z0-9-]+\.gd|tests\/(?:test_m37_native|m37_capture|m37_calibration)\.gd|tests\/m37-native-parity\.json|data\/(?:m37-calibration-v1|cinematic-lighting-v1)\.json)$/;
export function stagePlan(manifest){
 if(manifest?.schema!==1||!Array.isArray(manifest.nativeFiles)||!manifest.nativeFiles.length||manifest.nativeFiles.length>64)throw Error('Invalid native manifest');
 const src=new Set(),dst=new Set();
 return manifest.nativeFiles.map(f=>{
  if(typeof f?.source!=='string'||typeof f?.destination!=='string'||!srcPattern.test(f.source)||!dstPattern.test(f.destination))throw Error('Path outside M37 staging allowlist');
  const name=f.source.split('/').at(-1);
  if(f.destination.split('/').at(-1)!==name)throw Error('Staging basename mismatch');
  if(src.has(f.source)||dst.has(f.destination))throw Error('Duplicate staged path');
  src.add(f.source);dst.add(f.destination);
  return {source:f.source,destination:'godot/'+f.destination};
 });
}
