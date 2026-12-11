// HIST-DYNAMIC-QUESTS review-only, source 0f4b4d414f34faf1ab20c9f2eb82df5fa09a809e. Existing need selection logic with real catalog subset.
const pins={
  "shared/village-needs.ts": "334a1ad03032f3ca7fdc76b6c6a32038f9d3d53a",
  "shared/standing.ts": "e36493e32aa2b7c2b7732bfaea8cc75262217543",
  "data/production.json": "37aff50143d7b4da9fa079acacbcb685354da16d",
  "data/recipes.json": "852722cfc163dd694dbf83ba654f2e1cc5d20f6b",
  "data/items.json": "8caf8db1a47b5ff070a53959d15fa2a2931005cc",
  "data/villages.json": "1668f6457592ae51910f292dd0c6d224be5974ce",
  "shared/market.ts": "202d19663a477432504058b7e5d42fa1d4b0e3ee",
  "data/quests.json": "39eb8aba16cc31690273a61db42a869115c1ab6f"
};
const data={"sites":{"sawmill":{"recipe":"craft_plank"},"tannery":{"recipe":"craft_leather","where":["forest","lakeside"]},"ropewalk":{"recipe":"craft_rope","where":["lakeside","meadow"]},"weaver":{"recipe":"craft_cloth","where":["meadow","ridge"]},"kiln":{"recipe":"craft_charcoal","where":["forest","ridge"]},"mill":{"recipe":"craft_flour","where":["meadow","lakeside"]},"bakery":{"recipe":"craft_bread","where":["meadow","lakeside"]},"smelter":{"recipe":"craft_ingot","where":["ridge","forest"]},"brickworks":{"recipe":"craft_brick","where":["ridge","meadow"]},"forge":{"recipe":"craft_iron_rod","recipes":["craft_iron_sheet","craft_rivet","craft_horseshoe"],"where":["ridge","forest"]}},"recipes":[{"id":"craft_plank","output":"plank"},{"id":"craft_rope","output":"rope"},{"id":"craft_leather","output":"leather"},{"id":"craft_charcoal","output":"charcoal"},{"id":"craft_ingot","output":"ingot"},{"id":"craft_cloth","output":"cloth"},{"id":"craft_flour","output":"flour"},{"id":"craft_bread","output":"bread"},{"id":"craft_brick","output":"brick"},{"id":"craft_rivet","output":"rivet"},{"id":"craft_horseshoe","output":"horseshoe"},{"id":"craft_iron_rod","output":"iron_rod"},{"id":"craft_iron_sheet","output":"iron_sheet"}],"items":["axe","pick","sickle","dart_rifle","net_gun","lasso","sling","bow","arrow","blunt_arrow","crossbow_bolt","crossbow","hammer","wood","stone","fiber","sawdust","slag","meat","hide","scrap","seed_fiber","bandage","water_skin","trade_pack","feed","plank","rope","leather","charcoal","ingot","cloth","flour","vegetables","bread","jerky","brick","bone","cloth_hat","hide_vest","hide_pants","leather_gloves","trail_boots","ranger_bag","saddle","repair_kit","hay","thread","strap","resin","waxed_leather","canvas","rivet","horseshoe","waxed_boots","canvas_coat","field_hat","work_gloves","canvas_pack","iron_rod","iron_sheet","pack_saddle","horse_blanket","wood_stirrups","iron_stirrups","rope_halter","leather_bridle","iron_shoes","studded_shoes","quilted_barding","plume"],"villages":["lakeside","ridge","meadow","forest","florida-coast"]};
const SITES=data.sites,RECIPES=data.recipes,ITEMS=Object.fromEntries(data.items.map(id=>[id,true]));
const STOCK_ITEM={
  wood: 'wood',
  stone: 'stone',
  fiber: 'fiber',
  food: 'meat',
  hide: 'hide',
  tools: 'hammer',
  goods: 'scrap',
};
const NEED_PERIOD=3600,NEED_COUNT=3,NEED_PREMIUM=1.5,NEED_VALUE=80;
const STANDING_AT=[0,20,40,60,80],STANDING_KEYS=['stranger','acquaintance','friend','trusted','elder'],PAY_MUL=[1,1,1.1,1.2,1.2],TRUST_LEVEL=3,COUNCIL_LEVEL=4;
// Price placeholder: selection/identity only. Not actual economy or pricing.
const fair=()=>10;
const outputOf=rid=>RECIPES.find(r=>r.id===rid)?.output;
function standingOf(state,villageId) {
  const rel = Math.max(0, Math.min(100, Number(state.villages?.find((v) => v.id === villageId)?.relations?.player) || 0));
  let level = 0;
  for (let i = 0; i < STANDING_AT.length; i++) if (rel >= STANDING_AT[i]) level = i;
  return { level, key: STANDING_KEYS[level], rel, next: level >= STANDING_AT.length - 1 ? null : STANDING_AT[level + 1], payMul: PAY_MUL[level] };
}

function needPool(villageId) {
  const out = [];
  const add = (id) => {
    if (id && id in ITEMS && !out.includes(id)) out.push(id);
  };
  for (const s of Object.values(SITES)) if (s.where && !s.where.includes(villageId)) for (const rid of [s.recipe, ...(s.recipes ?? [])]) add(outputOf(rid));
  // Not the seven trade goods: the village counter already buys and sells those, and a premium here would let a player buy at
  // the counter and give the same unit back for more (a coin loop out of the treasury).
  const trade = new Set(Object.values(STOCK_ITEM));
  for (let i = out.length - 1; i >= 0; i--) if (trade.has(out[i])) out.splice(i, 1);
  return out;
}

/** Small deterministic hash → [0, 1). */
function rand(seed,s) {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const needPeriod = (t) => Math.floor(Math.max(0, t) / NEED_PERIOD);

/** The village's wishes now: NEED_COUNT goods from its pool, the amount by value, the pay with the premium, the progress. */
function villageNeeds(state,villageId,at=state.simTime) {
  const pool = needPool(villageId);
  if (!pool.length) return [];
  const p = needPeriod(at);
  const R = rand(state.seed ?? 0, `${villageId}:${p}`);
  const st = standingOf(state, villageId);
  const rec = state.market?.needs?.[villageId];
  const left = [...pool];
  const pick = [];
  // G-6 council: an Elder's friend chose the first wish of this period
  if (st.level >= COUNCIL_LEVEL && rec && rec.p === p && rec.c && left.includes(rec.c)) pick.push(left.splice(left.indexOf(rec.c), 1)[0]);
  const count = NEED_COUNT + (st.level >= TRUST_LEVEL ? 1 : 0); // a trusted friend hears of one more wish
  while (pick.length < count && left.length) pick.push(left.splice(Math.floor(R() * left.length), 1)[0]);
  const got = rec && rec.p === p ? rec.got : {};
  return pick.map((item) => {
    const f = fair(item);
    return { item, qty: Math.max(3, Math.min(40, Math.round(NEED_VALUE / f))), got: Math.max(0, Math.floor(got[item] ?? 0)), pay: Math.max(f + 1, Math.round(f * NEED_PREMIUM * st.payMul)), fair: f };
  });
}

/** The open wish for this item in this village (null when it is not wished for or already filled). */
function needOf(state,villageId,item) {
  const n = villageNeeds(state, villageId).find((x) => x.item === item);
  return n && n.got < n.qty ? n : null;
}

const ids=a=>a.map(w=>w.item);
const make=(v,seed,p,rel,rec)=>({seed,simTime:p*3600,villages:[{id:v,relations:{player:rel}}],market:{needs:rec?{[v]:rec}:{}}});
let cases=0,fail=0,overlap=0,councilCases=0,displaced=0,progressChecks=0,periodResetChecks=0,examples=[];
for(const v of data.villages)for(let seed=0;seed<32;seed++)for(let p=0;p<24;p++){
 const low=make(v,seed,p,0),trusted=make(v,seed,p,60),elder=make(v,seed,p,80);
 const a=villageNeeds(low,v),b=villageNeeds(trusted,v),c=villageNeeds(elder,v),next=villageNeeds(make(v,seed,p+1,0),v);cases++;
 if(JSON.stringify(a)!==JSON.stringify(villageNeeds(low,v))||new Set(ids(a)).size!==a.length||a.some(w=>Object.values(STOCK_ITEM).includes(w.item))||JSON.stringify(ids(a))!==JSON.stringify(ids(b).slice(0,a.length))||JSON.stringify(ids(b))!==JSON.stringify(ids(c)))fail++;
 overlap+=a.filter(w=>ids(next).includes(w.item)).length;
 if(a[0]){const item=a[0].item;const rec={p,got:{[item]:2}};const s=make(v,seed,p,0,rec);progressChecks++;if(needOf(s,v,item)?.got!==2)fail++;periodResetChecks++;if(villageNeeds(s,v,(p+1)*3600).some(w=>w.got!==0))fail++;}
 const choice=needPool(v).find(i=>!ids(c).includes(i));
 if(choice){const s=make(v,seed,p,80,{p,got:Object.fromEntries(c.map(w=>[w.item,2])),c:choice});const after=villageNeeds(s,v);councilCases++;if(after[0]?.item!==choice||after.some(w=>ids(c).includes(w.item)&&w.got!==2))fail++;const missing=c.filter(w=>!ids(after).includes(w.item));if(missing.length){displaced++;if(examples.length<5)examples.push({v,seed,p,choice,missing:ids(missing)});}}
}
console.log(JSON.stringify({pins,cases,fail,overlap,councilCases,displaced,progressChecks,periodResetChecks,pools:data.villages.map(v=>({v,count:needPool(v).length,items:needPool(v)})),examples},null,2));if(fail&&typeof process!=='undefined')process.exitCode=1;
