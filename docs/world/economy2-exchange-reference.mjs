// ECONOMY-2 A03 pilot, review only; no runtime imports or game changes.
// Run: node docs/world/economy2-exchange-reference.mjs
// Integer minor coins; per-unit ceil 1% fee in pilot (production fee rounding TBD).
// Local orders reserve funded cash/stock. Shipment in scenario uses explicit paired movement,
// not a timed route. No household replenishment, wage optimization or full catalog yet.
function createExchange(){
 const accounts=new Map(),orders=[],fills=[],seen=new Map();let sequence=0,fees=0;
 const check=(x,msg)=>{if(!x)throw Error(msg)};
 const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9;
 const fee=p=>Math.ceil(p/100);
 const get=id=>{const a=accounts.get(id);check(a,"unknown account");return a};
 const key=(region,item)=>region+":"+item;
 const count=(a,k)=>a.stock[k]||0;
 const add=(a,k,n)=>{const v=count(a,k)+n;check(Number.isSafeInteger(v)&&v>=0,"stock invariant");a.stock[k]=v};
 function account(id,cash,stock={},owner=id){check(!accounts.has(id)&&valid(cash)&&Object.values(stock).every(valid),"bad account");accounts.set(id,{id,owner,cash,stock:{...stock}})}
 function cancelInternal(o){if(!o.left)return;const a=get(o.actor);if(o.side==="buy"){a.cash+=o.reserve;o.reserve=0}else add(a,o.key,o.left);o.left=0;o.status="cancelled"}
 function submit(req){
  const {id,actor,region,item,side,price,qty,ioc=false}=req;const payload=JSON.stringify([actor,region,item,side,price,qty,ioc]);
  if(seen.has(id)){const old=seen.get(id);check(old.payload===payload,"id conflict");return old.order}
  check(typeof id==="string"&&id.length>0&&typeof region==="string"&&typeof item==="string"&&["buy","sell"].includes(side)&&valid(price)&&price>0&&valid(qty)&&qty>0,"bad order");
  const a=get(actor),k=key(region,item),reserve=(price+fee(price))*qty;check(Number.isSafeInteger(reserve),"unsafe reserve");
  if(side==="buy")check(a.cash>=reserve,"unfunded");else check(count(a,k)>=qty,"insufficient goods");
  const o={id,actor,key:k,side,price,qty,left:qty,reserve:side==="buy"?reserve:0,sequence:++sequence,status:"open"};
  if(side==="buy")a.cash-=reserve;else add(a,k,-qty);orders.push(o);seen.set(id,{payload,order:o});
  const makers=orders.filter(m=>m!==o&&m.key===k&&m.side!==side&&m.left>0&&(side==="buy"?m.price<=price:m.price>=price)).sort((x,y)=>(side==="buy"?x.price-y.price:y.price-x.price)||x.sequence-y.sequence);
  for(const m of makers){if(!o.left)break;if(get(m.actor).owner===a.owner){cancelInternal(o);break}
   const b=side==="buy"?o:m,s=side==="sell"?o:m,n=Math.min(b.left,s.left),p=m.price,f=fee(p),gross=p*n,locked=(b.price+fee(b.price))*n;
   check(b.reserve>=locked,"reserve invariant");b.reserve-=locked;get(b.actor).cash+=locked-gross-f*n;get(s.actor).cash+=gross-f*n;add(get(b.actor),k,n);
   b.left-=n;s.left-=n;fees+=2*f*n;if(!b.left)b.status="filled";if(!s.left)s.status="filled";fills.push({id:fills.length+1,key:k,buyer:b.actor,seller:s.actor,price:p,qty:n,fee:2*f*n});
  }
  if(ioc&&o.left)cancelInternal(o);return o
 }
 function cancel(actor,id){const o=seen.get(id)?.order;check(o&&o.actor===actor,"cancel access");cancelInternal(o)}
 function transfer(from,to,n){check(valid(n)&&get(from).cash>=n,"unfunded transfer");get(from).cash-=n;get(to).cash+=n}
 function source(id,k,n){check(valid(n),"bad source");add(get(id),k,n)}
 function consume(id,k,n){check(valid(n),"bad sink");add(get(id),k,-n)}
 function audit(){const goods={};let cash=fees;for(const a of accounts.values()){check(a.cash>=0&&Number.isSafeInteger(a.cash),"cash invariant");cash+=a.cash;for(const [k,n] of Object.entries(a.stock)){check(n>=0&&Number.isSafeInteger(n),"goods invariant");goods[k]=(goods[k]||0)+n}}
  for(const o of orders){cash+=o.reserve;check(o.reserve===(o.side==="buy"?(o.price+fee(o.price))*o.left:0),"escrow invariant");if(o.side==="sell")goods[o.key]=(goods[o.key]||0)+o.left}return{cash,goods,fees}}
 return {account,submit,cancel,transfer,source,consume,audit,accounts,orders,fills,fee}
}
function testExchange(){
 let passes=0;const assert=(x,msg)=>{if(!x)throw Error(msg);passes++};const throws=(fn)=>{let ok=false;try{fn()}catch{ok=true}assert(ok,"expected refusal")};
 const e=createExchange();e.account("a",100000);e.account("b",0,{"forest:wood":480});e.account("c",0,{"forest:wood":1500});e.account("d",0,{}, "a");
 const start=e.audit();e.submit({id:"s1",actor:"b",region:"forest",item:"wood",side:"sell",price:430,qty:480});e.submit({id:"s2",actor:"c",region:"forest",item:"wood",side:"sell",price:435,qty:1500});
 // Separate buyer with enough funds for a depth example.
 e.account("big",500000);const before=e.audit().cash;
 const req={id:"buy",actor:"big",region:"forest",item:"wood",side:"buy",price:440,qty:600,ioc:true};
 const o=e.submit(req);assert(o.status==="filled","filled");assert(e.fills.length===2,"two price levels");assert(e.fills.reduce((s,f)=>s+f.price*f.qty,0)===258600,"weighted depth");assert(e.accounts.get("big").cash===500000-258600-3000,"price improvement refund");assert(e.audit().cash===before,"cash conserved incl fees");assert(e.audit().goods["forest:wood"]===1980,"goods conserved");e.submit(req);assert(e.fills.length===2,"replay");throws(()=>e.submit({...req,qty:601}));
 e.cancel("c","s2");assert(e.accounts.get("c").stock["forest:wood"]===1380,"partial cancel");
 throws(()=>e.submit({id:"poor",actor:"a",region:"forest",item:"wood",side:"buy",price:500,qty:1000}));assert(e.accounts.get("a").cash===100000,"no mutation on reject");
 e.source("d","forest:wood",10);e.submit({id:"selfs",actor:"d",region:"forest",item:"wood",side:"sell",price:100,qty:10});let self=e.submit({id:"selfb",actor:"a",region:"forest",item:"wood",side:"buy",price:100,qty:10});assert(self.status==="cancelled"&&e.accounts.get("a").cash===100000,"same-owner blocked");
 throws(()=>e.cancel("a","selfs"));e.cancel("d","selfs");
 e.submit({id:"bid",actor:"a",region:"forest",item:"wood",side:"buy",price:200,qty:10});e.source("b","ridge:wood",10);e.submit({id:"other",actor:"b",region:"ridge",item:"wood",side:"sell",price:100,qty:10});assert(e.fills.length===2,"no teleport");
 e.cancel("a","bid");e.cancel("b","other");assert(e.accounts.get("a").cash===100000,"cancel refund");
 return passes
}
function scenario(seed,workers,hours=1000){
 const e=createExchange(),regions=["lake","forest","meadow","ridge","coast"];let rng=seed>>>0;const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 e.account("mill",1000000);for(const r of regions){e.account("hh-"+r,200000);e.account("raw-"+r,0)}
 const initial=e.audit().cash;let rawCreated=0,woodUsed=0,planksCreated=0,consumed=0,produced=0,wages=0,sales=0,input=0,blocked=0,unfilled=0,serial=0,jobHours=0,freight=0;const active=workers;
 const order=(actor,region,item,side,price,qty)=>e.submit({id:"o"+(++serial),actor,region,item,side,price,qty,ioc:false});
 const close=o=>{if(o.left)e.cancel(o.actor,o.id)};
 const beforeCash=e.accounts.get("mill").cash;
 for(let h=0;h<hours;h++){
  // All sources and sinks are explicit; this is a stylized pilot with one chain, not game simulation.
  const supply=25+Math.floor(rand()*16);e.source("raw-forest","forest:wood",supply);rawCreated+=supply;
  const stock=e.accounts.get("raw-forest").stock["forest:wood"]||0;
  const ask=Math.max(180,330-Math.floor(stock/10));
  const s=order("raw-forest","forest","wood","sell",ask,Math.min(stock,100));
  const maxBuy=Math.min(active*10,Math.floor(e.accounts.get("mill").cash/(ask+e.fee(ask))));
  if(maxBuy>0){const n0=e.fills.length;const b=order("mill","forest","wood","buy",ask,maxBuy);input+=e.fills.slice(n0).reduce((v,f)=>v+(f.price+e.fee(f.price))*f.qty,0);close(b)}close(s);
  const cap=Math.min(active*10,e.accounts.get("mill").stock["forest:wood"]||0);const cost=cap*90;
  if(cap&&e.accounts.get("mill").cash>=cost){e.consume("mill","forest:wood",cap);woodUsed+=cap;e.source("mill","forest:plank",cap*2);planksCreated+=cap*2;produced+=cap*2;jobHours++;e.transfer("mill","hh-forest",cost);wages+=cost}else blocked++;
  for(const region of regions){const hh="hh-"+region,need=6+Math.floor(rand()*10),key=region+":plank";let available=e.accounts.get("mill").stock["forest:plank"]||0;
   if(region!=="forest"){const n=Math.min(need,available,Math.floor(e.accounts.get("mill").cash/20));if(n){e.consume("mill","forest:plank",n);e.source("mill",key,n);e.transfer("mill",hh,n*20);freight+=n*20}}
   available=e.accounts.get("mill").stock[key]||0;const price=Math.max(130,275-Math.floor((e.accounts.get("mill").stock["forest:plank"]||0)/20));const qty=Math.min(need,available,Math.floor(e.accounts.get(hh).cash/(price+e.fee(price))));
   if(qty){const s=order("mill",region,"plank","sell",price,qty);const n0=e.fills.length;const b=order(hh,region,"plank","buy",price,qty);sales+=e.fills.slice(n0).reduce((v,f)=>v+(f.price-e.fee(f.price))*f.qty,0);close(s);close(b);e.consume(hh,key,qty);consumed+=qty}
   unfilled+=need-qty;
  }
  // Household spending has no hidden refill. Cash can circulate through wages/freight only in this pilot.
  const a=e.audit();if(a.cash!==initial)throw Error("money conservation at "+h);const sum=(item)=>Object.entries(a.goods).filter(([k])=>k.endsWith(":"+item)).reduce((v,[,n])=>v+n,0);
  if(sum("wood")!==rawCreated-woodUsed||sum("plank")!==planksCreated-consumed)throw Error("goods conservation "+h);
 }
 return {seed,workers,hours,produced,consumed,unfilled,jobHours,blocked,cashProfit:e.accounts.get("mill").cash-beforeCash,unsold:produced-consumed,input,wages,freight,sales,fees:e.audit().fees}
}
const checks=testExchange();const results=[];for(const workers of [1,3,8])for(let seed=1;seed<=5;seed++)results.push(scenario(seed,workers));
console.log(JSON.stringify({checks,results},null,2));
export {createExchange,testExchange,scenario};
