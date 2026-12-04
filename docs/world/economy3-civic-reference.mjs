// ECONOMY-3 civic demand pilot — independent stylized fixed-price model, not game runtime.
// Run node docs/world/economy3-civic-reference.mjs. Prices/caps/clock illustrative.
// Money conserved incl public treasury. Raw extraction/recipe transforms/consumption logged.
// No actual order book or timed transport; one pooled firm per region; not a production-ready escrow.
function civicPilot(seed,mode,days=240){
 const R=["lake","forest","meadow","ridge","coast"],G=["wood","stone","fiber","scrap","charcoal","flour","bread","water","plank","brick","ingot","cloth","repair"];
 const prices={wood:300,stone:320,fiber:130,scrap:420,charcoal:380,flour:170,bread:450,water:100,plank:230,brick:420,ingot:1600,cloth:650,repair:1000};
 const recipes=[["charcoal",2,{wood:2}],["flour",2,{fiber:2}],["bread",1,{flour:2}],["plank",2,{wood:1}],["brick",2,{stone:2}],["ingot",1,{scrap:2,charcoal:1}],["cloth",1,{fiber:4}],["repair",1,{scrap:1,cloth:1}]];
 let rng=seed>>>0;const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 const sum=a=>Object.values(a).reduce((s,n)=>s+n,0),empty=()=>Object.fromEntries(G.map(g=>[g,0]));
 const regions=R.map((id,i)=>({id,pop:20+4*i,hh:60000,firm:150000,treasury:60000,stock:empty(),project:null,assets:0,waterCap:0,roadCap:0,damage:0}));
 const initial=regions.reduce((n,x)=>n+x.hh+x.firm+x.treasury,0),flow=empty(),used=empty();
 let totalTax=0,publicSpend=0,projectUnits=0,finished=0,requested=0,served=0,essentialRequested=0,essentialServed=0,blockedWages=0,freight=0,wages=0,publicWage=0,daysLow=0,shockDays=0;
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 function change(x,g,n,kind){x.stock[g]+=n;check(x.stock[g]>=0,"stock negative");if(kind==="source")flow[g]+=n;else if(kind==="use")used[g]-=n}
 function payWage(x,amount){if(x.firm<amount){blockedWages++;return false}x.firm-=amount;x.hh+=amount;wages+=amount;return true}
 function buy(buyer,account,g,want){
  let got=0;const candidates=[buyer,...regions.filter(x=>x!==buyer).sort((a,b)=>b.stock[g]-a.stock[g]||a.id.localeCompare(b.id))];
  for(const seller of candidates){if(got>=want)break;const p=prices[g],tax=Math.ceil(p*.02),shipping=seller===buyer?0:Math.max(5,Math.ceil(p*(buyer.roadCap>0?.03:.08)));const cost=p+tax+shipping;
   const q=Math.min(want-got,seller.stock[g],Math.floor(buyer[account]/cost));if(q<=0)continue;
   buyer[account]-=q*cost;seller.firm+=q*p;buyer.treasury+=q*tax;buyer.hh+=q*shipping;totalTax+=q*tax;freight+=q*shipping;
   change(seller,g,-q,"use");got+=q;if(account==="treasury")publicSpend+=q*cost;
  }return got
 }
 function targetProject(x,d){
  if(mode==="no-project")return null;
  if(x.project)return x.project;
  const id=x.assets===0?"waterworks":x.assets===1?"road":x.assets===2?"bridge":x.assets===3?"research":"maintenance";
  if(id==="maintenance"&&d%30!==0)return null;
  if(id!=="maintenance"&&d%12!==0)return null;
  const req={waterworks:{stone:100,brick:80,plank:40,ingot:12},road:{stone:200,brick:60,plank:40,ingot:5},bridge:{stone:160,plank:160,ingot:32},research:{cloth:80,ingot:30,plank:40,repair:12},maintenance:{plank:16,brick:12,repair:4}}[id];
  const budget=Object.entries(req).reduce((s,[g,n])=>s+n*(prices[g]+Math.ceil(prices[g]*.02)+Math.ceil(prices[g]*.08)),0)+2000;
  // Public budget is committed upfront; no unfunded demand or repeated free subsidy.
  if(x.treasury<budget+10000)return null;
  return x.project={id,left:{...req},budget};
 }
 for(let d=0;d<days;d++){
  for(const x of regions){
   const shock=mode==="storm"&&d>=70&&d<85&&["coast","lake"].includes(x.id);if(shock)shockDays++;
   if(shock&&d===70)x.damage+=1;
   // Explicit public service wages (water/road operators, schools, etc.); only funded payroll.
   const service=Math.min(x.treasury,Math.max(0,Math.min(1200,x.pop*25+x.assets*100)),Math.max(0,x.treasury-10000));
   x.treasury-=service;x.hh+=service;publicWage+=service;
   targetProject(x,d);
   const needs={bread:x.pop,water:x.pop*2,wood:Math.ceil(x.pop*.15),cloth:Math.ceil(x.pop*.1),repair:Math.ceil(x.pop*.05)};
   const target={wood:needs.wood+18,stone:14,fiber:x.pop+12,scrap:8,charcoal:8,flour:x.pop*2,bread:needs.bread,water:needs.water,plank:10,brick:10,ingot:4,cloth:needs.cloth+3,repair:needs.repair};
   if(x.project)for(const [g,n] of Object.entries(x.project.left))target[g]+=Math.min(n,24);
   if(mode==="oversupply")for(const g of ["plank","brick","ingot"])target[g]*=3;
   // Source caps differ by specialization; target includes replenishment and a modest buffer.
   const base={wood:18,stone:18,fiber:60,scrap:10,water:90};
   const prof={lake:"fiber",forest:"wood",meadow:"fiber",ridge:"stone",coast:"water"}[x.id];
   for(const g of Object.keys(base)){
    const max=Math.floor(base[g]*(g===prof?1.6:1)*(shock?.5:1)*(g==="water"&&x.waterCap?1.4:1)*(0.9+rand()*.2));
    const n=Math.max(0,Math.min(max,Math.ceil(target[g]*1.5-x.stock[g])));
    if(n&&payWage(x,n*Math.ceil(prices[g]*.48)))change(x,g,n,"source");
   }
   for(const [g,q,inputs] of recipes){
    const max=Math.max(0,Math.floor(Math.min((target[g]*1.5-x.stock[g])/q,...Object.entries(inputs).map(([i,n])=>x.stock[i]/n),g==="bread"?x.pop+8:24)));
    if(!max)continue;
    const labor=Math.max(12,Math.ceil((prices[g]*q-Object.entries(inputs).reduce((s,[i,n])=>s+prices[i]*n,0))*.55));
    if(payWage(x,max*labor)){for(const [i,n] of Object.entries(inputs))change(x,i,-max*n,"use");change(x,g,max*q,"source")}
   }
  }
  let todayNeed=0,todayGot=0;
  for(const x of regions){
   const needs={bread:x.pop,water:x.pop*2,wood:Math.ceil(x.pop*.15),cloth:Math.ceil(x.pop*.1),repair:Math.ceil(x.pop*.05)};
   for(const [g,n] of Object.entries(needs)){requested+=n;const got=buy(x,"hh",g,n);served+=got;if(g==="bread"||g==="water"){essentialRequested+=n;essentialServed+=got;todayNeed+=n;todayGot+=got}}
   if(x.project){for(const [g,n] of Object.entries(x.project.left)){if(n>0){const got=buy(x,"treasury",g,Math.min(20,n));x.project.left[g]-=got;projectUnits+=got}}
    if(sum(x.project.left)===0&&x.treasury>=2000){x.treasury-=2000;x.hh+=2000;publicWage+=2000;publicSpend+=2000;finished++;if(x.project.id!=="maintenance"){x.assets++;if(x.project.id==="waterworks")x.waterCap++;if(x.project.id==="road"||x.project.id==="bridge")x.roadCap++}x.project=null}
   }
   if(x.damage&&x.treasury>=5000&&x.stock.brick>=8&&x.stock.plank>=8){const repairCost=5000;x.treasury-=repairCost;x.hh+=repairCost;publicWage+=repairCost;change(x,"brick",-8,"use");change(x,"plank",-8,"use");x.damage--}
  }
  if(todayGot<todayNeed*.9)daysLow++;
  check(regions.every(x=>x.hh>=0&&x.firm>=0&&x.treasury>=0),"negative cash");
  check(regions.reduce((n,x)=>n+x.hh+x.firm+x.treasury,0)===initial,"money not conserved");
  for(const g of G)check(regions.reduce((s,x)=>s+x.stock[g],0)===flow[g]-used[g],"goods not conserved "+g);
 }
 return {seed,mode,days,essentialFill:essentialServed/essentialRequested,allFill:served/requested,finished,projectUnits,publicSpend,publicWage,wages,freight,totalTax,daysLow,blockedWages,shockDays,householdCash:regions.reduce((s,x)=>s+x.hh,0),firmCash:regions.reduce((s,x)=>s+x.firm,0),treasuryCash:regions.reduce((s,x)=>s+x.treasury,0),stockValue:regions.reduce((s,x)=>s+G.reduce((n,g)=>n+x.stock[g]*prices[g],0),0)}
}
const modes=["baseline","no-project","oversupply","storm"];const rows=modes.flatMap(m=>[1,2,3,4,5].map(s=>civicPilot(s,m)));console.log(JSON.stringify(rows,null,2));
export {civicPilot};
