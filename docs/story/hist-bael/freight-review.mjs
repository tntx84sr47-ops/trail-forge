// HIST-LOGISTICS review-only. Source 5e33e153c14c3f1d7ebac395516ee84c47327bf1; freight blob 38a3d6809fad8ad90c700bd31577716938eb7bf3.
// Actual source bodies copied to JS; TS types/assertions stripped. All collaborators below are mocks.
// PASS means expected diagnostic behavior reproduced, not a gameplay test or an authorization check.
// cart-only/split/reach discrepancy and deadline ordering need actual UI/engine proof.
// Run with node docs/story/hist-bael/freight-review.mjs.
const CART_REACH=6;
function cartNear(state) {
  const c = state.cart;
  if (!c) return null;
  const p = state.player.position;
  return Math.hypot(c.x - p.x, c.z - p.z) <= CART_REACH ? c : null;
}

function frView(state, pid, villageId) {
  const f = state.market?.fr;
  const jobs = f?.jobs ?? [];
  const a = acct(state, pid);
  const row = (j) => ({
    id: j.id,
    from: j.from,
    dest: j.dest,
    item: j.item,
    qty: j.qty,
    pay: j.pay,
    col: j.col,
    taken: j.hauler !== undefined,
    left: j.hauler !== undefined ? Math.max(0, Math.round((j.due ?? 0) - state.simTime)) : Math.max(0, Math.round(j.exp - state.simTime)),
    mine: j.by === pid,
    forMe: j.to === pid,
  });
  return {
    offers: jobs.filter((j) => j.from === villageId && j.hauler === undefined).map((j) => ({ ...row(j), canTake: j.by !== pid && (j.to === undefined || j.to === pid) && (a?.coins ?? 0) >= j.col })),
    carrying: jobs.filter((j) => j.hauler === pid).map((j) => ({ ...row(j), canDeliver: j.dest === villageId && plainQty(a?.inventory ?? [], j.item) >= j.qty })),
    posted: jobs.filter((j) => j.by === pid).map(row),
  };
}

function frDeliver(state, env, cmd) {
  const pid = state.activeId;
  const f = ensureFr(state);
  const j = f.jobs.find((x) => x.id === cmd.id);
  if (!j || j.hauler !== pid) return 'bad';
  if (!near(state, j.dest)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  // E11b: the load may be in the bag, on the cart next to the hauler, or split between them (bag first)
  const cart = cartNear(state);
  const inBag = plainQty(state.inventory, j.item);
  const onCart = cart?.cargo?.[j.item] ?? 0;
  if (inBag + onCart < j.qty) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  const fromBag = Math.min(inBag, j.qty);
  if (fromBag > 0 && !takePlain(state.inventory, j.item, fromBag)) return 'need';
  if (j.qty > fromBag) {
    const left = (cart.cargo[j.item] ?? 0) - (j.qty - fromBag);
    if (left > 0) cart.cargo[j.item] = left;
    else delete cart.cargo[j.item];
  }
  claimTx(state, cmd.txId);
  woBoxPut(state, j.by, j.dest, j.item, j.qty);
  courierDelivered(state, env, pid, j.from, j.dest, j.qty, !!cart && j.qty > fromBag); // ==== LEAD ==== G-8b (cart bonus only when the cart really carried part of it)
  state.coins += j.esc;
  toast(env, 'toast.fr_paid', { coins: j.pay }, pid);
  toast(env, 'toast.fr_done', { n: j.qty, item: j.item }, j.by);
  j.esc = 0;
  f.jobs.splice(f.jobs.indexOf(j), 1);
  return 'ok';
}

function payTo(state,pid,v,n) {
  if (n <= 0) return;
  const a = acct(state, pid);
  if (a) a.coins += n;
  else woBoxPut(state, pid, v, 'coins', n);
}

function closeOpen(state,f,j) {
  payTo(state, j.by, j.from, j.esc);
  if (j.goods > 0) woBoxPut(state, j.by, j.from, j.item, j.goods);
  j.esc = 0;
  j.goods = 0;
  f.jobs.splice(f.jobs.indexOf(j), 1);
}

function tickFreight(state,env) {
  const f = state.market?.fr;
  if (!f?.jobs.length) return;
  for (const j of [...f.jobs]) {
    if (j.hauler === undefined) {
      if (state.simTime < j.exp) continue;
      closeOpen(state, f, j);
      toast(env, 'toast.fr_expired', { item: j.item }, j.by);
    } else if (state.simTime >= (j.due ?? Infinity)) {
      payTo(state, j.by, j.dest, j.esc);
      toast(env, 'toast.fr_late', { item: j.item, coins: j.col }, j.by);
      toast(env, 'toast.fr_late_hauler', { item: j.item, coins: j.col }, j.hauler);
      j.esc = 0;
      f.jobs.splice(f.jobs.indexOf(j), 1);
    }
  }
}

function acct(s,id){return id===s.activeId?s:s.accounts[id];}

function plainQty(inv,item){return inv.filter(x=>x.id===item&&x.g===undefined&&x.uid===undefined&&x.dur===undefined).reduce((a,x)=>a+x.qty,0);}

function takePlain(inv,item,n){if(plainQty(inv,item)<n)return false;for(const x of inv){if(x.id!==item||x.g!==undefined||x.uid!==undefined||x.dur!==undefined)continue;const k=Math.min(x.qty,n);x.qty-=k;n-=k;}return true;}

function ensureFr(s){return s.market.fr;}

function near(s,v){return s.at===v;}

function txSeen(s,id){return s.seen.includes(id);}

function claimTx(s,id){s.seen.push(id);return true;}

function woBoxPut(s,p,v,i,n){const key=[p,v,i].join("/");s.box[key]=(s.box[key]??0)+n;}

function courierDelivered(s,e,p,from,to,n,cart){e.courier.push({p,from,to,n,cart});}

function toast(e,k,args,pid){e.events.push({k,args,pid});}

function fixture({bag=0,cart=10,distance=0,at="B",now=100,open=false}={}){
 return {activeId:"hauler",player:{position:{x:0,z:0}},coins:80,accounts:{poster:{coins:70}},inventory:bag?[{id:"wood",qty:bag}]:[],cart:{x:distance,z:0,cargo:{wood:cart}},at,simTime:now,seen:[],box:{},market:{fr:{jobs:[{id:"F1",by:"poster",from:"A",dest:"B",item:"wood",qty:10,pay:30,col:20,esc:open?30:50,goods:open?10:0,hauler:open?undefined:"hauler",exp:200,due:200}]}}};
}

function totals(s){return {coins:s.coins+s.accounts.poster.coins+s.market.fr.jobs.reduce((a,j)=>a+j.esc,0),goods:plainQty(s.inventory,"wood")+(s.cart.cargo.wood??0)+(s.box["poster/A/wood"]??0)+(s.box["poster/B/wood"]??0)+s.market.fr.jobs.reduce((a,j)=>a+j.goods,0)};}

function run(){
 const cases=[];const env=()=>({events:[],courier:[]});
 for(const row of [{name:"bag",bag:10,cart:0,expectView:true,result:"ok"},{name:"cart only",bag:0,cart:10,expectView:false,result:"ok"},{name:"split cargo",bag:4,cart:6,expectView:false,result:"ok"},{name:"far cart",bag:4,cart:6,distance:6.01,expectView:false,result:"need"},{name:"at cart reach",bag:0,cart:10,distance:6,expectView:false,result:"ok"},{name:"short cargo",bag:4,cart:5,expectView:false,result:"need"},{name:"wrong village",bag:10,cart:0,at:"A",expectView:false,result:"far"}]){
  const s=fixture(row),e=env(),pre=totals(s),v=frView(s,"hauler",row.at??"B").carrying[0].canDeliver,before=JSON.stringify(s),out=frDeliver(s,e,{id:"F1",txId:"tx1"});
  const conserved=JSON.stringify(pre)===JSON.stringify(totals(s));
  const correct=out==="ok"?s.coins===130&&s.box["poster/B/wood"]===10&&s.market.fr.jobs.length===0&&e.courier.length===1&&e.courier[0].cart===(row.bag<10):JSON.stringify(s)===before;
  cases.push({name:row.name,view:v,command:out,discrepancy:!v&&out==="ok",pass:v===row.expectView&&out===row.result&&conserved&&correct});
  if(out==="ok"){const snapshot=JSON.stringify(s);cases.push({name:row.name+" replay",pass:frDeliver(s,e,{id:"F1",txId:"tx1"})==="bad"&&JSON.stringify(s)===snapshot});}
 }
 for(const row of [{name:"open before expiry",open:true,now:199,closed:false},{name:"open expires",open:true,now:200,closed:true},{name:"taken before due",now:199,closed:false},{name:"taken deadline",now:200,closed:true}]){
  const s=fixture({...row,bag:0,cart:row.open?0:10}),e=env(),pre=totals(s);tickFreight(s,e);const after=JSON.stringify(s);tickFreight(s,e);
  const pass=(s.market.fr.jobs.length===0)===row.closed&&JSON.stringify(pre)===JSON.stringify(totals(s))&&JSON.stringify(s)===after&&(!row.closed||(row.open?s.accounts.poster.coins===100&&s.box["poster/A/wood"]===10:s.accounts.poster.coins===120&&s.cart.cargo.wood===10));
  cases.push({name:row.name,pass});
 }
 // Deadline ordering: direct delivery body has no due check; expiration tick first rejects. Actual engine ordering untested.
 const direct=fixture({now:200}),ticked=fixture({now:200});const directOut=frDeliver(direct,env(),{id:"F1",txId:"deadline"});tickFreight(ticked,env());const tickOut=frDeliver(ticked,env(),{id:"F1",txId:"deadline"});
 cases.push({name:"deadline ordering diagnostic",directOut,tickOut,pass:directOut==="ok"&&tickOut==="bad"});
 return cases;
}
const results=run();
for(const row of results)console.log(JSON.stringify(row));
console.log(results.filter(x=>x.pass).length+"/"+results.length+" expected diagnostic outcomes");
if(results.some(x=>!x.pass))process.exitCode=1;
