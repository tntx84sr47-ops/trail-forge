// Review-only full Hub regression. No live data, no socket listener, no install or deploy.
// Bundle this entry using the existing repository esbuild on an approved disposable checkout.
// Requires actual Hub, RoomSim, and game implementation; not the extracted-method illustration.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { Hub } from '../../../server/world/hub.ts';

const cases = ['none','meta:before','meta:after','meta:bak:before','meta:bak:after','A:before','A:after','B:before','B:after'];
async function exercise(scenario) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'w2-05-hub-'));
  let seed = 7, now = 1000000, fault = null, injected = false;
  const random = n => Uint8Array.from({length:n}, () => ((seed=(seed*1103515245+12345)&0x7fffffff)>>16)&255);
  const file = k => path.join(dir,k.replace(/[^a-zA-Z0-9_-]/g,'_')+'.json');
  const store = {
    async get(k) { try { return fs.readFileSync(file(k),'utf8'); } catch(e) { if(e.code==='ENOENT')return undefined; throw e; } },
    async put(k,v) {
      if(!injected && fault?.key===k && fault.phase==='before') { injected=true; throw Error('W205-INJECTED'); }
      fs.writeFileSync(file(k)+'.tmp',v);
      fs.renameSync(file(k)+'.tmp',file(k));
      if(!injected && fault?.key===k && fault.phase==='after') { injected=true; throw Error('W205-INJECTED'); }
    },
    async del(k) { fs.rmSync(file(k),{force:true}); }
  };
  const hub = new Hub(store,{now:()=>now,random});
  const clients = [];
  const codes = [];
  try {
    await hub.init();
    async function owner(name) {
      const msgs=[];
      const h=hub.accept({send:d=>msgs.push(JSON.parse(d)),close:()=>{}});
      const send=m=>h.message(JSON.stringify(m));
      clients.push(h);
      await send({t:'hello',v:2,name,profile:'adult',char:'hero',resume:false});
      const w=msgs.find(m=>m.t==='welcome');
      assert.ok(w?.playerId && w.token,'welcome');
      await send({t:'createRoom',name:'W205 '+name,mode:'family'});
      const code=msgs.find(m=>m.t==='room')?.room?.code;
      assert.ok(code,'createRoom');
      codes.push(code);
      return {id:w.playerId,token:w.token,code,msgs,send};
    }
    const a=await owner('QA-A'), b=await owner('QA-B');
    assert.notEqual(a.code,b.code);
    assert.notEqual(a.id,b.id);
    await hub.save();
    await hub.save(); // settle initial played metadata before the new transaction
    const keys=['meta','meta:bak','sim:'+a.code,'sim:'+b.code];
    const before=Object.fromEntries(await Promise.all(keys.map(async k=>[k,await store.get(k)])));
    assert.ok(keys.every(k=>typeof before[k]==='string'),'all initial records present');
    now+=10000;
    for(const [i,c] of [a,b].entries()) {
      const sim=hub.peekSim(c.code);
      assert.ok(sim && !sim.loadFailed);
      const account=()=>sim.game.state.activeId===c.id?sim.game.state:sim.game.state.slices[c.id];
      const old=account().coins;
      const family=sim.game.state.market.family.coins;
      assert.ok(old>=5,'legacy funded fixture required');
      const txId=c.id+'.'+(10000000+i).toString(36)+'.'+i+'.qa05';
      const at=c.msgs.length;
      await c.send({t:'cmd',seq:1,c:{type:'familyPut',coins:5,txId}});
      assert.ok(c.msgs.slice(at).some(m=>m.t==='ack'&&m.seq===1),'transaction ACK');
      assert.equal(account().coins,old-5,'real debit');
      assert.equal(sim.game.state.market.family.coins,family+5,'real family credit');
      const atChat=c.msgs.length;
      await c.send({t:'chat',ch:'all',text:'qa retry marker'});
      assert.ok(c.msgs.slice(atChat).some(m=>m.t==='chat'&&m.msg?.text==='qa retry marker'),'real roster chat change');
    }
    const targetA=hub.peekSim(a.code).save(), targetB=hub.peekSim(b.code).save();
    assert.notEqual(targetA,before['sim:'+a.code],'room A changed');
    assert.notEqual(targetB,before['sim:'+b.code],'room B changed');
    if(scenario!=='none') {
      const p=scenario.lastIndexOf(':');
      const label=scenario.slice(0,p);
      fault={key:label==='A'?'sim:'+a.code:label==='B'?'sim:'+b.code:label,phase:scenario.slice(p+1)};
    }
    let caught=false;
    try { await hub.save(); } catch(e) { assert.equal(e.message,'W205-INJECTED'); caught=true; }
    assert.equal(caught,scenario!=='none','failure propagated');
    assert.equal(injected,scenario!=='none','fault reached');
    fault=null;
    await hub.save(); // no pump, tick, command, chat, or close between attempts
    const roster=JSON.parse(await store.get('meta'));
    const backup=JSON.parse(await store.get('meta:bak'));
    const hasMarker=(m,c)=>m.rooms[c.code]?.chat?.some(x=>x.from===c.id&&x.text==='qa retry marker')===true;
    const checks={
      primaryRoster:[a,b].every(c=>hasMarker(roster,c)),
      backupRoster:[a,b].every(c=>hasMarker(backup,c)),
      roomA:(await store.get('sim:'+a.code))===targetA,
      roomB:(await store.get('sim:'+b.code))===targetB,
    };
    return {scenario,pass:Object.values(checks).every(Boolean),checks};
  } finally {
    for(const h of clients)h.close();
    for(const c of codes)hub.peekSim(c)?.dispose();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
const results=[];
for(const scenario of cases) {
  try { results.push(await exercise(scenario)); }
  catch(e) { results.push({scenario,pass:false,error:String(e?.stack??e)}); }
}
console.log('W205_HUB_SAVE_RETRY '+JSON.stringify(results));
if(results.length!==cases.length || results.some(r=>!r.pass))process.exitCode=1;
