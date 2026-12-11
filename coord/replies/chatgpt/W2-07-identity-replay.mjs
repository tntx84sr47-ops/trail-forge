import {t as createGame} from './game/assets/create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// RoomSim.joinNow / rename / leave source at 37df006f: TS types erased.
// Narrow adapter ONLY: does not instantiate RoomSim, run Hub or authenticate sockets.
const SEED_HOST='p1';
class Lifecycle {
  constructor(game,seedFree=true){this.game=game;this.seedFree=seedFree;this.hostId=seedFree?null:game.state.activeId;}
  timed(fn){return fn();}
  joinNow(id,o){
    const st=this.game.state;
    if(this.seedFree){this.rename(SEED_HOST,id,o);this.hostId=id;this.seedFree=false;return true;}
    if(st.players[id]){this.game.setOnline(id,true);return true;}
    const ok=this.game.addPlayer(id,o);
    if(ok&&!this.hostId)this.hostId=id;
    return ok;
  }
  rename(from,to,o){const st=this.game.state;const m=st.players[from];delete st.players[from];st.players[to]={...m,id:to,profile:o.profile,char:o.char,online:true,host:true};st.activeId=to;}
  leave(id){this.log?.entries.push({k:'leave',id});this.timed(()=>this.game.setOnline(id,false));}
}
const o={profile:'adult',char:'hero'},rows=[];let fails=0;
const funds=g=>g.state.coins+Object.values(g.state.slices).reduce((n,s)=>n+s.coins,0);
const guest=(g,id)=>({coins:g.state.slices[id].coins,inventory:structuredClone(g.state.slices[id].inventory),online:g.state.players[id].online});
const restore=(g,seed)=>{const n=createGame({seed,worldV:2});assert.equal(n.deserialize(g.serialize()),true);return n;};
for(const seed of [42,43,44,2026])for(const profile of ['adult','child']){
 let g=createGame({seed,worldV:2}),a=new Lifecycle(g), row={seed,profile,cycles:[]};
 try{assert.ok(a.joinNow('host',o));assert.equal(g.state.coins,150);assert.ok(a.joinNow('guest',{profile,char:'jacqueline'}));assert.equal(funds(g),300);
 if(profile==='child'){assert.equal(g.command({type:'coinGift',to:'host',coins:10,txId:'public-child'},'guest'),false);assert.equal(funds(g),300);assert.equal(g.state.slices.guest.coins,150);assert.equal(g.command({type:'setFamily',on:true},'host'),true);assert.equal(g.state.familyMode,true);row.publicChildGiftRejected=true;}
 for(let i=0;i<3;i++){
  assert.equal(g.command({type:'coinGift',to:'host',coins:10,txId:`${seed}-${profile}-${i}`},'guest'),true);
  const before=guest(g,'guest');a.leave('guest');assert.equal(g.state.players.guest.online,false);
  assert.equal(g.command({type:'coinGift',to:'host',coins:10,txId:`offline-${i}`},'guest'),false);
  assert.equal(funds(g),300);assert.equal(g.state.slices.guest.coins,before.coins);
  g=restore(g,seed);a=new Lifecycle(g,false);assert.equal(g.state.players.guest.online,false);assert.ok(a.joinNow('guest',{profile,char:'jacqueline'}));
  assert.deepEqual(guest(g,'guest'),before);assert.equal(funds(g),300);row.cycles.push({i,host:g.state.coins,guest:g.state.slices.guest.coins,capital:structuredClone(g.state.market.capital),offlineRejected:true});
 }
 assert.equal(g.state.coins,180);assert.equal(g.state.slices.guest.coins,120);row.pass=true;
 }catch(e){fails++;row.error=String(e);row.pass=false;}
 rows.push(row);
}
// New distinct identities are legitimate separate grants, not the same-ID defect.
// This checks the persistence effect of successive leave/join, without emulating Hub admission.
const roster=[];
for(const seed of [42,43]){
 let g=createGame({seed,worldV:2}),a=new Lifecycle(g);a.joinNow('host',o);const progression=[];
 for(let i=0;i<12;i++){const id='member'+i;assert.ok(a.joinNow(id,o));a.leave(id);progression.push({joined:i+1,retained:Object.keys(g.state.players).length,online:Object.values(g.state.players).filter(p=>p.online).length,wallets:funds(g),bytes:Buffer.byteLength(g.serialize())});}
 g=restore(g,seed);assert.equal(Object.keys(g.state.players).length,13);assert.equal(funds(g),1950);roster.push({seed,progression,restoredMembers:Object.keys(g.state.players).length,restoredFunds:funds(g)});
}
fs.writeFileSync('identity-receipt.json',JSON.stringify({rows,roster},null,2)+'\n');console.log(JSON.stringify({pass:rows.length-fails,total:rows.length,cycles:rows.reduce((n,r)=>n+r.cycles.length,0),errors:rows.filter(r=>!r.pass),roster:roster.map(r=>({seed:r.seed,first:r.progression[0],last:r.progression.at(-1),restoredMembers:r.restoredMembers,restoredFunds:r.restoredFunds}))},null,2));if(fails)process.exitCode=1;
