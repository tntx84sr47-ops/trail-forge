// ECONOMY-3 v2: bounded closed-money circulation and prepaid civic projects.
// Run node docs/world/economy3-circulation-reference.mjs. No runtime imports.
// Fixed prices, pooled local household/firm accounts, instant imports; not a market equilibrium model.
// Prices, yields, taxes, water and repair items are proposals. Installed materials are tracked.
function circulationPilot(seed,mode,days=240){
 const R=["lake","forest","meadow","ridge","coast"],G=["wood","stone","fiber","scrap","charcoal","flour","bread","water","plank","brick","ingot","cloth","repair"];
 const prices={wood:300,stone:320,fiber:130,scrap:420,charcoal:380,flour:170,bread:450,water:100,plank:230,brick:420,ingot:1600,cloth:650,repair:1000};
 const recipes=[["charcoal",2,{wood:2}],["flour",2,{fiber:2}],["bread",1,{flour:2}],["plank",2,{wood:1}],["brick",2,{stone:2}],["ingot",1,{scrap:2,charcoal:1}],["cloth",1,{fiber:4}],["repair",1,{scrap:1,cloth:1}]];
 const reqs={waterworks:{stone:100,brick:80,plank:40,ingot:12},road:{stone:200,brick:60,plank:40,ingot:5},bridge:{stone:160,plank:160,ingot:32},research:{cloth:80,ingot:30,plank:40,repair:12},maintenance:{plank:16,brick:12,repair:4}};
 let rng=seed>>>0;const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 const empty=()=>Object.fromEntries(G.map(g=>[g,0])),sum=a=>Object.values(a).reduce((s,n)=>s+n,0);
 const regions=R.map((id,i)=>({id,pop:20+4*i,hh:60000,firm:150000,treasury:250000,projectCash:0,stock:empty(),installed:empty(),project:null,assets:0,waterCap:0,roadCap:0,damage:0}));
 const money=()=>regions.reduce((n,x)=>n+x.hh+x.firm+x.treasury+x.projectCash,0),initial=money(),flow=empty(),used=empty();
 let tax=0,publicSpend=0,projectUnits=0,finished=0,requested=0,served=0,essentialRequested=0,essentialServed=0,blockedWages=0,freight=0,wages=0,publicWage=0,daysLow=0,shockDays=0,dividends=0,stormRepairs=0;
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 function change(x,g,n,kind){x.stock[g]+=n;check(x.stock[g]>=0,"stock negative");if(kind==="source")flow[g]+=n;else if(kind==="use")used[g]-=n}
 function payWage(x,amount){if(x.firm<amount){blockedWages++;return false}x.firm-=amount;x.hh+=amount;wages+=amount;return true}
 function buy(buyer,account,g,want,install=false){
  let got=0;const candidates=[buyer,...regions.filter(x=>x!==buyer).sort((a,b)=>b.stock[g]-a.stock[g]||a.id.localeCompare(b.id))];
  for(const seller of candidates){if(got>=want)break;const p=prices[g],t=Math.ceil(p*.05),ship=seller===buyer?0:Math.max(5,Math.ceil(p*(buyer.roadCap>0?.03:.08))),cost=p+t+ship;
   const q=Math.min(want-got,seller.stock[g],Math.floor(buyer[account]/cost));if(q<=0)continue;
   buyer[account]-=q*cost;seller.firm+=q*p;buyer.treasury+=q*t;buyer.hh+=q*ship;tax+=q*t;freight+=q*ship;
   if(install){change(seller,g,-q,"move");buyer.installed[g]+=q;publicSpend+=q*cost}else change(seller,g,-q,"use");got+=q;
  }return got
 }
 function startProject(x,d){
  if(mode==="no-project"||x.project)return;
  const id=x.assets===0?"waterworks":x.assets===1?"road":x.assets===2?"bridge":x.assets===3?"research":"maintenance";
  if(id==="maintenance"?d%30!==0:d%12!==0)return;
  const req=reqs[id],budget=Object.entries(req).reduce((s,[g,n])=>s+n*(prices[g]+Math.ceil(prices[g]*.05)+Math.max(5,Math.ceil(prices[g]*.08))),0)+2000;
  if(x.treasury<budget+20000)return;
  x.treasury-=budget;x.projectCash=budget;x.project={id,left:{...req}};
 }
 const needs=x=>({bread:x.pop,water:x.pop*2,wood:Math.ceil(x.pop*.15),cloth:Math.ceil(x.pop*.1),repair:Math.ceil(x.pop*.05)});
 for(let d=0;d<days;d++){
  for(const x of regions){
   const shock=mode==="storm"&&d>=70&&d<85&&["coast","lake"].includes(x.id);if(shock)shockDays++;if(shock&&d===70)x.damage++;
   const service=Math.max(0,Math.min(1200,x.pop*25+x.assets*100,x.treasury-10000));x.treasury-=service;x.hh+=service;publicWage+=service;
   startProject(x,d);
   const n=needs(x),target={wood:n.wood+28,stone:18,fiber:x.pop*2+n.cloth*4+16,scrap:12,charcoal:10,flour:x.pop*2,bread:n.bread,water:n.water,plank:10,brick:10,ingot:4,cloth:n.cloth+4,repair:n.repair};
   if(x.project)for(const [g,q] of Object.entries(x.project.left)){target[g]+=Math.min(q,24);if(g==="plank")target.wood+=Math.ceil(Math.min(q,24)/2);if(g==="brick")target.stone+=Math.min(q,24);if(g==="ingot"){target.scrap+=Math.min(q,12)*2;target.charcoal+=Math.min(q,12)}}
   if(mode==="oversupply")for(const g of ["plank","brick","ingot"])target[g]*=3;
   const base={wood:35,stone:35,fiber:120,scrap:28,water:100},prof={lake:"fiber",forest:"wood",meadow:"fiber",ridge:"stone",coast:"water"}[x.id];
   for(const g of Object.keys(base)){
    const cap=Math.floor(base[g]*(g===prof?1.6:1)*(shock?.5:1)*(g==="water"&&x.waterCap?1.4:1)*(0.9+rand()*.2));
    const q=Math.max(0,Math.min(cap,Math.ceil(target[g]*1.5-x.stock[g])));
    if(q&&payWage(x,q*Math.ceil(prices[g]*.55)))change(x,g,q,"source");
   }
   for(const [g,q,inputs] of recipes){
    const batches=Math.max(0,Math.floor(Math.min((target[g]*1.5-x.stock[g])/q,...Object.entries(inputs).map(([i,n])=>x.stock[i]/n),g==="bread"||g==="flour"?x.pop*2:32)));
    if(!batches)continue;const labor=Math.max(12,Math.ceil((prices[g]*q-Object.entries(inputs).reduce((s,[i,n])=>s+prices[i]*n,0))*.65));
    if(payWage(x,batches*labor)){for(const [i,n] of Object.entries(inputs))change(x,i,-batches*n,"use");change(x,g,batches*q,"source")}
   }
   // Local household-owned firms return surplus cash to owners, not an NPC universal grant.
   // Partial-ownership sensitivity: only 20% returned, rest stays in firm cash.
   const fraction=mode==="concentrated"?.2:mode==="no-dividend"?0:.85;
   const payout=Math.floor(Math.max(0,x.firm-75000)*fraction);x.firm-=payout;x.hh+=payout;dividends+=payout;
  }
  let todayNeed=0,todayGot=0;
  for(const x of regions){
   for(const [g,n] of Object.entries(needs(x))){requested+=n;const got=buy(x,"hh",g,n);served+=got;if(g==="bread"||g==="water"){essentialRequested+=n;essentialServed+=got;todayNeed+=n;todayGot+=got}}
   if(x.project){
    for(const [g,n] of Object.entries(x.project.left)){if(n){const q=buy(x,"projectCash",g,Math.min(20,n),true);x.project.left[g]-=q;projectUnits+=q}}
    if(sum(x.project.left)===0&&x.projectCash>=2000){x.projectCash-=2000;x.hh+=2000;publicWage+=2000;publicSpend+=2000;finished++;if(x.project.id!=="maintenance"){x.assets++;if(x.project.id==="waterworks")x.waterCap++;if(x.project.id==="road"||x.project.id==="bridge")x.roadCap++}x.treasury+=x.projectCash;x.projectCash=0;x.project=null}
   }
   if(x.damage&&x.treasury>=5000&&x.stock.brick>=8&&x.stock.plank>=8){x.treasury-=5000;x.hh+=5000;publicWage+=5000;change(x,"brick",-8,"move");change(x,"plank",-8,"move");x.installed.brick+=8;x.installed.plank+=8;x.damage--;stormRepairs++}
  }
  if(todayGot<todayNeed*.9)daysLow++;
  check(regions.every(x=>x.hh>=0&&x.firm>=0&&x.treasury>=0&&x.projectCash>=0),"negative cash");
  check(money()===initial,"money not conserved");
  for(const g of G)check(regions.reduce((s,x)=>s+x.stock[g]+x.installed[g],0)===flow[g]-used[g],"goods not conserved "+g);
 }
 return {seed,mode,days,essentialFill:essentialServed/essentialRequested,allFill:served/requested,finished,projectUnits,publicSpend,publicWage,wages,dividends,freight,tax,daysLow,blockedWages,shockDays,stormRepairs,householdCash:regions.reduce((s,x)=>s+x.hh,0),firmCash:regions.reduce((s,x)=>s+x.firm,0),treasuryCash:regions.reduce((s,x)=>s+x.treasury+x.projectCash,0),stockValue:regions.reduce((s,x)=>s+G.reduce((n,g)=>n+x.stock[g]*prices[g],0),0)}
}
const modes=["baseline","no-project","oversupply","storm","concentrated","no-dividend"];const rows=modes.flatMap(m=>[1,2,3,4,5].map(s=>circulationPilot(s,m)));console.log(JSON.stringify(rows,null,2));
export {circulationPilot};
