// HIST-NAVAL review only: copied normalized source bodies; not a live command or game test.
// Main e75b91150c041b63a62f116a532a0cfe050bf615; boats.ts c3c49d8736ecac2acc3106208e5168d41284b1d9; docks.ts e16c08e2bd6f37a209c021d564b0a4ce2b0a2a9d.
// boardBranch isolates boatBoard; wrapper/toast/fixtures are synthetic. No real ferry/authorization checks invoked.
// Diagnostic passes mean reproduced behavior, not approved semantics or confirmed reachable exploit.
const BOAT={"boardM":11},FERRY={"waitSec":25,"speed":3.5};
function boardable(state) {
  const p = state.player.position;
  const me = state.activeId;
  let best = null;
  let bd = BOAT.boardM;
  for (const b of state.boats ?? []) {
    if (b.rower === 'npc') continue;
    const free = b.owner === me ? !b.rower : !b.passenger || !b.rower;
    if (!free) continue;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (d <= bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}

function boatOf(state,pid=state.activeId) {
  return state.boats?.find((b) => b.rower === pid || b.passenger === pid || !!b.riders?.includes(pid));
}

function boardBranch(state,cmd,events) {
  const me=state.activeId,p=state.player.position,toast=key=>events.push(key);
    if (boatOf(state) || state.player.mounted) return false;
    const b = cmd.boat ? state.boats?.find((q) => q.id === cmd.boat && Math.hypot(q.x - p.x, q.z - p.z) <= BOAT.boardM) : boardable(state);
    if (!b) {
      toast('toast.boat_none');
      return false;
    }
    if (b.owner === me && !b.rower) b.rower = me;
    else if (!b.passenger) b.passenger = me;
    else if (!b.rower && b.owner !== me) {
      toast('toast.boat_owner_rows');
      return false;
    } else return false;
    toast(b.rower === me ? 'toast.boat_row' : 'toast.boat_seat');
    return true;
}

function ferryAt(pp,t) {
  const [A, B] = pp;
  const d = Math.hypot(B.moor.x - A.moor.x, B.moor.z - A.moor.z);
  const cross = d / FERRY.speed;
  const cycle = 2 * (FERRY.waitSec + cross);
  let k = ((t % cycle) + cycle) % cycle;
  const yawAB = Math.atan2(B.moor.x - A.moor.x, B.moor.z - A.moor.z);
  if (k < FERRY.waitSec) return { ...A.moor, yaw: yawAB, at: 'lakeside', next: FERRY.waitSec - k };
  k -= FERRY.waitSec;
  if (k < cross) {
    const f = k / cross;
    return { x: A.moor.x + (B.moor.x - A.moor.x) * f, z: A.moor.z + (B.moor.z - A.moor.z) * f, yaw: yawAB, at: null, next: cross - k };
  }
  k -= cross;
  if (k < FERRY.waitSec) return { ...B.moor, yaw: yawAB + Math.PI, at: 'landing', next: FERRY.waitSec - k };
  k -= FERRY.waitSec;
  const f = k / cross;
  return { x: B.moor.x + (A.moor.x - B.moor.x) * f, z: B.moor.z + (A.moor.z - B.moor.z) * f, yaw: yawAB + Math.PI, at: null, next: cross - k };
}

function ferryEta(pp,t,id) {
  const [A, B] = pp;
  const cross = Math.hypot(B.moor.x - A.moor.x, B.moor.z - A.moor.z) / FERRY.speed;
  const cycle = 2 * (FERRY.waitSec + cross);
  const k = ((t % cycle) + cycle) % cycle;
  const start = id === 'lakeside' ? 0 : FERRY.waitSec + cross;
  const d = (((start - k) % cycle) + cycle) % cycle;
  return d > cycle - FERRY.waitSec ? 0 : d;
}

function run(){
 const cases=[];const add=(name,pass,diagnostic=false)=>cases.push({name,pass,diagnostic});
 const fresh=(owner="other",rower=null,passenger=null,distance=0)=>({activeId:"hero",player:{position:{x:0,z:0},mounted:false},coins:10,boats:[{id:"boat-1",owner,rower,passenger,x:distance,z:0,yaw:0}]});
 let s=fresh("hero");add("owner boards",boardBranch(s,{},[])&&s.boats[0].rower==="hero");
 s=fresh();add("guest takes passenger seat",boardBranch(s,{},[])&&s.boats[0].passenger==="hero");
 s=fresh("other","other","guest");let before=JSON.stringify(s);add("full boat denied",!boardBranch(s,{},[])&&JSON.stringify(s)===before);
 s=fresh("hero",null,null,11);add("exact reach",boardBranch(s,{boat:"boat-1"},[]));
 s=fresh("hero",null,null,11.01);add("outside reach denied",!boardBranch(s,{boat:"boat-1"},[]));
 s=fresh("hero");s.player.mounted=true;add("mounted denied",!boardBranch(s,{},[]));
 s=fresh("hero","hero");add("duplicate seat denied",!boardBranch(s,{},[]));
 s=fresh("other",null,"guest");add("boardable false-positive: nonowner and occupied passenger",boardable(s)?.id==="boat-1"&&!boardBranch(s,{},[]),true);
 s=fresh("village:lakeside","npc");add("automatic selector excludes ferry",boardable(s)===null&&!boardBranch(s,{},[]));
 const pp=[{id:"lakeside",moor:{x:0,z:0}},{id:"landing",moor:{x:140,z:0}}];
 const A=ferryAt(pp,0),depart=ferryAt(pp,25),arrive=ferryAt(pp,65),back=ferryAt(pp,90),loop=ferryAt(pp,130);
 add("schedule phase boundaries",A.at==="lakeside"&&depart.at===null&&arrive.at==="landing"&&back.at===null&&loop.at==="lakeside");
 add("eta at both waiting windows",ferryEta(pp,10,"lakeside")===0&&ferryEta(pp,80,"landing")===0);
 // Deliberately synthetic explicit ferry reference: the copied branch lacks the automatic selector's NPC exclusion.
 s=fresh("village:lakeside","npc");s.boats[0].riders=[];s.boats[0].boardedAt={};add("explicit boat ID bypasses ferry selector",boardBranch(s,{boat:"boat-1"},[])&&s.coins===10&&s.boats[0].passenger==="hero"&&s.boats[0].riders.length===0,true);
 let total=0,pass=0;
 for(const length of [70,105,140,175,210,350,700]) {
  const pi=[{id:"lakeside",moor:{x:0,z:0}},{id:"landing",moor:{x:length,z:0}}];const cycle=2*(FERRY.waitSec+length/FERRY.speed);
  for(let i=0;i<=1000;i++){const t=(i/1000)*cycle,pos=ferryAt(pi,t),next=ferryAt(pi,t+cycle);const a=ferryEta(pi,t,"lakeside"),b=ferryEta(pi,t,"landing");total++;if(Number.isFinite(pos.x)&&pos.x>=-1e-8&&pos.x<=length+1e-8&&pos.next>=-1e-8&&Math.abs(pos.x-next.x)<1e-7&&a>=0&&a<=cycle&&b>=0&&b<=cycle)pass++;}
 }
 return {cases,total,pass};
}
const result=run();for(const c of result.cases)console.log(JSON.stringify(c));console.log(result.cases.filter(x=>x.pass).length+"/"+result.cases.length+" expected outcomes; "+result.pass+"/"+result.total+" timetable samples");
if(result.cases.some(x=>!x.pass)||result.total!==result.pass)process.exitCode=1;
