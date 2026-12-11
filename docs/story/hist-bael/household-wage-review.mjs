// HIST-HOUSEHOLD wage/accounting review. Main 4d3ce77f0cbbe726149bb174893826d09d024c55; shops.ts 88c347b5b9cb719b8ee3b4ef451ebacd14d19a62.
// Exact arithmetic from tickShops, no actual shop or game API; not a new personal wage implementation.
const KEEPER_CUT=0.1;
function sale(m,shop,price,n){const cut=shop.keeper?Math.floor(n*price*KEEPER_CUT):0;m.coins-=n*price-cut;shop.till+=n*price-cut;shop.cut+=cut;return cut;}
function model(price,qty,batch,keeper){const m={coins:price*qty+100},s={till:0,cut:0,keeper};const initial=m.coins;for(let i=0;i<qty;i+=batch)sale(m,s,price,Math.min(batch,qty-i));return {village:m.coins,till:s.till,cut:s.cut,conserved:m.coins+s.till===initial};}
let cases=0,fail=0,partitionDiff=0,examples=[];
for(let price=1;price<=50;price++)for(let qty=1;qty<=40;qty++)for(const keeper of [false,true]){
 const one=model(price,qty,qty,keeper),many=model(price,qty,1,keeper);cases++;
 if(!one.conserved||!many.conserved||one.cut<0||many.cut<0||one.cut+one.till!==price*qty||many.cut+many.till!==price*qty)fail++;
 if(one.cut!==many.cut){partitionDiff++;if(examples.length<6)examples.push({price,qty,batchCut:one.cut,singleCut:many.cut});}
}
let affordCases=0,netAffordableBlocked=0;
for(let price=1;price<=50;price++)for(let purse=0;purse<=100;purse++){
 affordCases++;if(purse<price&&purse>=price-Math.floor(price*.1))netAffordableBlocked++;
}
const result={cases,fail,partitionDiff,examples,affordCases,netAffordableBlocked,example:model(7,10,1,true),batchExample:model(7,10,10,true)};
console.log(JSON.stringify(result,null,2));if(fail&&typeof process!=='undefined')process.exitCode=1;
