# W04 first Florentia actor seam, no production placement

Actual Node v24 proof on root extracted staged candidate; native site/queue/save, fixture authority injects only valid interaction events; no real NPC/UI/network. Unique `fixture.w04.florentia.v1` namespace. Return seam validates explicit target+map+finite range (NaN and out-of-range rejected). POI requires host map even if stale test activation flag restored. Historical locale copy separate. One owner decision: approve a named existing interaction-producer path/actor/POI+seed assignment for one isolated W04 review on that engine branch, or keep fixture-only. Suggested paths (not approved) are `data/world-map.json`, `data/quests.json`, owning current NPC dispatch in `shared/create-game.ts` or existing WORLD/story command extension, and content locale paths; ITEMS owes no new economic mechanics, existing recipe unchanged. Current main source has no target actor producer or staged craft authority fix.

```sh
cd w04-authority-20261213 && node --input-type=module <<'JS'
import {registerHooks,stripTypeScriptTypes} from 'node:module'; import {readFileSync} from 'node:fs'; import a from 'node:assert/strict';
const namespace='fixture.w04.florentia.v1', id=namespace+'.supply', actor=namespace+'.manager', map='moontrail', flag=namespace+'.enabled';
const point={id:namespace+'.approach',x:-125,z:260,radius:15,mapId:map,signal:'poi:'+namespace+'.approach'};
registerHooks({load(url,c,n){if(url.endsWith('/shared/quest-sites.ts')){const s=readFileSync(new URL(url),'utf8').replace('return sites.filter(s => {','return sites.filter(s => {\n    if (s.id === '+JSON.stringify(point.id)+' && state.mapId !== '+JSON.stringify(map)+') return false;'); return {format:'module',shortCircuit:true,source:stripTypeScriptTypes(s)}}if(url.endsWith('.json')&&url.startsWith('file:')){const o=JSON.parse(readFileSync(new URL(url),'utf8'));if(url.endsWith('/data/world-map.json'))o.poi.push(point);if(url.endsWith('/data/quests.json'))o.quests.push({id,chapter:0,side:true,requires:[],when:'flag:'+flag,steps:[['visit',point.signal],['request','talk:'+actor],['craft','craft:cloth'],['report','talk:'+actor]].map(([id,signal])=>({id,goal:{signal,n:1}}))});return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(o)};}return n(url,c)}});
const {createGame}=await import('./shared/create-game.ts');const {serializeState}=await import('./shared/save.ts');const {activate,ensureQuests}=await import('./shared/quests.ts');
for(const family of [true,false]){const opts={seed:42,mapId:map,worldV:2};let g=createGame(opts);g.state.familyMode=family;
const q=()=>ensureQuests(g.state),phase=()=>q().active[id]?.step,events=[];const tick=(n)=>{for(let i=0;i<n;i++){g.tick(.05);events.push(...g.drainEvents())}};
const at=(x,z)=>Object.assign(g.state.player.position,{x,z,y:g.heightAt(x,z)+1});
const activateOnMap=()=>{if(g.state.mapId===map){q().flags[flag]=true;activate(g.state,{events:[]})}};
const interactFixture=(target)=>{const p=g.state.player.position;if(g.state.mapId!==map||!q().flags[flag]||target!==actor||!(Math.hypot(p.x-point.x,p.z-point.z)<=3))return false;g.events.push({type:'interact',targetId:actor});return true};
g.state.inventory=[{id:'fiber',qty:4}];activateOnMap();a.equal(phase(),'visit');at(point.x,point.z);a.ok(interactFixture(actor));tick(22);a.equal(phase(),'request');
g.state.player.position.x=NaN;a.equal(interactFixture(actor),false);at(point.x+4,point.z);a.equal(interactFixture(actor),false);at(point.x,point.z);a.equal(interactFixture('wrong'),false);g.command({type:'questSignal',key:'talk:'+actor});tick(2);a.equal(phase(),'request');a.ok(interactFixture(actor));tick(2);a.equal(phase(),'craft');
g.command({type:'craftQueue',recipeId:'craft_cloth',qty:1});a.equal(g.state.craftQueue.length,1);g=createGame({...opts,save:serializeState(g.state)});a.equal(phase(),'craft');a.equal(g.state.craftQueue.length,1);tick(100);a.equal(events.filter(e=>e.type==='craft'&&e.item==='cloth').length,1);a.equal(phase(),'report');
g=createGame({...opts,save:serializeState(g.state)});a.equal(phase(),'report');at(point.x,point.z);a.ok(interactFixture(actor));tick(2);a.equal(phase(),undefined);a.equal(typeof q().done[id],'number');a.equal(g.state.inventory.find(x=>x.id==='cloth')?.qty,1);a.deepEqual(q().claimed,{});
g=createGame({...opts,save:serializeState(g.state)});at(point.x,point.z);a.ok(interactFixture(actor));tick(2);a.equal(events.filter(e=>e.name==='quest_done').length,1);
g=createGame({...opts,mapId:'florida'});activateOnMap();at(point.x,point.z);a.equal(interactFixture(actor),false);tick(22);a.equal(phase(),undefined);q().flags[flag]=true;activate(g.state,{events:[]});tick(22);a.equal(phase(),'visit');console.log('PASS Family='+family+' staged native map-site→guarded fixture request→real one craft→guarded report, lossless reload, no foreign activation');
}
JS
```
