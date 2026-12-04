// Bounded indexed merge cost model; exact attribute payload, not device GPU memory.
function planIndexedBatch(parts,budget=2*1024*1024){
 const fail=reason=>({ok:false,reason});
 if(!Array.isArray(parts)||parts.length<2||parts.length>64||!Number.isSafeInteger(budget)||budget<=0)return fail("invalid");
 let vertices=0,indices=0,sourceBytes=0,stride=0;
 for(const p of parts){
  if(!p||![p.vertices,p.indices,p.stride,p.indexBytes].every(Number.isSafeInteger)||p.vertices<=0||p.indices<0||p.stride<12||p.stride>128||![0,2,4].includes(p.indexBytes)||(p.indices===0)!==(p.indexBytes===0)|| (p.indices||p.vertices)%3!==0)return fail("invalid");
  if(stride&&p.stride!==stride)return fail("attributes");
  stride=p.stride;vertices+=p.vertices;indices+=p.indices||p.vertices;sourceBytes+=p.vertices*stride+p.indices*p.indexBytes;
 }
 if(![vertices,indices,sourceBytes].every(Number.isSafeInteger)||vertices>100000||indices>600000)return fail("geometry-limit");
 const indexBytes=vertices>65535?4:2;
 const skinStride=4*2+4*4;
 const indexedBytes=vertices*(stride+skinStride)+indices*indexBytes;
 const flatBytes=indices*(stride+skinStride);
 const mode=indexedBytes<flatBytes?'indexed':'flat';
 const mergedBytes=Math.min(indexedBytes,flatBytes);
 if(mergedBytes>budget)return fail("budget");
 // Bound simultaneous cloned attributes and output; source geometry remains for rollback.
 const temporaryBytes=mergedBytes*2+indices*4;
 return {ok:true,mode,vertices:mode==='indexed'?vertices:indices,indices:mode==='indexed'?indices:0,triangles:indices/3,indexBytes:mode==='indexed'?indexBytes:0,sourceBytes,mergedBytes,flatBytes,temporaryBytes};
}
function testBatchBudget(){
 let checks=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 const a=planIndexedBatch([{vertices:1000,indices:6000,stride:32,indexBytes:2},{vertices:1000,indices:6000,stride:32,indexBytes:2}]);
 ok(a.ok&&a.vertices===2000&&a.indices===12000&&a.triangles===4000,"index counts");
 ok(a.ok&&a.mergedBytes===136000&&a.flatBytes===672000,"bytes");
 const b=planIndexedBatch([{vertices:60,indices:0,stride:44,indexBytes:0},{vertices:90,indices:0,stride:44,indexBytes:0}]);
 ok(b.ok&&b.mode==="flat"&&b.indices===0&&b.triangles===50&&b.mergedBytes===10200,"flat input");
 ok(!planIndexedBatch([{vertices:60,indices:0,stride:44,indexBytes:0},{vertices:90,indices:0,stride:32,indexBytes:0}]).ok,"mixed layout");
 ok(!planIndexedBatch([{vertices:60,indices:0,stride:44,indexBytes:0},{vertices:90,indices:0,stride:44,indexBytes:0}],100).ok,"budget");
 for(let n=3;n<=1500;n+=3){
  const parts=[{vertices:n,indices:n*6,stride:32,indexBytes:2},{vertices:n*2,indices:0,stride:32,indexBytes:0}];
  const q=planIndexedBatch(parts,1e9);
  ok(q.ok&&q.vertices===n*3&&q.triangles===n*8/3,"mixed topology");
  ok(q.ok&&q.mergedBytes<=q.flatBytes&&q.temporaryBytes>=q.mergedBytes,"memory bound");
  ok(JSON.stringify(q)===JSON.stringify(planIndexedBatch(parts,1e9)),"determinism");
 }
 const big=planIndexedBatch([{vertices:40000,indices:120000,stride:32,indexBytes:2},{vertices:40000,indices:120000,stride:32,indexBytes:2}],1e9);
 ok(big.ok&&big.indexBytes===4,"uint32 boundary");ok(!planIndexedBatch([{vertices:3,indices:4,stride:32,indexBytes:2},{vertices:3,indices:3,stride:32,indexBytes:2}]).ok,"bad triangle count");
 return {checks,sample:a};
}
export {planIndexedBatch,testBatchBudget};
