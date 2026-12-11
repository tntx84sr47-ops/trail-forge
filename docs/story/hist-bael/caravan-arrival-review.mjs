// HIST-WORLD-LIFE / caravan arrival review. Source main 69b874b2316c5b54d492aa8951734229ed056d58; shared/villages/sim.ts blob a38ec95e0a4cc34269b83cce7a45ad1287820e4d.
// Source-extracted movement, capacity and relation behavior; fixture-only, no game API or terrain.
const STOCK_KEYS=['wood','stone','fiber','food','hide','tools','goods','coins'];
const pushEvent=(v,t,kind,textRu,textEn)=>v.events.push({t,kind,textRu,textEn});
function addStock(v,key,amount) {
  if (amount <= 0) return 0;
  const free = Math.max(0, v.stockCap - (v.stock[key] ?? 0));
  const add = Math.min(amount, free);
  if (add <= 0) return 0;
  v.stock[key] += add;
  return add;
}
function tickCaravans(state,ctx,dt) {
  for (const c of state.caravans) {
    const to = state.villages.find((v) => v.id === c.toId);
    const from = state.villages.find((v) => v.id === c.fromId);
    if (!to || !from) {
      c.progress = 1;
      continue;
    }
    const dx = to.center.x - c.x;
    const dz = to.center.z - c.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 3) {
      // deliver
      for (const k of STOCK_KEYS) {
        const amt = c.cargo[k] ?? 0;
        if (amt) addStock(to, k, amt);
      }
      to.relations[from.id] = Math.min(100, (to.relations[from.id] ?? 0) + 8);
      from.relations[to.id] = Math.min(100, (from.relations[to.id] ?? 0) + 8);
      pushEvent(to, ctx.simTime, 'caravan', `Караван из ${from.name.ru} прибыл`, `Caravan from ${from.name.en} arrived`);
      ctx.toast('toast.village_caravan', { from: from.name.ru, to: to.name.ru });
      c.progress = 1;
    } else {
      c.yaw = Math.atan2(dx, dz);
      const spd = c.horse ? 3.2 : 2.2;
      c.x += Math.sin(c.yaw) * spd * dt;
      c.z += Math.cos(c.yaw) * spd * dt;
      c.progress = Math.min(0.99, c.progress + dt * 0.01);
    }
  }
  state.caravans = state.caravans.filter((c) => c.progress < 1);
}

function candidateTick(state,ctx,dt) {
  for (const c of state.caravans) {
    const to = state.villages.find((v) => v.id === c.toId);
    const from = state.villages.find((v) => v.id === c.fromId);
    if (!to || !from) {
      c.progress = 1;
      continue;
    }
    const dx = to.center.x - c.x;
    const dz = to.center.z - c.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 3) {
      // deliver
      for (const k of STOCK_KEYS) {
        const amt = c.cargo[k] ?? 0;
        if (amt) addStock(to, k, amt);
      }
      to.relations[from.id] = Math.min(100, (to.relations[from.id] ?? 0) + 8);
      from.relations[to.id] = Math.min(100, (from.relations[to.id] ?? 0) + 8);
      pushEvent(to, ctx.simTime, 'caravan', `Караван из ${from.name.ru} прибыл`, `Caravan from ${from.name.en} arrived`);
      ctx.toast('toast.village_caravan', { from: from.name.ru, to: to.name.ru });
      c.progress = 1;
    } else {
      c.yaw = Math.atan2(dx, dz);
      const spd = c.horse ? 3.2 : 2.2;
      const travel = Math.min(dist, spd * dt);
      c.x += dx / dist * travel;
      c.z += dz / dist * travel;
      c.progress = Math.min(0.99, c.progress + dt * 0.01);
    }
  }
  state.caravans = state.caravans.filter((c) => c.progress < 1);
}

const ctx={simTime:0,toast:()=>{}};
function fixture(distance,horse=true,stock=0,cap=40){
 const v=(id,x,food)=>({id,center:{x,z:0},stock:{food},stockCap:cap,relations:{},events:[],name:{ru:id,en:id}});
 return {villages:[v('a',distance,20),v('b',0,stock)],caravans:[{fromId:'a',toId:'b',x:distance,z:0,cargo:{food:10},progress:0,horse}]};
}
function simulate(fn,d,horse,dt,stock=0,cap=40){const s=fixture(d,horse,stock,cap);let ticks=0;while(s.caravans.length&&ticks<5000){fn(s,ctx,dt);ticks++;}return {arrived:!s.caravans.length,ticks,food:s.villages[1].stock.food,relation:s.villages[1].relations.a??0,events:s.villages[1].events.length};}
let cases=0,fail=0,legacyStuck=0;const byStep={};let samples=[];
for(const horse of [false,true])for(const dt of [0.05,0.1,0.5,1,2])for(let i=1;i<=400;i++){
 const d=i/10;const a=simulate(tickCaravans,d,horse,dt),b=simulate(candidateTick,d,horse,dt);
 cases++;if(!b.arrived||b.food!==10||b.relation!==8||b.events!==1)fail++;
 const k=(horse?'horse':'foot')+'@'+dt;byStep[k]??={cases:0,legacyStuck:0};byStep[k].cases++;
 if(!a.arrived){legacyStuck++;byStep[k].legacyStuck++;if(samples.length<8)samples.push({d,horse,dt});}
}
const overflow=[];for(let stock=0;stock<=40;stock++){const a=simulate(tickCaravans,2,true,2,stock);const accepted=a.food-stock;overflow.push({stock,accepted,unaccounted:10-accepted,relation:a.relation});if(accepted!==Math.min(10,40-stock))fail++;}
const direct=simulate(tickCaravans,3.2,true,2),fixed=simulate(candidateTick,3.2,true,2);
const result={cases,fail,legacyStuck,byStep,samples,direct,fixed,overflowCases:overflow.length,overflowLossCases:overflow.filter(x=>x.unaccounted>0).length,fullWarehouse:overflow.at(-1)};
console.log(JSON.stringify(result,null,2));if(fail&&typeof process!=='undefined')process.exitCode=1;
