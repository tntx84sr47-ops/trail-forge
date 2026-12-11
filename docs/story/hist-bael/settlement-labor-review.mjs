// HIST-WORLD-LIFE labor and settlement autonomy. Review-only. Main 01b4a3edae5226a379a4b374b44d2b82a8779835.
// Copied/transpiled helpers, synthetic fixtures and PRNG, no actual game or multiplayer.
const pins={
  "shared/villages/sim.ts": "a38ec95e0a4cc34269b83cce7a45ad1287820e4d",
  "shared/shop-keeper.ts": "36e84124f03f1d8826df1e18443ac4ea7119775e",
  "shared/economy.ts": "27edf80a5ed1099070e95f992d2b88eefcef22b0",
  "data/villages.json": "1668f6457592ae51910f292dd0c6d224be5974ce",
  "shared/villages/catalog.ts": "17aa2a78fd19249b4a94d4559106d14ed672673b"
};
const data={"villages":[{"id":"lakeside","name":{"ru":"Озёрная","en":"Lakeside"},"profile":["food","fiber"],"weak":["stone"],"notes":{"ru":"Рыба и камыш → верёвки, лодки","en":"Fish & reeds → rope, boats"}},{"id":"ridge","name":{"ru":"Хребет","en":"Ridge"},"profile":["stone","tools"],"weak":["food"],"notes":{"ru":"Камень и руда → металл, инструменты","en":"Stone & ore → metal, tools"}},{"id":"meadow","name":{"ru":"Луговая","en":"Meadow"},"profile":["food","hide"],"weak":["wood","tools"],"notes":{"ru":"Зерно и скот → кожа, лошади","en":"Grain & cattle → hide, horses"}},{"id":"forest","name":{"ru":"Лесная","en":"Forest Edge"},"profile":["wood","goods"],"weak":["food"],"notes":{"ru":"Дерево и смола → доски, мебель, луки","en":"Wood & resin → planks, furniture, bows"}},{"id":"florida-coast","name":{"ru":"Побережье","en":"Coast"},"profile":["food","goods"],"weak":["tools"],"notes":{"ru":"Соль, ракушки, вяленая рыба","en":"Salt, shells, dried fish"},"mapId":"florida"}],"profileMul":2.5,"weakMul":0.5};
const DAY_SEC=120;
const SOFT_STOCK={wood:40,stone:28,fiber:22,food:48,hide:12,tools:4,goods:6,coins:10};
const stockSum=s=>Object.values(s).reduce((a,b)=>a+b,0);
const stockDeficit=(v,k)=>Math.max(0,SOFT_STOCK[k]-(v.stock[k]??0));
const projectShortage=v=>v.testShort??{}; // controlled fixture, not real projectShortage
const isKeeper=n=>typeof n.shopKeep==='string'&&n.shopKeep!=='';
function productionMul(id,k){const s=data.villages.find(v=>v.id===id);return !s?1:s.profile.includes(k)?data.profileMul:s.weak.includes(k)?data.weakMul:1;}
function addStock(v,key,amount) {
  if (amount <= 0) return 0;
  const free = Math.max(0, v.stockCap - (v.stock[key] ?? 0));
  const add = Math.min(amount, free);
  if (add <= 0) return 0;
  v.stock[key] += add;
  return add;
}
function rebalanceProfessions(v,members,rng,shore=false) {
  const flexible = members.filter(
    (n) => n.profession !== 'child' && n.profession !== 'elder' && n.hiredT <= 0 && !n.cargo,
  );
  if (!flexible.length) return;
  const nFlex = flexible.length;

  const ranked = (['wood', 'food', 'stone', 'fiber', 'hide'])
    .map((k) => ({ k, d: stockDeficit(v, k) }))
    .sort((a, b) => b.d - a.d);
  const short = projectShortage(v);

  const want = [];
  const pushMany = (p,n) => {
    for (let i = 0; i < n; i++) want.push(p);
  };
  if (v.project) pushMany('builder', nFlex >= 7 ? 2 : 1);
  // Food first: farmers scale with population and drop as the larder fills
  const foodLow = v.foodDays < 5 || stockDeficit(v, 'food') > 10;
  pushMany('farmer', Math.max(1, Math.ceil(nFlex * (foodLow ? 0.35 : 0.2))));
  if (v.foodDays < 3) pushMany('hunter', 1);
  // Whatever the current build stage is missing gets dedicated hands — specialisation must not starve a project
  const share = Math.max(1, Math.ceil(nFlex * 0.25));
  if (short.wood) pushMany('lumberjack', share);
  if (short.stone) pushMany('mason', share);
  if (short.fiber) pushMany('forager', share);
  if (short.hide) pushMany('hunter', 1);
  for (const { k, d } of ranked) {
    if (d < 4) continue;
    if (k === 'wood') pushMany('lumberjack', Math.max(1, Math.ceil(nFlex * 0.25)));
    else if (k === 'stone') pushMany('mason', 1);
    else if (k === 'fiber') pushMany('forager', 1);
    else if (k === 'food') pushMany('farmer', 1);
    else if (k === 'hide') pushMany('hunter', 1);
  }
  if (stockSum(v.stock) > 70) {
    pushMany('trader', 1);
    pushMany('porter', 1);
  }
  if (v.threat > 50) pushMany('guard', 1);
  if (shore && nFlex >= 4) pushMany('fisher', 1); // T-36 N5: a village by the water keeps one fisher (+1.6 food/day)
  while (want.length < nFlex) {
    const top = ranked[0]?.k ?? 'wood';
    want.push(top === 'food' ? 'farmer' : top === 'stone' ? 'mason' : top === 'fiber' ? 'forager' : 'lumberjack');
  }
  for (let i = want.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = want[i];
    want[i] = want[j];
    want[j] = tmp;
  }
  // Keep existing assignments where the role is still wanted (no daily job churn)
  const pool = [...want];
  const unassigned = [];
  for (const n of flexible) {
    const idx = pool.indexOf(n.profession);
    if (idx >= 0) pool.splice(idx, 1);
    else unassigned.push(n);
  }
  unassigned.forEach((n, i) => {
    n.profession = pool[i % Math.max(1, pool.length)] ?? 'lumberjack';
  });
  // T-36 WQ2: the fisher must not hang on the shuffle (the day's errands change how often the rng is drawn): if the
  // wish list was longer than the village, take one from a trade that has two (not mid-cycle), so the fisher always exists
  if (shore && nFlex >= 4 && !flexible.some((n) => n.profession === 'fisher')) {
    const count = (p) => flexible.filter((n) => n.profession === p).length;
    const spare = flexible.find((n) => n.profession !== 'builder' && n.profession !== 'guard' && count(n.profession) >= 2 && !((n.workT ?? 0) > 0));
    if (spare) spare.profession = 'fisher';
  }
}
function passiveProduce(v,npcs,dt) {
  const members = npcs.filter((n) => n.villageId === v.id && n.knockedOutT <= 0);
  const count = (p) => members.filter((n) => n.profession === p).length;
  const dayFrac = dt / DAY_SEC;
  // Per-worker daily yields (tuned so gather ≥ food/build drain)
  addStock(v, 'wood', count('lumberjack') * 3.2 * productionMul(v.id, 'wood') * dayFrac);
  addStock(v, 'stone', count('mason') * 2.2 * productionMul(v.id, 'stone') * dayFrac);
  addStock(v, 'fiber', count('forager') * 2.0 * productionMul(v.id, 'fiber') * dayFrac);
  addStock(v, 'hide', count('hunter') * 1.2 * productionMul(v.id, 'hide') * dayFrac);
  addStock(v, 'food', count('fisher') * 1.6 * productionMul(v.id, 'food') * dayFrac);
  addStock(v, 'food', count('hunter') * 1.1 * productionMul(v.id, 'food') * dayFrac);
  const fields = v.buildings.filter((b) => b.type === 'field' && b.stage === 'done').length;
  addStock(
    v,
    'food',
    (fields * 3.5 + Math.min(count('farmer'), fields * 3) * 2.8) * productionMul(v.id, 'food') * dayFrac,
  );
}
function candidateProduce(v,npcs,dt) {
  const members = npcs.filter((n) => n.villageId === v.id && n.knockedOutT <= 0 && !isKeeper(n));
  const count = (p) => members.filter((n) => n.profession === p).length;
  const dayFrac = dt / DAY_SEC;
  // Per-worker daily yields (tuned so gather ≥ food/build drain)
  addStock(v, 'wood', count('lumberjack') * 3.2 * productionMul(v.id, 'wood') * dayFrac);
  addStock(v, 'stone', count('mason') * 2.2 * productionMul(v.id, 'stone') * dayFrac);
  addStock(v, 'fiber', count('forager') * 2.0 * productionMul(v.id, 'fiber') * dayFrac);
  addStock(v, 'hide', count('hunter') * 1.2 * productionMul(v.id, 'hide') * dayFrac);
  addStock(v, 'food', count('fisher') * 1.6 * productionMul(v.id, 'food') * dayFrac);
  addStock(v, 'food', count('hunter') * 1.1 * productionMul(v.id, 'food') * dayFrac);
  const fields = v.buildings.filter((b) => b.type === 'field' && b.stage === 'done').length;
  addStock(
    v,
    'food',
    (fields * 3.5 + Math.min(count('farmer'), fields * 3) * 2.8) * productionMul(v.id, 'food') * dayFrac,
  );
}
const clone=o=>JSON.parse(JSON.stringify(o));
function rng(seed){let x=seed>>>0;return {next(){x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;}};}
function fixture(id,n,food,short,role){const v={id,stockCap:1000,stock:{wood:0,stone:0,fiber:0,food,hide:0,tools:0,goods:0,coins:0},foodDays:food/10,buildings:[{type:'field',stage:'done'}],project:Object.keys(short).length?{}:null,testShort:short,threat:0,population:[]};const members=Array.from({length:n},(_,i)=>({id:'n'+i,villageId:id,profession:i===0?role:'lumberjack',knockedOutT:0,hiredT:0,cargo:null,...(i===0?{shopKeep:'shop'}:{})}));return {v,members};}
const result={pins,roleCases:0,legacyKeeperChanged:0,candidateKeeperChanged:0,productionCases:0,legacyKeeperOutputCases:0,candidateKeeperOutputCases:0,fail:0,zeroBuilderSwings:[],age:{nearSecondsPer600:600,farSecondsPer600:10*60*.65}};
for(const id of data.villages.map(x=>x.id))for(const n of [4,8,12,20])for(const food of [0,20,60])for(const short of [{},{wood:10},{stone:10,fiber:4}])for(const role of ['trader','porter','farmer','lumberjack'])for(let seed=1;seed<=12;seed++){
 const {v,members}=fixture(id,n,food,short,role);const near=clone(members),far=clone(members);
 rebalanceProfessions(v,far,rng(seed),true);rebalanceProfessions(v,near.filter(n=>!isKeeper(n)),rng(seed),true);
 result.roleCases++;if(far[0].profession!==role)result.legacyKeeperChanged++;if(near[0].profession!==role)result.candidateKeeperChanged++;
 if(near.length!==members.length||far.length!==members.length)result.fail++;
}
for(const id of data.villages.map(x=>x.id))for(const role of ['lumberjack','mason','forager','hunter','fisher','farmer','trader','porter'])for(const dt of [.05,2,60,120]){
 const {v,members}=fixture(id,1,0,{},role);const a=clone(v),b=clone(v),c=clone(v);passiveProduce(a,members,dt);candidateProduce(b,members,dt);passiveProduce(c,[],dt);
 const sum=v=>stockSum(v.stock);result.productionCases++;if(sum(a)>sum(c)+1e-10)result.legacyKeeperOutputCases++;if(Math.abs(sum(b)-sum(c))>1e-10){result.candidateKeeperOutputCases++;result.fail++;}
}
for(let builders=0;builders<=6;builders++)result.zeroBuilderSwings.push({builders,legacy:Math.min(6,Math.floor((60*.35*Math.max(1,builders))/5)),candidate:Math.min(6,Math.floor((60*.35*builders)/5))});
console.log(JSON.stringify(result,null,2));if(result.fail&&typeof process!=='undefined')process.exitCode=1;
