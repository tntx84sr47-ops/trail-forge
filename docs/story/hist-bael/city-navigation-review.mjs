// HIST-CITY review-only. Normalized source copies; no runtime, navigation or actual placement tests.
// Main 51d173745130c42940a974d854f64e86194be6f5; village-day 4977bb029b04d18dc140b83cd88668ce20debe56; village sim a38ec95e0a4cc34269b83cce7a45ad1287820e4d; solids 011a0c87f66c4aa6c49810bacedcf0a03140c026.
// Synthetic residents and deterministic RNG. Diagnostic PASS means observed behavior reproduced.
function idHash(id,salt) {
  let h = (0x811c9dc5 ^ salt) >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}
const done=(v,type)=>v.buildings.filter(b=>b.type===type&&b.stage==='done');
function homeOf(n,v) {
  const houses = done(v, 'house');
  if (houses.length) return houses[Math.floor(idHash(n.id, 11) * houses.length)];
  return done(v, 'hall')[0] ?? null;
}
function findSite(v,_type,heightAt,rng) {
  for (let attempt = 0; attempt < 24; attempt++) {
    const ang = rng.next() * Math.PI * 2;
    const r = 5 + rng.next() * Math.max(6, v.radius * 0.55);
    const x = v.center.x + Math.cos(ang) * r;
    const z = v.center.z + Math.sin(ang) * r;
    const y = heightAt(x, z);
    if (y < 0.6) continue;
    let overlap = false;
    for (const b of v.buildings) {
      if (Math.hypot(b.x - x, b.z - z) < 3.2) {
        overlap = true;
        break;
      }
    }
    if (overlap) continue;
    return { x, z, rot: Math.floor(rng.next() * 4) * (Math.PI / 2) };
  }
  return null;
}
function run(){
 const cases=[];const check=(name,pass,diagnostic=false)=>cases.push({name,pass,diagnostic});
 const houses=[{id:"H1",type:"house",stage:"done"},{id:"H2",type:"house",stage:"done"}],hall={id:"hall",type:"hall",stage:"done"},v={buildings:[...houses,hall]};
 const ids=Array.from({length:1000},(_,i)=>({id:"n"+i}));
 const before=ids.map(n=>homeOf(n,v)?.id);
 const after=ids.map(n=>homeOf(n,{buildings:[...v.buildings,{id:"H3",type:"house",stage:"done"}]})?.id);
 const changed=before.filter((id,i)=>id!==after[i]).length;
 check("home deterministic unchanged layout",ids.every((n,i)=>homeOf(n,v)?.id===before[i]));
 check("new completed house redistributes residents",changed>0,true);
 check("house order changes assignments",ids.every((n,i)=>homeOf(n,{buildings:[houses[1],houses[0],hall]})?.id!==before[i]),true);
 check("unfinished house not selected",ids.every((n,i)=>homeOf(n,{buildings:[...v.buildings,{id:"H3",type:"house",stage:"roof"}]})?.id===before[i]));
 check("hall fallback",homeOf(ids[0],{buildings:[hall]})?.id==="hall");
 check("no shelter fallback null",homeOf(ids[0],{buildings:[]})===null);
 const rng=()=>({next:()=>0});
 const layout={center:{x:0,z:0},radius:24,buildings:[{id:"old",type:"hall",x:1.5,z:0}]};
 const p=findSite(layout,"house",()=>1,rng());
 check("site accepted despite footprint overlap",p?.x===5&&Math.hypot(p.x-1.5,p.z)<2.3+3.3,true);
 check("site rejected when centre too close",findSite({...layout,buildings:[{x:2,z:0}] },"house",()=>1,rng())===null);
 check("water-ish site rejected",findSite({...layout,buildings:[]},"house",()=>.59,rng())===null);
 check("no size-dependent proposal",JSON.stringify(findSite(layout,"house",()=>1,rng()))===JSON.stringify(findSite(layout,"hall",()=>1,rng())),true);
 return {cases,changed,total:ids.length};
}
const result=run();console.log(JSON.stringify(result,null,2));if(result.cases.some(x=>!x.pass))process.exitCode=1;
