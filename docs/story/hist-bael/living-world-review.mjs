// HIST-LIVING-WORLD review-only. Source 8ac005b94ca5c30fdf75b1d41b9a546e2ca21d1f; sim a38ec95e0a4cc34269b83cce7a45ad1287820e4d; day 4977bb029b04d18dc140b83cd88668ce20debe56.
// Exact copied source bodies; carryStock extracted from branch. hearthOf stub unused in tests.
// No real council, actual navigation, renderer, save, game or inventory authority tested.
// Legacy cargo overflow can be intentional stock-cap sink; verify owner policy before any change.
const SOLID_R={house:2.3,hall:3.3,well:.9},DRAW_S=3,DRAW_PAUSE_S=2;
function addStock(v,key,amount) {
  if (amount <= 0) return 0;
  const free = Math.max(0, v.stockCap - (v.stock[key] ?? 0));
  const add = Math.min(amount, free);
  if (add <= 0) return 0;
  v.stock[key] += add;
  return add;
}

function carryStock(n,v) {
    const added = addStock(v, n.cargo.resource, n.cargo.amount);
    if (v.project && added > 0) {
      const k = n.cargo.resource;
      v.project.delivered[k] = (v.project.delivered[k] ?? 0) + Math.min(added, n.cargo.amount);
    }
    n.cargo = null;
    n.loads = 0;
    n.taskKind = 'idle';
    n.anim = 'idle';
    v.councilT = Math.min(v.councilT, 0.4);
    return;
}

function isAbed(n) {
  return typeof n.taskTargetId === 'string' && n.taskTargetId.startsWith('day:abed:');
}

function tickDayErrand(n,v,dt) {
  const id = n.taskTargetId;
  if (typeof id !== 'string' || !id.startsWith('day:')) return false;
  const [, kind, place] = id.split(':');
  if (kind === 'abed') {
    n.anim = 'idle';
    return true;
  }
  if (kind === 'sleep') {
    const b = v.buildings.find((x) => x.id === place && x.stage === 'done');
    if (!b || Math.hypot(b.x - n.x, b.z - n.z) > (SOLID_R[b.type] ?? 2.5) + 1.6) {
      n.taskTargetId = null;
      n.anim = 'idle';
      return true;
    }
    n.x = b.x;
    n.z = b.z;
    n.tx = b.x;
    n.tz = b.z;
    n.taskTargetId = `day:abed:${b.id}`;
    n.anim = 'idle';
    return true;
  }
  if (kind === 'eaves') {
    const b = v.buildings.find((x) => x.id === place);
    if (b && (n.workT ?? 0) === 0) {
      n.yaw = Math.atan2(n.x - b.x, n.z - b.z);
      n.workT = -0.01;
    }
    n.anim = 'idle';
    return true;
  }
  if (kind === 'meal' || kind === 'supper') {
    const h = hearthOf(v);
    n.yaw = Math.atan2(h.x - n.x, h.z - n.z);
    n.anim = 'idle';
    return true;
  }
  if (kind === 'water') {
    const well = v.buildings.find((x) => x.id === place);
    if (well) n.yaw = Math.atan2(well.x - n.x, well.z - n.z);
    else if ((n.workT ?? 0) === 0) n.yaw = Math.atan2(n.x - v.center.x, n.z - v.center.z);
    if ((n.workT ?? 0) < 0) {
      n.anim = 'idle';
      n.workT = Math.min(0, (n.workT ?? 0) + dt);
      return true;
    }
    if (!(n.workT && n.workT > 0)) n.workT = DRAW_S;
    n.anim = 'work';
    n.workT -= dt;
    if (n.workT <= 0) n.workT = -DRAW_PAUSE_S;
    return true;
  }
  n.anim = 'idle';
  return true;
}

function hearthOf(v){return v.center;}

function run(){
 const cases=[];const add=(name,pass,diagnostic=false)=>cases.push({name,pass,diagnostic});
 const vill=(stock=0)=>({center:{x:0,z:0},stock:{wood:stock},stockCap:40,councilT:2,project:{delivered:{wood:0}},buildings:[{id:"H",type:"house",stage:"done",x:0,z:0},{id:"W",type:"well",stage:"done",x:4,z:0}]});
 const npc=(target,x=0)=>({x,z:0,tx:x,tz:0,anim:"idle",taskTargetId:target,workT:0,cargo:null});
 let v=vill(),n=npc("day:sleep:H",10);
 add("far sleeper refuses snap",tickDayErrand(n,v,.1)&&n.x===10&&!isAbed(n)&&n.taskTargetId===null);
 n=npc("day:sleep:H",2.75);add("near sleeper enters legacy hidden state",tickDayErrand(n,v,.1)&&n.x===0&&isAbed(n));
 v.buildings=v.buildings.filter(b=>b.id!=="H");add("missing sleeping house remains abed until external decision",tickDayErrand(n,v,.1)&&isAbed(n),true);
 n=npc("day:sleep:H",2);add("missing house before arrival clears target",tickDayErrand(n,v,.1)&&n.taskTargetId===null);
 v=vill();n=npc("day:water:W",4);let work=0,idle=0;for(let i=0;i<10;i++){tickDayErrand(n,v,.5);if(n.anim==="work")work++;else idle++;}
 add("well 3s draw 2s pause",work===6&&idle===4);
 v.buildings=v.buildings.filter(b=>b.id!=="W");n=npc("day:water:W",4);add("stale well target still produces work presentation",tickDayErrand(n,v,.5)&&n.anim==="work",true);
 n=npc(null);add("no errand not handled",tickDayErrand(n,v,.1)===false);
 const stockCases=[];for(const stock of [0,30,36,39,40])for(const qty of [1,4,10]){v=vill(stock);n={cargo:{resource:"wood",amount:qty},loads:1,taskKind:"carry_stock",anim:"walk"};carryStock(n,v);const credited=v.stock.wood-stock,uncredited=qty-credited;stockCases.push({stock,qty,credited,uncredited,pass:credited===Math.min(qty,40-stock)&&v.project.delivered.wood===credited&&n.cargo===null});}
 add("cargo full acceptance",stockCases.find(x=>x.stock===0&&x.qty===10).uncredited===0);
 add("cargo partial acceptance discards remainder",stockCases.find(x=>x.stock===36&&x.qty===10).uncredited===6,true);
 add("full stock drops all carried amount",stockCases.find(x=>x.stock===40&&x.qty===10).uncredited===10,true);
 return {cases,stockCases};
}
const r=run();console.log(JSON.stringify(r,null,2));if(r.cases.some(x=>!x.pass)||r.stockCases.some(x=>!x.pass))process.exitCode=1;
