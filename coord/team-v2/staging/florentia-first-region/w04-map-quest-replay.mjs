// Scratch-only reproduction. Apply W04-CRAFT-AUTHORITY.patch first and copy this file to the repo root.
// Node 24: node w04-map-quest-replay.mjs; TF_REVIEW_MAP=florida node w04-map-quest-replay.mjs
// Florida success reproduces cross-map leakage, not a gameplay acceptance.
import {registerHooks} from 'node:module'; import {readFileSync} from 'node:fs'; import a from 'node:assert/strict';
const id='fixture.w04_moontrail';
registerHooks({load(url,c,n){if(url.endsWith('.json')&&url.startsWith('file:')){const o=JSON.parse(readFileSync(new URL(url),'utf8'));if(url.endsWith('/data/quests.json'))o.quests.push({id,chapter:0,side:true,requires:[],when:'flag:fixture.w04',steps:[['visit','poi:cart_tracks'],['craft','craft:cloth'],['tour','poi:breakwood_ruins'],['report_at_marker','poi:cart_tracks']].map(([id,signal])=>({id,goal:{signal,n:1}}))});return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(o)};}return n(url,c)}});
const {createGame}=await import('./shared/create-game.ts'); const {serializeState}=await import('./shared/save.ts'); const {activeSites}=await import('./shared/quest-sites.ts');const {ensureQuests,activate}=await import('./shared/quests.ts');
for(const familyMode of [true,false]){
const opts={seed:42,mapId:process.env.TF_REVIEW_MAP ?? 'moontrail',worldV:2};let g=createGame(opts);g.state.familyMode=familyMode;
const st=()=>g.state.quests?.active[id]?.step;
const qty=k=>g.state.inventory.filter(x=>x.id===k).reduce((sum,x)=>sum+x.qty,0);
const pulse=(n)=>{let ev=[];for(let i=0;i<n;i++){g.tick(.05);ev.push(...g.drainEvents())}return ev};
const at=(x,z)=>Object.assign(g.state.player.position,{x,z,y:g.heightAt(x,z)+1});
const go=k=>{let s=activeSites(g.state).find(s=>s.id===k);a.ok(s,k);at(s.x,s.z);pulse(22)};
ensureQuests(g.state).flags['fixture.w04']=true;activate(g.state,{events:[]});
a.equal(st(),'visit');at(-440,-120);pulse(22);a.equal(st(),'visit');
go('cart_tracks');a.equal(st(),'craft');g.state.inventory=[{id:'fiber',qty:4}];g.command({type:'craftQueue',recipeId:'craft_cloth',qty:1});a.equal(qty('fiber'),0);
g=createGame({...opts,save:serializeState(g.state)});a.equal(st(),'craft');a.equal(g.state.craftQueue.length,1);
const out=pulse(100).filter(e=>e.type==='craft'&&e.item==='cloth');a.equal(out.length,1);a.equal(qty('cloth'),1);a.equal(st(),'tour');
go('breakwood_ruins');a.equal(st(),'report_at_marker');g=createGame({...opts,save:serializeState(g.state)});a.equal(st(),'report_at_marker');go('cart_tracks');a.equal(st(),undefined);a.equal(typeof g.state.quests.done[id],'number');a.equal(qty('cloth'),1);
g=createGame({...opts,save:serializeState(g.state)});a.equal(st(),undefined);at(-125,260);a.equal(pulse(22).filter(e=>e.name==='quest_done').length,0);
console.log('PASS family='+familyMode+' map='+opts.mapId+' two native Moontrail-tagged locations, actual queue+per-tick drain, 3 full save reloads and distinct-return claim')
}
