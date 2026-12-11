// HIST-ARCHITECTURE review only. Normalized source body copies from a48e1d31b2ab5c5a9eca9057f8cd6f4a1dc086ae.
// building.ts 70a8488c2ded48c618571aadf9537c4bf26c6b9e, rights.ts 81c5ea9b6f956c84a217da280b076085a9a2aee6. No engine, collision, placement authorization or structural physics executed.
// Diagnostics intentionally reproduce behavior on synthetic fixtures, not proof of live reachability.
const NEEDS_SUPPORT=new Set(["wall","door","window","roof","stairs"]),CARRIES_SUPPORT=new Set(["foundation","wall","door","window"]),SUPPORT_REACH=2.3,SUPPORT_REACH_Y=2.8;
function isPlayerBuilt(b) {
  return !b.native && !b.villageBuildingType && !b.stage;
}

function near(a,b) {
  return Math.hypot(a.x - b.x, a.z - b.z) <= SUPPORT_REACH && Math.abs(a.y - b.y) <= SUPPORT_REACH_Y;
}

function supportedSet(builds) {
  const ok = new Set();
  const queue = [];
  for (const b of builds) {
    if (NEEDS_SUPPORT.has(b.id) && isPlayerBuilt(b)) continue;
    ok.add(b.uid);
    if (CARRIES_SUPPORT.has(b.id)) queue.push(b);
  }
  while (queue.length) {
    const cur = queue.pop();
    for (const b of builds) {
      if (ok.has(b.uid) || !NEEDS_SUPPORT.has(b.id) || !near(cur, b)) continue;
      ok.add(b.uid);
      if (CARRIES_SUPPORT.has(b.id)) queue.push(b);
    }
  }
  return ok;
}

function placementSupported(builds,id,x,y,z) {
  if (!NEEDS_SUPPORT.has(id)) return true;
  const ok = supportedSet(builds);
  const probe = { x, y, z };
  return builds.some((b) => ok.has(b.uid) && (CARRIES_SUPPORT.has(b.id) || id === 'roof') && near(b, probe));
}

function unsupported(builds) {
  const ok = supportedSet(builds);
  return builds.filter((b) => !ok.has(b.uid));
}

function applyBuildingDamage(b,amount,familyMode,floor=10) {
  if (b.landmark && familyMode) return 0;
  const before = b.hp;
  b.hp = Math.max(floor, b.hp - Math.max(0, amount));
  return before - b.hp;
}
function run(){
 const cases=[];const add=(name,pass,diagnostic=false)=>cases.push({name,pass,diagnostic});
 const piece=(uid,id,x=0,y=0,z=0,extra={})=>({uid,id,x,y,z,mat:"wood",...extra});
 const f=piece("f","foundation"),w=piece("w","wall",2),roof=piece("r","roof",4),crate=piece("c","crate");
 add("foundation supported",supportedSet([f]).has("f"));
 add("chain to foundation",[...supportedSet([f,w,roof])].length===3);
 add("unsupported chain without foundation",unsupported([w,roof]).length===2);
 add("chain order independent",supportedSet([roof,w,f]).size===3);
 add("wall range boundary",placementSupported([f],"wall",2.3,0,0));
 add("wall outside range",!placementSupported([f],"wall",2.3001,0,0));
 add("vertical boundary",placementSupported([f],"wall",0,2.8,0));
 add("vertical outside",!placementSupported([f],"wall",0,2.8001,0));
 add("crate cannot support wall",!placementSupported([crate],"wall",2,0,0));
 const rr=piece("r","roof",2);
 add("roof allowed on adjacent crate, then unsupported",placementSupported([crate],"roof",2,0,0)&&unsupported([crate,rr]).some(x=>x.uid==="r"),true);
 const r1=piece("r1","roof",2),r2=piece("r2","roof",4);
 add("roof extension accepted by placement but unsupported",placementSupported([f,r1],"roof",4,0,0)&&unsupported([f,r1,r2]).some(x=>x.uid==="r2"),true);
 add("native foundation chain retained",supportedSet([piece("nf","foundation",0,0,0,{native:true}),w]).size===2);
 let b={hp:100,landmark:true};add("landmark Family no damage",applyBuildingDamage(b,25,true)===0&&b.hp===100);
 b={hp:100};add("ordinary damage",applyBuildingDamage(b,25,false)===25&&b.hp===75);
 b={hp:12};add("floor prevents below10",applyBuildingDamage(b,25,false)===2&&b.hp===10);
 b={hp:5};add("below floor zero damage increases hp",applyBuildingDamage(b,0,false)===-5&&b.hp===10,true);
 // Source-copy support consistency sweep on synthetic layout, not structural engineering.
 let total=0,pass=0,mismatch=0;
 for(const id of ["foundation","crate","wall","door","window","roof","stairs"])for(let k=0;k<=40;k++){
  const x=k/10,builds=[f,piece("candidate",id,2)],probe=piece("new","roof",x+2);
  const accepted=placementSupported(builds,"roof",probe.x,0,0),stable=!unsupported([...builds,probe]).some(v=>v.uid==="new");
  if(accepted&&!stable)mismatch++;
  total++;if(typeof accepted==="boolean"&&typeof stable==="boolean"&&(!stable||accepted))pass++;
 }
 return {cases,total,pass,mismatch};
}
const result=run();for(const x of result.cases)console.log(JSON.stringify(x));console.log(JSON.stringify({samples:result.total,passed:result.pass,acceptedThenUnsupported:result.mismatch}));if(result.cases.some(x=>!x.pass)||result.total!==result.pass)process.exitCode=1;
