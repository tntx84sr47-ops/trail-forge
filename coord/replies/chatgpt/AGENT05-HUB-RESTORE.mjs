// Agent05: real Hub API fixture; run on a disposable in-memory Store, never a live family world.
// This file is intentionally outside the auto-discovered Vitest suite until LEAD review.
export async function runHubRestoreCases(Hub, preKey) {
  const rows=[];
  async function setup() {
    const m=new Map();
    const store={get:async k=>m.get(k),put:async(k,v)=>{m.set(k,v)},del:async k=>{m.delete(k)}};
    let seed=7, time=1_000_000;
    const random=n=>Uint8Array.from({length:n},()=>((seed=(seed*1103515245+12345)&0x7fffffff)>>16)&255);
    const hub=new Hub(store,{now:()=>time,random});
    await hub.init();
    async function login(name) {
      const msgs=[];
      const h=hub.accept({send:d=>msgs.push(JSON.parse(d)),close:()=>{}});
      const send=o=>h.message(JSON.stringify(o));
      await send({t:'hello',v:2,name,profile:'adult',char:'hero'});
      return {msgs,send};
    }
    const host=await login('QA05-Host');
    await host.send({t:'createRoom',name:'QA05 synthetic',mode:'family'});
    const code=host.msgs.find(x=>x.t==='room').room.code;
    const key='sim:'+code;
    await hub.save();
    const initial=m.get(key);
    if(typeof initial!=='string') throw Error('missing initial snapshot');
    return {hub,host,login,m,code,key,initial,advance:()=>{time+=100}};
  }
  const row=(name,checks,actual)=>rows.push({name,pass:Object.values(checks).every(Boolean),checks,actual});
  async function dirtyFixture(q) {
    const sim=q.hub.peekSim(q.code);
    await q.host.send({t:'cmd',seq:71,c:{type:'move',x:1,z:0}});
    // Deliberate test-only mutation makes exact persisted-byte comparison independent of movement timing.
    sim.game.state.coins+=17;
    const latest=sim.save();
    if(latest===q.initial) throw Error('dirty fixture unchanged');
    return latest;
  }
  const restore=(q,slot,confirm=q.code)=>q.host.send({t:'restoreWorld',code:q.code,slot,confirm});
  {
    const q=await setup();
    const latest=await dirtyFixture(q);
    await restore(q,1);
    const refused=q.host.msgs.some(x=>x.t==='error'&&x.k==='no_copy');
    await q.hub.save(); // intentionally no pump between refusal and the next save
    row('missing copy preserves pending autosave',{refused,latestSaved:q.m.get(q.key)===latest,stillLive:!!q.hub.peekSim(q.code)},
      {stillOld:q.m.get(q.key)===q.initial});
  }
  {
    const q=await setup();
    q.m.set(preKey(q.code,0),'NOT-A-ROOM-SNAPSHOT');
    await restore(q,0);
    row('corrupt copy refused before replacing live world',{
      originalPreserved:q.m.get(q.key)===q.initial,
      noSuccess:!q.host.msgs.some(x=>x.t==='worldRestored'),
      stillLive:!!q.hub.peekSim(q.code)
    },{storedCorrupt:q.m.get(q.key)==='NOT-A-ROOM-SNAPSHOT'});
  }
  {
    const q=await setup();
    const latest=await dirtyFixture(q);
    q.m.set(preKey(q.code,0),q.initial);
    // Three distinct inputs: valid selected copy, newer live state, and damaged original disk bytes.
    // Existing SAVE-SAFE-1 contract keeps damaged disk bytes even if an in-memory sim exists.
    const disk='QA05-DAMAGED-DISK-BYTES';
    q.m.set(q.key,disk);
    await restore(q,0);
    const undo=[...q.m].filter(([k])=>k.startsWith('simbad:'+q.code+':')||k.startsWith('simprev:'+q.code+':'));
    const latestUndo=undo.some(([,v])=>v===latest);
    const diskUndo=undo.some(([,v])=>v===disk);
    row('restore preserves both disk and pending live progress in undo',{
      chosenCopy:q.m.get(q.key)===q.initial,
      latestUndo,diskUndo,success:q.host.msgs.some(x=>x.t==='worldRestored')
    },{undoCount:undo.length,latestUndo,diskUndo});
  }
  {
    const q=await setup();
    const guest=await q.login('QA05-Guest');
    await guest.send({t:'joinRoom',code:q.code});
    q.m.set(preKey(q.code,0),q.initial);
    const before=q.m.get(q.key);
    await guest.send({t:'restoreWorld',code:q.code,slot:0,confirm:q.code});
    row('guest cannot restore host world',{
      denied:guest.msgs.some(x=>x.t==='error'&&x.k==='host_only'),
      storedUnchanged:q.m.get(q.key)===before,
      noSuccess:!guest.msgs.some(x=>x.t==='worldRestored')
    },{});
  }
  return rows;
}
