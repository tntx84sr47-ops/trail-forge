# Adjacent fixture checks only — not S-bb2781b or S-9554508 acceptance

Canonical scope correction: S-bb2781b is village food stock at Lakeside through give-bread (#1162), not feeding an animal; S-9554508 compares other visible player stalls in the same village, not wholesale market rows across villages. The executed evidence below is separately useful and does not close either idea. The workers were retasked against canonical sources.

# Two adjacent fixture replays, not registry tasks

WQ3 production horseTreat source validates untamed horse/range/stock and once per `floor(gameDay)` (non-wall-time actor/horse scope). Test positioned known wild horse near existing Lakeside center; this is not native Lakeside pen animal. Container world save accepted and dedupe persisted. Never use boolean success as quest progress: same-day duplicate returns true when an item is still available and emits full toast; pen debit/tame is different and separate. No Q1 feed signal or task-level counter added. Owner may approve one typed domain event emitted only after native debit, map activity scope and idempotent progress; avoid toast consumer, no new reward/cost/default.

Market authority is village plain board `marketRows` not graded stall. One timestamp; same exact catalog item and unit; only buyable rows; no trade command or write. Counts are seed42 fixture, not live price promises; for graded comparison require exact grade keys and the owner-approved graded quote API.

```sh
cd w04-authority-20261213 && node --input-type=module <<'JS'
import {registerHooks} from 'node:module';import {readFileSync} from 'node:fs';import a from 'node:assert/strict';
registerHooks({load(u,c,n){if(u.startsWith('file:')&&u.endsWith('.json'))return{format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(u),'utf8')};return n(u,c)}});
const {createGame}=await import('./shared/create-game.ts'),{serializeState}=await import('./shared/save.ts'),{horseTreat,trustMap}=await import('./shared/world/horse-trust.ts'),{marketRows}=await import('./shared/market.ts'),{gameDay}=await import('./shared/world/horse-life.ts');
const opts={seed:42,mapId:'moontrail',worldV:2};let g=createGame(opts);
const lake=g.state.villages.find(v=>v.id==='lakeside');a.ok(lake);const hid=g.state.horses.find(h=>!h.tamed).id;
function near(){const h=g.state.horses.find(h=>h.id===hid);Object.assign(g.state.player.position,{x:lake.center.x,z:lake.center.z,y:g.heightAt(lake.center.x,lake.center.z)+1});for(const x of g.state.horses){x.x=lake.center.x+20;x.z=lake.center.z+20}Object.assign(h,{x:lake.center.x+1,z:lake.center.z});}
g.state.inventory=[{id:'feed',qty:3}];let take=[];for(let i=0;i<3;i++){near();g.state.simTime=(i+.1)*120;const ev=[];a.ok(horseTreat(g.state,ev));a.equal(horseTreat(g.state,ev),i<2);a.equal(ev.filter(e=>e.key==='toast.horse_trust_treat').length,1);a.equal(ev.filter(e=>e.key==='toast.horse_trust_full').length, i<2?1:0);take.push(trustMap(g.state)[hid]?.fed);if(i===0){g=createGame({...opts,save:serializeState(g.state)});near();let ev=[];horseTreat(g.state,ev);a.ok(ev.some(e=>e.key==='toast.horse_trust_full'))}}
a.deepEqual(take,[0,1,2]);a.equal(g.state.inventory.filter(x=>x.id==='feed').length,0);a.equal(trustMap(g.state)[hid].v,90);console.log('PASS native horse treat: three successful days, duplicate taps/reload, existing 3 feed debit, no new reward, day '+gameDay(g.state));
const cmp=createGame(opts),now=0;
const plain=(v)=>marketRows(cmp.state,v,now).find(r=>r.key==='fiber'&&r.buyable>0);
const first=['lakeside','ridge','meadow'].map(v=>({v,r:plain(v)})).filter(x=>x.r);a.ok(first.length>=2);
const snap=serializeState(cmp.state);
const ranks=['lakeside','ridge','meadow'].map(v=>({v,r:plain(v)})).filter(x=>x.r).sort((a,b)=>a.r.buy-b.r.buy||a.v.localeCompare(b.v));
a.equal(serializeState(cmp.state),snap);a.ok(ranks.every(x=>x.r.item===ranks[0].r.item));a.ok(ranks[0].r.buy<=ranks.at(-1).r.buy);console.log('PASS markets same plain catalog fiber, available only, single quote timestamp, unchanged save: '+JSON.stringify(ranks.map(x=>[x.v,x.r.buy,x.r.buyable])));
JS
```