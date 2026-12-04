// SUPPLY-1: timed funded supply-chain reference only; no game runtime imports.
function supplyPilot(seed,mode,hours=600,options={}){
 const G=["wood","fiber","stone","scrap","plank","flour","charcoal","cloth","bread","hammer","ingot","bandage"];
 const base={wood:100,fiber:75,stone:110,scrap:140,plank:110,flour:100,charcoal:145,cloth:400,bread:260,hammer:580,ingot:590,bandage:290};
 const defs=[
 ["forester","forest",null,{wood:14}],["novice","forest",null,{wood:6}],["farmer","meadow",null,{fiber:32}],["miner","ridge",null,{stone:12,scrap:12}],
 ["sawmill","forest",{wood:1},{plank:2}],["kiln","forest",{wood:2},{charcoal:2}],["mill","meadow",{fiber:2},{flour:2}],["weaver","meadow",{fiber:4},{cloth:1}],
 ["bakery","lake",{flour:2},{bread:1}],["toolshop","ridge",{plank:2,stone:2},{hammer:1}],["smelter","ridge",{scrap:2,charcoal:1},{ingot:1}],["clinic","coast",{cloth:1},{bandage:2}]];
 if(options.localBakeries){defs.push(["bakery-meadow","meadow",{flour:2},{bread:1}],["bakery-forest","forest",{flour:2},{bread:1}],["bakery-coast","coast",{flour:2},{bread:1}]);}
 const regions=["forest","meadow","ridge","lake","coast"]; const route={forest:{meadow:2,ridge:2,lake:2,coast:4},meadow:{forest:2,ridge:3,lake:2,coast:3},ridge:{forest:2,meadow:3,lake:3,coast:5},lake:{forest:2,meadow:2,ridge:3,coast:2},coast:{forest:4,meadow:3,ridge:5,lake:2}};
 const zero=()=>Object.fromEntries(G.map(g=>[g,0]));
 const actors=defs.map(([id,region,input,output])=>({id,region,input,output,cash:options.localBakeries?Math.floor(360000/defs.length):30000,stock:zero(),sales:0,wages:0,expenses:0,paidRaw:0}));
 const customers=regions.map(region=>({id:"hh-"+region,region,cash:70000,stock:zero()}));
 const all=[...actors,...customers],source=zero(),used=zero(),shipments=[],settled=new Set();
 let rng=seed>>>0;const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 let treasury=30000,escrow=0,seq=0,freight=0,fees=0,orders=0,deliveries=0,delayHours=0,unmet=0,needTotal=0,served=0,noviceIncome=0,noviceQty=0,blocked=0,tradeCash=0,routeUsed=0;
 const initial=all.reduce((s,a)=>s+a.cash,0)+treasury;const demandBy=zero(),servedBy=zero();
 const check=(v,m)=>{if(!v)throw Error(m)};
 const hh=region=>customers.find(x=>x.region===region);
 const add=(a,g,n)=>{a.stock[g]+=n;source[g]+=n};
 const take=(a,g,n)=>{check(a.stock[g]>=n,"stock");a.stock[g]-=n;used[g]+=n};
 const transfer=(a,b,n)=>{check(Number.isSafeInteger(n)&&n>=0&&a.cash>=n,"funds");a.cash-=n;b.cash+=n};
 const incoming=(a,g)=>shipments.reduce((s,x)=>s+(!x.done&&x.buyer===a&&x.g===g?x.qty:0),0);
 function settle(x,h){
  if(x.done||settled.has(x.id))return false;
  check(h>=x.arrive&&escrow>=x.total,"settlement");
  escrow-=x.total;x.seller.cash+=x.goodsCost;x.seller.sales+=x.goodsCost;hh(x.buyer.region).cash+=x.shipping;treasury+=x.fee;x.buyer.stock[x.g]+=x.qty;
  x.done=true;settled.add(x.id);deliveries++;freight+=x.shipping;fees+=x.fee;tradeCash+=x.goodsCost;
  if(x.seller.id==="novice"){noviceIncome+=x.goodsCost;noviceQty+=x.qty}
  return true
 }
 function procure(buyer,g,want,h){
  let left=Math.max(0,want-buyer.stock[g]-incoming(buyer,g));
  if(!left)return;
  const offers=actors.filter(a=>a!==buyer&&a.stock[g]>0&&Object.hasOwn(a.output,g)).map(a=>{
    const local=a.region===buyer.region,travel=local?1:route[a.region][buyer.region];
    const unit=Math.max(Math.ceil(base[g]*.75),Math.min(Math.ceil(base[g]*1.4),Math.round(base[g]*(1.15-a.stock[g]/150))));
    const shipping=local?0:travel*4;
    return {a,unit,shipping,travel,price:unit+shipping+Math.ceil(unit*.01)}
  }).sort((a,b)=>a.price-b.price||a.a.id.localeCompare(b.a.id));
  for(const o of offers){
   if(!left)break;const cap=o.a.region===buyer.region?40:Math.max(0,(options.freightCap??(mode==="slow-freight"?18:48))-routeUsed);
   const qty=Math.min(left,o.a.stock[g],cap,Math.floor(buyer.cash/o.price));
   if(!qty)continue;
   const goodsCost=o.unit*qty,shipping=o.shipping*qty,fee=Math.ceil(o.unit*.01)*qty,total=goodsCost+shipping+fee;
   const disrupted=mode==="road-closure"&&h>=180&&h<300&&o.a.region!==buyer.region;
   const extra=disrupted?6:mode==="slow-freight"&&o.a.region!==buyer.region?3:0;
   buyer.cash-=total;escrow+=total;o.a.stock[g]-=qty;
   const x={id:++seq,buyer,seller:o.a,g,qty,goodsCost,shipping,fee,total,arrive:h+o.travel+extra,done:false};
   shipments.push(x);orders++;if(o.a.region!==buyer.region)routeUsed+=qty;delayHours+=extra*qty;left-=qty;
   if(buyer.input)buyer.expenses+=total;
  }
 }
 for(let h=0;h<hours;h++){
  routeUsed=0;
  for(const x of shipments)if(!x.done&&x.arrive<=h){check(settle(x,h),"first settlement");check(!settle(x,h),"duplicate settlement")}
  // Independent gatherers extract only up to storage and local source caps.
  for(const a of actors.filter(x=>!x.input)){
   for(const [g,cap] of Object.entries(a.output)){
    const outage=mode==="forest-shock"&&h>=180&&h<300&&a.region==="forest"&&a.id!=="novice";
    const n=Math.max(0,Math.min(Math.floor(cap*(options.rawMult?.[g]??1)*(outage?.25:1)*(.8+rand()*.4)),40-a.stock[g]));
    const cost=n*Math.ceil(base[g]*.35);
    if(n&&a.cash>=cost){transfer(a,hh(a.region),cost);a.wages+=cost;add(a,g,n)}
   }
  }
  // Production uses actual delivered input, finite labor and output space. Stock targets bound overproduction.
  for(const a of actors.filter(x=>x.input)){
   const [g,qty]=Object.entries(a.output)[0];
   const target=mode==="oversupply"?60:24,capacity=options.capacity?.[a.id]??(mode==="oversupply"?12:6);
   const wage=Math.ceil(base[g]*qty*.16);
   const inputCost=Object.entries(a.input).reduce((s,[k,n])=>s+base[k]*n,0);
   if(base[g]*qty<=inputCost+wage){blocked++;continue}
   for(let i=0;i<capacity&&a.stock[g]+qty<=target;i++){
    if(a.cash<wage||Object.entries(a.input).some(([k,n])=>a.stock[k]<n)){blocked++;break}
    for(const [k,n] of Object.entries(a.input))take(a,k,n);
    transfer(a,hh(a.region),wage);a.wages+=wage;add(a,g,qty)
   }
   for(const [k,n] of Object.entries(a.input))procure(a,k,n*(options.inputBuffer??(mode==="oversupply"?16:10)),h)
  }
  // Actual household demand and cash, not unlimited NPC bids.
  const needs=options.durableDemand?[["bread",4],["hammer",h%12===0?1:0],["ingot",h%6===0?1:0],["bandage",h%3===0?1:0]]:[["bread",4],["hammer",1],["ingot",1],["bandage",3]];
  for(const c of customers){
   for(const [g,n0] of needs){
    const n=n0===0?0:Math.max(1,Math.round(n0*(.8+rand()*.4)));needTotal+=n;const q=Math.min(n,c.stock[g]);take(c,g,q);served+=q;unmet+=n-q;demandBy[g]+=n;servedBy[g]+=q;
    procure(c,g,Math.max(n,options.durableDemand?(g==="bread"?4:1):0)*(options.houseBuffer??3),h)
   }
  }
  // Local ownership assumptions, no forced dividend policy for players.
  for(const a of actors){
   const payout=Math.floor(Math.max(0,a.cash-(options.localBakeries?Math.floor(360000/defs.length):30000))*.65);
   if(payout)transfer(a,hh(a.region),payout);
  }
  for(const c of customers){const publicPay=Math.min(120,Math.max(0,treasury-10000));treasury-=publicPay;c.cash+=publicPay}
  check(all.every(a=>a.cash>=0&&Number.isSafeInteger(a.cash))&&treasury>=0&&escrow>=0,"negative cash");
  check(all.reduce((s,a)=>s+a.cash,0)+treasury+escrow===initial,"currency conservation");
  for(const g of G){const transit=shipments.reduce((s,x)=>s+(!x.done&&x.g===g?x.qty:0),0);check(all.reduce((s,a)=>s+a.stock[g],0)+transit===source[g]-used[g],"goods "+g)}
  check(escrow===shipments.reduce((s,x)=>s+(!x.done?x.total:0),0),"escrow balance");
  check(settled.size===deliveries,"once");
 }
 return {seed,mode,hours,demandBy,servedBy,served,unmet,needTotal,fill:served/needTotal,orders,deliveries,open:orders-deliveries,escrow,freight,fees,noviceIncome,noviceQty,delayHours,blocked,tradeCash,inventory:actors.reduce((s,a)=>s+Object.values(a.stock).reduce((v,n)=>v+n,0),0),rawSource:source,actors:actors.map(a=>({id:a.id,sales:a.sales,wages:a.wages,expenses:a.expenses,cash:a.cash}))}
}
function testSupply(){
 const modes=["baseline","road-closure","forest-shock","slow-freight","oversupply"],rows=modes.flatMap(mode=>[1,2,3,4,5].map(seed=>supplyPilot(seed,mode)));
 for(const x of rows)if(x.served+x.unmet!==x.needTotal||x.deliveries+x.open!==x.orders||x.noviceIncome<=0||x.noviceQty<=0)throw Error("aggregate");
 if(JSON.stringify(supplyPilot(1,"baseline",40))!==JSON.stringify(supplyPilot(1,"baseline",40)))throw Error("determinism");
 return rows
}


function supplySensitivity(){const config=[{"name":"freight96","freightCap":96},{"name":"buffer","inputBuffer":20,"houseBuffer":6},{"name":"both","freightCap":96,"inputBuffer":20,"houseBuffer":6},{"name":"durable","durableDemand":true},{"name":"durable+both","durableDemand":true,"freightCap":96,"inputBuffer":20,"houseBuffer":6}];return config.flatMap(o=>[1,2,3,4,5].map(seed=>({...supplyPilot(seed,"baseline",600,o),case:o.name})));}




function foodCapacitySensitivity(){const config=[{"name":"durable-control","durableDemand":true,"freightCap":96,"inputBuffer":20,"houseBuffer":6},{"name":"bakery-only","durableDemand":true,"freightCap":96,"inputBuffer":20,"houseBuffer":6,"capacity":{"bakery":24}},{"name":"full-chain","durableDemand":true,"freightCap":96,"inputBuffer":20,"houseBuffer":6,"capacity":{"bakery":24,"mill":28,"weaver":10},"rawMult":{"fiber":2}},{"name":"distributed","durableDemand":true,"freightCap":96,"inputBuffer":20,"houseBuffer":6,"localBakeries":true,"capacity":{"mill":28,"weaver":10},"rawMult":{"fiber":2}}];return config.flatMap(o=>[1,2,3,4,5].map(seed=>({...supplyPilot(seed,"baseline",600,o),case:o.name})));}
export {supplyPilot,testSupply,supplySensitivity,foodCapacitySensitivity};
