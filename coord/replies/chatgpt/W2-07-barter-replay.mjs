import {t as createGame} from './game/assets/create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rows=[];
const qty=(s,id)=>s.inventory.filter(r=>r.id===id&&r.uid===undefined&&r.g===undefined&&r.dur===undefined).reduce((n,r)=>n+r.qty,0);
function setup(seed,scenario){const g=createGame({seed,worldV:2});const s=g.state;const v=s.villages[0],n=s.npcs.find(n=>n.villageId===v.id&&n.role==='trader');Object.assign(s.player.position,{x:n.x,y:n.y,z:n.z});s.inventory=structuredClone(scenario.inventory);g.command({type:'dialogOpen',npcId:n.id});g.command({type:'dialogTab',tab:'trade'});for(const [id,q] of Object.entries(scenario.give))g.command({type:'dialogTradeSet',side:'give',itemId:id,qty:q});for(const [id,q] of Object.entries(scenario.take))g.command({type:'dialogTradeSet',side:'take',itemId:id,qty:q});return {g,s,v};}
const scenarios=[
 {name:'split',inventory:[{id:'wood',qty:3},{id:'wood',qty:7}],give:{wood:8},take:{stone:1},accept:true},
 {name:'three-split',inventory:[{id:'wood',qty:2},{id:'wood',qty:3},{id:'wood',qty:5}],give:{wood:10},take:{stone:1},accept:true},
 {name:'mixed-materials',inventory:[{id:'wood',qty:3},{id:'wood',qty:7},{id:'fiber',qty:1},{id:'fiber',qty:5}],give:{wood:8,fiber:4},take:{stone:1},accept:true},
 {name:'single-stack',inventory:[{id:'wood',qty:10}],give:{wood:8},take:{stone:1},accept:true},
 {name:'graded-and-plain',inventory:[{id:'wood',qty:5,g:2},{id:'wood',qty:3},{id:'wood',qty:7}],give:{wood:8},take:{stone:1},accept:true},
 {name:'insufficient-plain',inventory:[{id:'wood',qty:2},{id:'wood',qty:3},{id:'wood',qty:20,g:2}],give:{wood:8},take:{stone:1},accept:false},
 {name:'unfair',inventory:[{id:'wood',qty:1}],give:{wood:1},take:{stone:100},accept:false},
];
for(const seed of [42,43,44,2026])for(const scenario of scenarios){let {g,s,v}=setup(seed,scenario);const ids=[...new Set([...Object.keys(scenario.give),...Object.keys(scenario.take)])];const snap=()=>({bag:Object.fromEntries(ids.map(k=>[k,qty(s,k)])),stock:Object.fromEntries(ids.map(k=>[k,v.stock[k]])),coins:s.coins,treasury:v.stock.coins,graded:structuredClone(s.inventory.filter(r=>r.g!==undefined)),offer:structuredClone(s.dialog.offer)});const before=snap();g.command({type:'dialogTradeConfirm'});const after=snap(),events=g.drainEvents().map(e=>e.key).filter(Boolean);let error=null;try{assert.equal(after.coins,before.coins);assert.equal(after.treasury,before.treasury);assert.deepEqual(after.graded,before.graded);if(scenario.accept){assert.ok(events.includes('toast.native_trade'));for(const id of ids){const delta=(scenario.take[id]??0)-(scenario.give[id]??0);assert.equal(after.bag[id]-before.bag[id],delta,`bag ${id}`);assert.equal(after.stock[id]-before.stock[id],-delta,`village ${id}`);}assert.deepEqual(after.offer,{give:{},take:{}});g.command({type:'dialogTradeConfirm'});assert.deepEqual(snap(),after);}else{assert.ok(!events.includes('toast.native_trade'));assert.deepEqual(after,before);}}catch(e){error=String(e);}rows.push({seed,name:scenario.name,before,after,events,error,pass:!error});}
fs.writeFileSync(process.argv[2]||'barter.json',JSON.stringify(rows,null,2)+'\n');console.log(JSON.stringify({pass:rows.filter(x=>x.pass).length,total:rows.length,fail:rows.filter(x=>!x.pass).map(x=>({seed:x.seed,name:x.name,error:x.error}))},null,2));if(rows.some(x=>!x.pass))process.exitCode=1;
