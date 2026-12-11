// Review-only actual Hub membership regression. Bundle on approved disposable checkout.
// Complements existing ACK-lost reconnect: explicit leave, switching rooms, kick persistence.
// Uses only synthetic accounts, no private data, production sockets, or test state mutation.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { Hub } from '../../../server/world/hub.ts';

async function exercise(scenario) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'w205-membership-'));
  const file=k=>path.join(dir,k.replace(/[^a-zA-Z0-9_-]/g,'_')+'.json');
  const store={
    async get(k){try{return fs.readFileSync(file(k),'utf8')}catch(e){if(e.code==='ENOENT')return undefined;throw e}},
    async put(k,v){fs.writeFileSync(file(k)+'.tmp',v);fs.renameSync(file(k)+'.tmp',file(k))},
    async del(k){fs.rmSync(file(k),{force:true})}
  };
  let seed=7, now=1000000;
  const opts={now:()=>now,random:n=>Uint8Array.from({length:n},()=>((seed=(seed*1103515245+12345)&0x7fffffff)>>16)&255)};
  let hub=new Hub(store,opts);
  const clients=new Set(), codes=new Set();
  const advance=()=>{now+=10000};
  async function login(name,token){
    const msgs=[];
    const h=hub.accept({send:d=>msgs.push(JSON.parse(d)),close:()=>{}});
    clients.add(h);
    const send=async m=>{advance();const at=msgs.length;await h.message(JSON.stringify(m));return msgs.slice(at)};
    const w=(await send({t:'hello',v:2,name,profile:'adult',char:'hero',resume:false,...(token?{token}:{})})).find(x=>x.t==='welcome');
    assert.ok(w?.playerId&&w.token,'welcome');
    return {id:w.playerId,token:w.token,name,send};
  }
  async function create(c){
    const r=await c.send({t:'createRoom',name:'W205 '+c.name,mode:'family'});
    const code=r.find(x=>x.t==='room')?.room?.code;
    assert.ok(code,'room created');codes.add(code);return code;
  }
  async function join(c,code){
    const r=await c.send({t:'joinRoom',code});
    assert.ok(r.some(x=>x.t==='room'&&x.room?.code===code),'join accepted');
  }
  function state(code){
    const sim=hub.peekSim(code);assert.ok(sim&&!sim.loadFailed,'live loaded room');return sim.game.state;
  }
  function account(s,id){const a=s.activeId===id?s:s.slices[id];assert.ok(a,'account retained');return a}
  function snapshot(code,id){
    const s=state(code),a=account(s,id);
    return JSON.parse(JSON.stringify({coins:a.coins,inventory:a.inventory,equipment:a.equipment,equipQ:a.equipQ,
      family:s.market.family.coins,capital:s.market.capital?.m?.includes(id),
      playerPresent:!!s.players[id]}));
  }
  const same=(a,b)=>assert.deepEqual(a,b,'same identity inventory/equipment/coins/family/marker');
  const txSeen=(code,id,tx)=>{const m=state(code).market;return m.seen.includes(tx)&&m.seenBy?.[id]?.ids.includes(tx)===true};
  async function restart(){
    for(const h of clients)h.close();clients.clear();
    await hub.save();await hub.save();
    for(const code of codes)hub.peekSim(code)?.dispose();
    hub=new Hub(store,opts);await hub.init();
  }
  async function deposit(c,code,tx,seq,qty){
    const before=snapshot(code,c.id);
    const msgs=await c.send({t:'cmd',seq,c:{type:'familyPut',coins:qty,txId:tx}});
    assert.ok(msgs.some(x=>x.t==='ack'&&x.seq===seq),'real transaction ACK');
    const after=snapshot(code,c.id);
    assert.equal(after.coins,before.coins-qty);assert.equal(after.family,before.family+qty);
    assert.ok(txSeen(code,c.id,tx));return after;
  }
  async function replay(c,code,tx,expected){
    const result=await c.send({t:'cmd',seq:99,c:{type:'familyPut',coins:5,txId:tx}});
    assert.ok(result.some(x=>x.seq===99&&(x.t==='ack'||x.t==='reject')),'replay got response');
    same(snapshot(code,c.id),expected);assert.ok(txSeen(code,c.id,tx),'original receipt retained');
  }
  try{
    await hub.init();
    let host=await login('Host'),guest=await login('Guest');
    const code=await create(host);await join(guest,code);
    const originalGuest=guest.id, originalHost=host.id;
    const tx=guest.id+'.'+(10000000).toString(36)+'.1.qa05';
    const expected=await deposit(guest,code,tx,1,5);
    assert.ok(expected.playerPresent,'original member exists');
    if(scenario==='leave-rejoin'){
      for(let i=0;i<3;i++){
        await guest.send({t:'leaveRoom'});
        assert.equal(state(code).players[guest.id]?.online,false,'explicit leave sleeps member');
        same(snapshot(code,guest.id),expected);
        await join(guest,code);same(snapshot(code,guest.id),expected);
      }
    }else if(scenario==='switch-room'){
      const other=await create(guest);
      assert.notEqual(other,code);
      assert.equal(state(code).players[guest.id]?.online,false,'switch sleeps original member');
      same(snapshot(code,guest.id),expected);
      const otherStart=snapshot(other,guest.id);
      await join(guest,code);same(snapshot(code,guest.id),expected);
      await join(guest,other);same(snapshot(other,guest.id),otherStart);
      await join(guest,code);same(snapshot(code,guest.id),expected);
    }else if(scenario==='kick'){
      const result=await host.send({t:'kick',id:guest.id});
      assert.ok(!result.some(x=>x.t==='error'),'kick accepted');
      assert.equal(state(code).players[guest.id]?.online,false,'kicked slice asleep');
      same(snapshot(code,guest.id),expected);
      const refusal=await guest.send({t:'joinRoom',code});
      assert.ok(refusal.some(x=>x.t==='error'&&x.k==='kicked'),'same token blocked');
    }else throw Error('unknown scenario');
    await restart();
    host=await login('Host',host.token);guest=await login('Guest',guest.token);
    assert.equal(host.id,originalHost);assert.equal(guest.id,originalGuest);
    await join(host,code);
    same(snapshot(code,guest.id),expected);
    assert.ok(txSeen(code,guest.id,tx),'receipt persisted after restart');
    if(scenario==='kick'){
      const refusal=await guest.send({t:'joinRoom',code});
      assert.ok(refusal.some(x=>x.t==='error'&&x.k==='kicked'),'kick persisted across restart');
      const denied=await guest.send({t:'cmd',seq:99,c:{type:'familyPut',coins:5,txId:tx}});
      assert.ok(!denied.some(x=>x.t==='ack'&&x.seq===99),'kicked guest cannot send room command');
      same(snapshot(code,guest.id),expected);
    }else{
      await join(guest,code);same(snapshot(code,guest.id),expected);
      await replay(guest,code,tx,expected);
      await deposit(guest,code,guest.id+'.'+(10000001).toString(36)+'.2.qa05',2,3);
    }
    return {scenario,pass:true,identity:originalGuest,room:code};
  }finally{
    for(const h of clients)h.close();
    for(const code of codes)hub.peekSim(code)?.dispose();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
const results=[];
for(const scenario of ['leave-rejoin','switch-room','kick']){
  try{results.push(await exercise(scenario))}catch(e){results.push({scenario,pass:false,error:String(e?.stack??e)})}
}
console.log('W205_MEMBERSHIP_REJOIN '+JSON.stringify(results));
if(results.length!==3||results.some(x=>!x.pass))process.exitCode=1;
