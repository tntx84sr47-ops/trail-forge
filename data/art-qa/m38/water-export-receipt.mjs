// Exact serialized baseline comparison, independent of a self-consistent manifest.
export const WATER_BUNDLE_NAMES=Object.freeze(['golden-water-staging.gltf','lake-water-mask.rg8','rivers-water-mask.rg8','manifest.json','native-payload.json']);
const validHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const validSize=n=>Number.isSafeInteger(n)&&n>0&&n<=16000000;
const inventory=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===[...WATER_BUNDLE_NAMES].sort().join(',');
export function compareWaterReceipt(actual,baseline,expectedPins){
 if(!baseline||baseline.schema!==1||JSON.stringify(baseline.pins)!==JSON.stringify(expectedPins)||!inventory(baseline.hashes)||!inventory(actual))throw Error('invalid baseline or receipt inventory');
 const mismatches=[];
 for(const path of WATER_BUNDLE_NAMES){
  const a=actual[path],b=baseline.hashes[path];
  if(!a||!b||!validSize(a.bytes)||!validSize(b.bytes)||!validHash(a.sha256)||!validHash(b.sha256))throw Error('invalid receipt row '+path);
  if(a.bytes!==b.bytes||a.sha256!==b.sha256)mismatches.push({path,expected:{bytes:b.bytes,sha256:b.sha256},actual:{bytes:a.bytes,sha256:a.sha256}});
 }
 return {status:mismatches.length?'MISMATCH':'MATCH',files:WATER_BUNDLE_NAMES.length,mismatches};
}
