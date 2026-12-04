// POWER-1 stylized pilot, no runtime imports. Existing recipe ratios; illustrative costs and economic hours.
function industrialPilot(seed,mode,hours=480,fuelPrice=380){
 const recipes=[
 {id:"saw",input:{wood:1},output:"plank",qty:2,energy:3,wage:65,cap:12,price:260,wear:1},
 {id:"mill",input:{fiber:2},output:"flour",qty:2,energy:2,wage:45,cap:12,price:210,wear:1},
 {id:"loom",input:{fiber:4},output:"cloth",qty:1,energy:4,wage:70,cap:8,price:790,wear:1},
 {id:"forge",input:{scrap:2,charcoal:1},output:"ingot",qty:1,energy:6,wage:90,cap:6,price:1650,wear:2}];
 const prices={wood:300,fiber:130,scrap:420,charcoal:380,repair_kit:900};
 const goods=["wood","fiber","scrap","charcoal","repair_kit","plank","flour","cloth","ingot"];
 const inv=Object.fromEntries(goods.map(g=>[g,0])),source={...inv},used={...inv};
 const cash={firm:350000,households:500000,supplier:50000,treasury:150000};
 const initial=Object.values(cash).reduce((s,n)=>s+n,0);
 const cond=Object.fromEntries(recipes.map(r=>[r.id,100]));
 let rng=seed>>>0;const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 const stats={hours,produced:0,sold:0,unmet:0,energyUsed:0,waterAvailable:0,waterUsed:0,fuelUnits:0,fuelEnergy:0,repair:0,blockedPower:0,blockedMargin:0,blockedCash:0,blockedMaintenance:0,wages:0,fees:0,capital:0,purchases:0,revenue:0};
 const check=(v,m)=>{if(!v)throw Error(m)};
 function transfer(a,b,n){check(Number.isSafeInteger(n)&&n>=0&&cash[a]>=n,"unfunded transfer");cash[a]-=n;cash[b]+=n}
 function buy(g,n){const cost=prices[g]*n;if(cash.firm<cost)return false;transfer("firm","supplier",cost);inv[g]+=n;source[g]+=n;stats.purchases+=cost;return true}
 function consume(g,n){check(inv[g]>=n,"insufficient goods");inv[g]-=n;used[g]+=n}
 const capital=mode==="manual"?0:mode==="water"?80000:110000;
 transfer("firm","supplier",capital);stats.capital=capital;
 let totalDemand=0;
 for(let h=0;h<hours;h++){
  const dry=mode==="drought"&&h>=120&&h<240;
  // Conditional renewable energy per economic hour. Mechanical work units, not kWh.
  const water=mode==="manual"?0:Math.floor((dry?10:70)*(0.75+rand()*.5));
  let remainingWater=water,remainingFuel=0,manual=mode==="manual"?24:0;stats.waterAvailable+=water;
  const needs=recipes.map(r=>({r,want:Math.floor((r.id==="saw"||r.id==="mill"?14:5)*(.7+rand()*.6)),price:mode==="crash"&&h>=180&&h<300?Math.floor(r.price*.65):r.price}));
  // At most one paid household order budget shared across all stations, no double counting.
  // Rotate priorities each hour to avoid permanently starving a lower priority station.
  for(let j=0;j<needs.length;j++){
   const {r,want,price}=needs[(j+h)%needs.length];totalDemand+=want;
   let demand=want;
   for(let batch=0;batch<r.cap&&demand>=r.qty;batch++){
    const gross=r.qty*price,fee=Math.ceil(gross*.01),raw=Object.entries(r.input).reduce((s,[g,n])=>s+prices[g]*n,0);
    const wage=mode==="manual"?r.wage*2:r.wage;
    const maintenanceCost=Math.ceil(r.wear*prices.repair_kit/60);
    const renewable=remainingWater+manual+remainingFuel,short=Math.max(0,r.energy-renewable);
    const fuelNeeded=Math.ceil(short/12);
    const fuelCost=fuelNeeded*fuelPrice;
    if(short>0&&["manual","water"].includes(mode)){stats.blockedPower++;break}
    if(gross-fee-raw-wage-maintenanceCost-fuelCost<=0){stats.blockedMargin++;break}
    if(cash.households<gross){stats.blockedCash++;break}
    const repair=cond[r.id]<r.wear?1:0;
    const reserve=raw+wage+fuelCost+repair*prices.repair_kit;
    if(cash.firm<reserve){stats.blockedCash++;break}
    // All checks precede mutations; fuel units purchased/burned only on actual committed batches.
    if(repair){check(buy("repair_kit",1),"repair funding");consume("repair_kit",1);cond[r.id]=Math.min(100,cond[r.id]+60);stats.repair++}
    for(const [g,n] of Object.entries(r.input)){check(buy(g,n),"input funding");consume(g,n)}
    if(fuelNeeded){transfer("firm","supplier",fuelCost);stats.purchases+=fuelCost;inv.charcoal+=fuelNeeded;source.charcoal+=fuelNeeded;consume("charcoal",fuelNeeded);remainingFuel+=fuelNeeded*12;stats.fuelUnits+=fuelNeeded;stats.fuelEnergy+=fuelNeeded*12}
    let e=r.energy;const w=Math.min(e,remainingWater);remainingWater-=w;e-=w;stats.waterUsed+=w;
    const m=Math.min(e,manual);manual-=m;e-=m;check(remainingFuel>=e,"power overdraw");remainingFuel-=e;stats.energyUsed+=r.energy;
    cond[r.id]-=r.wear;transfer("firm","households",wage);stats.wages+=wage;
    inv[r.output]+=r.qty;source[r.output]+=r.qty;stats.produced+=r.qty;
    // Immediate funded purchase is a simplifying pilot assumption, not a real exchange or transport.
    transfer("households","firm",gross-fee);transfer("households","treasury",fee);stats.fees+=fee;stats.revenue+=gross-fee;
    consume(r.output,r.qty);stats.sold+=r.qty;demand-=r.qty;
   }
   stats.unmet+=demand;
  }
  // Explicit circulation: supplier-owned local households receive supplier operating distributions;
  // public service wages funded from treasury. No issue/burn of currency.
  const distribution=Math.floor(Math.max(0,cash.supplier-50000)*.65);transfer("supplier","households",distribution);
  const service=Math.min(300,Math.max(0,cash.treasury-10000));transfer("treasury","households",service);
  // Owner household takes only cash above a working reserve, recorded separately from operating margin.
  const owner=Math.floor(Math.max(0,cash.firm-350000)*.25);transfer("firm","households",owner);
  stats.ownerDraw=(stats.ownerDraw||0)+owner;
  check(Object.values(cash).every(n=>n>=0&&Number.isSafeInteger(n)),"cash");
  check(Object.values(cash).reduce((s,n)=>s+n,0)===initial,"money conservation");
  for(const g of goods)check(inv[g]===source[g]-used[g]&&inv[g]>=0,"goods "+g);
  check(Object.values(cond).every(n=>n>=0&&n<=100),"wear");
  check(remainingWater>=0&&remainingFuel>=0&&manual>=0,"energy");
 }
 return{seed,mode,...stats,totalDemand,fill:stats.sold/totalDemand,operatingMargin:stats.revenue-stats.purchases-stats.wages,netAfterCapital:stats.revenue-stats.purchases-stats.wages-capital,cash,condition:cond};
}
function runPowerTests(){
 const modes=["manual","water","hybrid","drought","crash"],rows=modes.flatMap(mode=>[1,2,3,4,5].map(seed=>industrialPilot(seed,mode)));
 for(const x of rows){if(x.produced!==x.sold||x.sold+x.unmet!==x.totalDemand||x.waterUsed>x.waterAvailable||x.energyUsed>x.waterAvailable+x.fuelEnergy+(x.mode==="manual"?24*x.hours:0))throw Error("aggregate invariant");if(x.mode==="manual"||x.mode==="water"){if(x.fuelUnits!==0)throw Error("unexpected fuel")}}
 if(JSON.stringify(industrialPilot(2,"hybrid",20))!==JSON.stringify(industrialPilot(2,"hybrid",20)))throw Error("nondeterministic");
 return rows;
}


function fuelSensitivity(){const rows=[];for(const fuelPrice of [80,160,380])for(const mode of ["hybrid","drought"])for(let seed=1;seed<=5;seed++)rows.push({...industrialPilot(seed,mode,480,fuelPrice),fuelPrice});if(!rows.some(x=>x.fuelUnits>0))throw Error("fuel path never exercised");for(const x of rows)if(x.energyUsed>x.waterAvailable+x.fuelEnergy||x.waterUsed>x.waterAvailable)throw Error("energy invariant");return rows;}
export {industrialPilot,runPowerTests,fuelSensitivity};
