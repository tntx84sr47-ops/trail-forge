# Authored map-scope candidate

Runtime source patched in memory only on extracted W04 candidate. Opt-in is authored `questMapScope:'authored'` and valid mapId; acceptance must reject an opted-in record with missing/unknown mapId before authoring/merge (this prototype uses only valid pairs). No changes to preexisting chapter points, world movement, schema, or claims keys. Future authored physical/historical points each need unique IDs and confirmed map ownership; do not retag existing chapters without auditing coherent save/travel paths. Run in workspace parent; prefix BASELINE=1 before node to verify reproduced bug.

```sh
cd w04-authority-20261213 && node --input-type=module <<'JS'
import {registerHooks,stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import a from 'node:assert/strict';
const fixtures=['fixture.mapScope.moon','fixture.mapScope.florida']; const guard=process.env.BASELINE!=='1';
registerHooks({load(url,c,n){
 if(url.endsWith('/shared/quest-sites.ts')&&guard){const s=readFileSync(new URL(url),'utf8').replace('  radius: number;','  radius: number;\n  questMapScope?: GameState[\'mapId\'];').replace('interface MapPoi {','interface MapPoi { mapId?: GameState[\'mapId\']; questMapScope?: \'authored\';').replace('id: p.id, signal: p.signal, x:',"id: p.id, signal: p.signal, ...(p.questMapScope === 'authored' && p.mapId ? { questMapScope: p.mapId } : {}), x:").replace('return sites.filter(s => {','return sites.filter(s => {\n    if (s.questMapScope !== undefined && s.questMapScope !== state.mapId) return false;');return {format:'module',shortCircuit:true,source:stripTypeScriptTypes(s)}}
 if(url.endsWith('.json')&&url.startsWith('file:')){const o=JSON.parse(readFileSync(new URL(url),'utf8'));
 if(url.endsWith('/data/world-map.json'))o.poi.push(...fixtures.map((id,i)=>({id,signal:'poi:'+id,x:50,z:50,radius:12,mapId:i?'florida':'moontrail',questMapScope:'authored'})));
 if(url.endsWith('/data/quests.json'))o.quests.push(...[...fixtures,'cart_tracks','sink'].map(id=>({id:'check:'+id,chapter:0,side:true,requires:[],when:'flag:fixture',steps:[{id:'go',goal:{signal:'poi:'+id,n:1}}]})));
 return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(o)}}
 return n(url,c)
}});
const {createGame}=await import('./shared/create-game.ts');
const {activeSites,questSites,tickQuestSites}=await import('./shared/quest-sites.ts');
const {ensureQuests,activate}=await import('./shared/quests.ts');

const {serializeState}=await import('./shared/save.ts');
let total=0;
for(const worldV of [1,2])for(const mapId of ['moontrail','florida']){
 const opts={seed:42,worldV,mapId};let g=createGame(opts);const wrong=fixtures[mapId==='moontrail'?1:0], own=fixtures[mapId==='moontrail'?0:1];
 ensureQuests(g.state).flags.fixture=true;activate(g.state,{events:[]});
 const ids=()=>activeSites(g.state).map(s=>s.id);
 a.ok(ids().includes('cart_tracks')&&ids().includes('sink'),'legacy behavior unchanged, both maps');
 a.equal(ids().includes(wrong),!guard);a.ok(ids().includes(own));
 const p=questSites(worldV).find(s=>s.id===wrong);Object.assign(g.state.player.position,{x:p.x,z:p.z,y:g.heightAt(p.x,p.z)+1});
 tickQuestSites(g.state,1,{events:[]});a.equal(typeof g.state.quests.done['check:'+wrong]==='number',!guard);a.equal(typeof g.state.quests.done['check:'+own]==='number',true);
 g=createGame({...opts,save:serializeState(g.state)});a.equal(typeof g.state.quests.done['check:'+wrong]==='number',!guard);a.equal(typeof g.state.quests.done['check:'+own]==='number',true);
 a.equal(ids().includes(wrong),!guard&&g.state.quests.active['check:'+wrong]!==undefined);total++;
}
console.log((guard?'CANDIDATE':'BASELINE')+' '+total+'/4 map/version combinations, overlap, native Q1 seam, save apply, legacy paired POIs unchanged.');
JS
```
