// HIST-DISCOVERY-CONTINUITY; isolated source-derived test, not a runtime test.
// Source main 271c809ad04a64f2213891d4159ee8c93fcb99ec. Synthetic signposts, state and JSON roundtrip.
const sourcePins={
  "shared/travel.ts": "26c0311900a05123a31c6f2a17eb2fef1712c32f",
  "shared/courier.ts": "6bd0de23ba8dd56f668a1e29e3391a7761cedf97",
  "shared/professions.ts": "db459fbfcd58f713f818472cab9eea578aa01fb4",
  "shared/create-game.ts": "3afa35b42d825b4d216e518b8d3f46e56134cd8e",
  "shared/save.ts": "b9cf11e80c6045b27a4669d0592633932f463505",
  "shared/migrate/items-save-guard.ts": "e63c8bccd23274a8bb1abe4d949791e7dc6e0289",
  "shared/market.ts": "202d19663a477432504058b7e5d42fa1d4b0e3ee",
  "data/world-map.json": "566090decf33fca3904b9d5405588c851125fda9"
};
const WORLD_MAP={poi:[{"id":"moon_grotto","x":255,"z":-195,"radius":12,"mapId":"moontrail"},{"id":"breakwood_ruins","x":-440,"z":-120,"radius":14,"mapId":"moontrail"},{"id":"root_caves","x":-380,"z":-400,"radius":12,"mapId":"moontrail"},{"id":"cart_tracks","x":-125,"z":260,"radius":15,"mapId":"moontrail"},{"id":"summit_trail","x":-665,"z":-510,"radius":15,"mapId":"moontrail"},{"id":"galleon","x":735,"z":470,"radius":16,"mapId":"florida"},{"id":"crew_fort","x":735,"z":240,"radius":14,"mapId":"florida"},{"id":"sink","x":620,"z":670,"radius":16,"mapId":"florida"},{"id":"moon_glade","x":-75,"z":540,"radius":16,"mapId":"moontrail"},{"id":"old_mines","x":-650,"z":-385,"radius":12,"mapId":"moontrail"},{"id":"mangrove_maze","x":530,"z":465,"radius":12,"mapId":"florida"},{"id":"hay_hill","x":-420,"z":300,"radius":22,"mapId":"moontrail"},{"id":"ferry_landing","x":62,"z":-41,"radius":12,"mapId":"moontrail","dynamicAnchor":"story.sites.bridge"},{"id":"il_lake","x":104,"z":-69,"radius":15,"mapId":"moontrail","dynamicAnchor":"story.sites.il"},{"id":"sawmill","x":-345,"z":-212,"radius":14,"mapId":"moontrail"},{"id":"scout_camp","x":-90,"z":285,"radius":10,"mapId":"moontrail"},{"id":"horse_chase","x":-125,"z":260,"radius":20,"mapId":"moontrail"},{"id":"coast_shelter","x":438,"z":282,"radius":12,"mapId":"florida"},{"id":"surf_lighthouse","x":810,"z":345,"radius":16,"mapId":"florida"},{"id":"fort_pen","x":748,"z":255,"radius":10,"mapId":"florida"},{"id":"mine_cart_rail","x":-650,"z":-385,"radius":10,"mapId":"moontrail"},{"id":"mangrove_canoe","x":530,"z":465,"radius":12,"mapId":"florida"},{"id":"festival_square","x":335,"z":-105,"radius":20,"mapId":"moontrail"},{"id":"camp_fern_circle","x":-75,"z":-65,"radius":8,"mapId":"moontrail"},{"id":"quiet_pebbles","x":44,"z":-108,"radius":8,"mapId":"moontrail"},{"id":"reed_hide","x":305,"z":28,"radius":8,"mapId":"moontrail"},{"id":"marta_table","x":355,"z":-130,"radius":8,"mapId":"moontrail"},{"id":"fisher_jetty","x":288,"z":-88,"radius":8,"mapId":"moontrail"},{"id":"lake_view","x":340,"z":-225,"radius":8,"mapId":"moontrail"},{"id":"old_mooring","x":187,"z":-245,"radius":8,"mapId":"moontrail"},{"id":"pine_arch","x":-140,"z":-130,"radius":8,"mapId":"moontrail"},{"id":"saveliy_bench","x":-330,"z":-250,"radius":8,"mapId":"moontrail"},{"id":"resin_tree","x":-390,"z":-315,"radius":8,"mapId":"moontrail"},{"id":"woodpecker_log","x":-435,"z":-285,"radius":8,"mapId":"moontrail"},{"id":"stormfallen_oak","x":-475,"z":-75,"radius":8,"mapId":"moontrail"},{"id":"fern_pool","x":-260,"z":-360,"radius":8,"mapId":"moontrail"},{"id":"old_carpenter_stones","x":-410,"z":-190,"radius":8,"mapId":"moontrail"},{"id":"greta_paddock","x":-312,"z":180,"radius":8,"mapId":"moontrail"},{"id":"wildflower_strip","x":-160,"z":110,"radius":8,"mapId":"moontrail"},{"id":"windmill_view","x":-345,"z":250,"radius":8,"mapId":"moontrail"},{"id":"hay_bales","x":-375,"z":150,"radius":8,"mapId":"moontrail"},{"id":"butterfly_hollow","x":-100,"z":355,"radius":8,"mapId":"moontrail"},{"id":"sunset_rock","x":-500,"z":225,"radius":8,"mapId":"moontrail"},{"id":"old_gatepost","x":-465,"z":345,"radius":8,"mapId":"moontrail"},{"id":"boris_measure","x":-560,"z":-395,"radius":8,"mapId":"moontrail"},{"id":"quartz_outcrop","x":-700,"z":-410,"radius":8,"mapId":"moontrail"},{"id":"switchback_view","x":-665,"z":-540,"radius":8,"mapId":"moontrail"},{"id":"old_bridge_end","x":-490,"z":-490,"radius":8,"mapId":"moontrail"},{"id":"alpine_bench","x":-745,"z":-575,"radius":8,"mapId":"moontrail"},{"id":"rock_echo","x":-775,"z":-355,"radius":8,"mapId":"moontrail"},{"id":"ridge_snowline","x":-800,"z":-675,"radius":8,"mapId":"moontrail"},{"id":"rosa_bird_hide","x":460,"z":304,"radius":8,"mapId":"florida"},{"id":"salt_grass","x":615,"z":305,"radius":8,"mapId":"florida"},{"id":"shell_beach","x":645,"z":405,"radius":8,"mapId":"florida"},{"id":"mangrove_window","x":565,"z":510,"radius":8,"mapId":"florida"},{"id":"old_buoy","x":700,"z":400,"radius":8,"mapId":"florida"},{"id":"karst_window","x":565,"z":620,"radius":8,"mapId":"florida"},{"id":"moon_picnic","x":-145,"z":475,"radius":8,"mapId":"moontrail"},{"id":"glade_memory","x":-10,"z":500,"radius":8,"mapId":"moontrail"}]};
const DISCOVER_RADIUS=34, EXPLORE_XP_VILLAGE=10, EXPLORE_XP_PLACE=3, PROF_RANK_XP=[0,10,35,90,180,300],PROF_MAX_RANK=5;
const courierTitle=r=>['runner','messenger','courier','pathfinder','trailmaster','legend'][r];
const signposts=s=>s.testPosts??[];
const POI_DISCOVER_RADIUS = 45;
const poiKey = (id) => `poi:${id}`;

/** v2 only: marks every map POI within reach of the player as `poi:<id>` in `discovered` (family-shared, saved). */
function updatePoiDiscovery(state) {
  if (state.worldV !== 2) return [];
  const known = (state.discovered ??= ['camp']);
  const p = state.player.position;
  const found = [];
  for (const poi of WORLD_MAP.poi) {
    if (poi.dynamicAnchor) continue;
    if (Math.hypot(poi.x - p.x, poi.z - p.z) > POI_DISCOVER_RADIUS + (poi.radius ?? 0)) continue;
    const k = poiKey(poi.id);
    if (known.includes(k)) continue;
    known.push(k);
    found.push(poi.id);
  }
  return found;
}

/** Mark the camp and every village the player has walked up to as open for fast travel (and, in v2, nearby places). */
function updateDiscovery(state) {
  updatePoiDiscovery(state);
  const known = (state.discovered ??= ['camp']);
  const p = state.player.position;
  for (const s of signposts(state)) {
    if (known.includes(s.id)) continue;
    if (Math.hypot(s.x - p.x, s.z - p.z) <= DISCOVER_RADIUS) {
      known.push(s.id);
      return s.id;
    }
  }
  return null;
}
function rankFromXp(xp) {
  let r = 0;
  for (let i = 1; i <= PROF_MAX_RANK; i++) if (xp >= PROF_RANK_XP[i]) r = i;
  return r;
}
function courierExplored(state, env, pid, keys) {
  let xp = 0;
  let n = 0;
  for (const k of keys) {
    if (typeof k !== 'string' || k === 'camp' || k.startsWith('region:')) continue; // a damaged save may hold anything in `discovered`
    xp += k.startsWith('poi:') ? EXPLORE_XP_PLACE : EXPLORE_XP_VILLAGE;
    n++;
  }
  const mk = state.market;
  if (!xp || !mk) return 0;
  const r = ((mk.courier ??= {})[pid] ??= { xp: 0, n: 0, m: 0, last: {} });
  const before = rankFromXp(r.xp);
  r.xp = Math.min(PROF_RANK_XP[PROF_MAX_RANK], r.xp + xp);
  r.f = (r.f ?? 0) + n;
  const after = rankFromXp(r.xp);
  if (after > before) env.events.push({ type: 'toast', key: `toast.courier_up_${courierTitle(after)}`, args: { rank: after }, pid });
  return xp;
}
function tick(s,events){const n=(s.discovered??=['camp']).length;updateDiscovery(s);return s.discovered.length>n?courierExplored(s,{events},s.activeId,s.discovered.slice(n)):0;}
function state(p={x:0,z:0},worldV=2){return {worldV,mapId:'moontrail',discovered:['camp'],activeId:'a',player:{position:{x:p.x,z:p.z}},market:{},testPosts:[]};}
const clone=s=>JSON.parse(JSON.stringify(s));
const xp=(s,id)=>s.market?.courier?.[id]?.xp??0;
const checks={};const diagnostics={};
function check(name,ok){checks[name]??={pass:0,fail:0};checks[name][ok?'pass':'fail']++;}
const staticPoi=WORLD_MAP.poi.filter(p=>!p.dynamicAnchor);
for(const p of staticPoi){
 const s=state(p),ev=[];const first=tick(s,ev);const n=s.discovered.length;
 check('first contains actual POI',s.discovered.includes(poiKey(p.id)));
 check('first XP matches delta',first===3*(n-1)&&xp(s,'a')===first);
 check('repeat same player',tick(s,ev)===0&&s.discovered.length===n);
 s.activeId='b';check('repeat other family member',tick(s,ev)===0&&xp(s,'b')===0);
 const restored=clone(s);check('JSON fixture replay no new XP',tick(restored,[])===0&&xp(restored,'a')===first&&restored.discovered.length===n);
 const legacy=state(p,1);check('legacy v1 POI unchanged',tick(legacy,[])===0&&legacy.discovered.length===1);
 const other=state(p);other.testPosts=[{id:'test-village',x:p.x,z:p.z}];const grant=tick(other,[]);check('village and POI same delta',grant===3*(other.discovered.length-2)+10);
 for(const q of staticPoi){
  const t=clone(s);t.player.position={x:q.x,z:q.z};const before=t.discovered.length;const awarded=tick(t,[]);
  check('two-member traversal exact delta',awarded===3*(t.discovered.length-before)&&xp(t,'b')===awarded);
  check('two-member traversal idempotent',tick(t,[])===0&&new Set(t.discovered).size===t.discovered.length);
 }
}
for(const p of [{x:NaN,z:0},{x:0,z:NaN},{x:Infinity,z:0},{x:0,z:-Infinity},{x:undefined,z:0}]){
 const s=state(p);const paid=tick(s,[]);diagnostics[String(p.x)+','+String(p.z)]={keys:s.discovered.length-1,paid};
}
const first=staticPoi[0];const missing=state(first);delete missing.market;const grant=tick(missing,[]);missing.market={};diagnostics.missingMarket={first:grant,known:missing.discovered.length-1,retry:tick(missing,[])};
const capped=state(first);capped.market.courier={a:{xp:299,n:0,m:0,last:{}}};const reported=tick(capped,[]);diagnostics.cap={reported,actual:xp(capped,'a')-299,final:xp(capped,'a')};
check('XP cap',xp(capped,'a')===300);
const totals=Object.values(checks).reduce((a,c)=>({pass:a.pass+c.pass,fail:a.fail+c.fail}),{pass:0,fail:0});
const result={sourcePins,sourceComparisonsAtExtraction:14,staticPoi:staticPoi.length,checks,totals,diagnostics};
console.log(JSON.stringify(result,null,2));if(totals.fail&&typeof process!=='undefined')process.exitCode=1;
