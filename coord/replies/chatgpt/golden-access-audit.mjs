// Review-only deterministic geometry intake for existing Golden Scene, not a runtime gate.
// Pinned source: 3b567db8d43c1075e8ee67fa16443b9759368fbe; shared/world/stables.ts, horse-life.ts, physics/jolt-world.ts,
// godot/scripts/world.gd. No terrain, actual mesh, horse movement or device acceptance.
// Run from repo root: node coord/replies/chatgpt/golden-access-audit.mjs [export.json]
// A negative clearance is a defect witness under the current native cylinder approximation.
// For a future fence-shaped collider, replace this model in the existing WORLD regression,
// not the actual collider with an arbitrary smaller cylinder. Suggestions: preserve open gate,
// validate actual walk and mounted passage in private build; do not repin existing save fixtures.
import { readFileSync } from 'node:fs';
function audit(g) {
  const solid=g.buildings.filter(b=>b.r>0), stable=g.stable, native=solid.find(b=>b.type==="stable");
  const market=solid.find(b=>b.type==="market");
  if(!native||!market||!stable||![stable.x,stable.z,stable.yaw,stable.w,stable.d].every(Number.isFinite)) throw Error("Missing or invalid Golden stable/market");
  const f={x:Math.sin(stable.yaw),z:Math.cos(stable.yaw)};
  const gate={x:stable.x+f.x*(stable.d/2+1.2),z:stable.z+f.z*(stable.d/2+1.2)};
  const gap=(x,z,b)=>Math.hypot(x-b.x,z-b.z)-b.r;
  const others=solid.filter(b=>b!==native);
  const cap=3; // existing STABLE_CAP_DEFAULT at pinned source; not inferred from export
  const stalls=Array.from({length:cap},(_,i)=>{
    const across=(i-(cap-1)/2)*stable.w/cap,back=-stable.d/2+1.7;
    const x=stable.x+f.z*across+f.x*back,z=stable.z-f.x*across+f.z*back;
    return {i,x,z,clearance:gap(x,z,native)};
  });
  const profiles=[.35,.6,1,1.5].map(radius=>{
    // 0.35 m = web Jolt walking capsule; larger values are illustrative clearance probes, not horse sizes.
    const ring=market.r+radius+.1, N=360;
    const samples=Array.from({length:N},(_,i)=>{
      const a=i*2*Math.PI/N,x=market.x+Math.sin(a)*ring,z=market.z+Math.cos(a)*ring;
      return solid.filter(b=>b!==market).every(b=>gap(x,z,b)>=radius);
    });
    let run=0,longest=0;
    for(const free of [...samples,...samples]){run=free?run+1:0;longest=Math.max(longest,Math.min(N,run))}
    return {radius,free:samples.filter(Boolean).length,total:N,longestFreeArcDeg:longest};
  });
  return {gate,gateNativeClearance:gap(gate.x,gate.z,native),gateOtherClearance:Math.min(...others.map(b=>gap(gate.x,gate.z,b))),stalls,profiles};
}
const file = process.argv[2] ?? 'godot/data/golden-v2-s42.json';
console.log(JSON.stringify(audit(JSON.parse(readFileSync(file,'utf8'))),null,2));
