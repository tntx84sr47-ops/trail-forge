// Real Hub transport-level test fixture. Opt-in; no real family data, websocket server or external network.
// ACK is recorded separately from the business effect: current legacy switch may acknowledge no-op.
export async function runHubTwoClientRejoin(Hub,ledger,ledgerDiff) {
  let seed=7, now=1_000_000;
  const random=n=>Uint8Array.from({length:n},()=>((seed=(seed*1103515245+12345)&0x7fffffff)>>16)&255);
  const m=new Map();
  const store={get:async k=>m.get(k),put:async(k,v)=>{m.set(k,v)},del:async k=>{m.delete(k)}};
  const opts={now:()=>now,random};
  let hub=new Hub(store,opts);
  await hub.init();
  async function login(name,token) {
    const msgs=[];
    const h=hub.accept({send:d=>msgs.push(JSON.parse(d)),close:()=>{}});
    const send=o=>h.message(JSON.stringify(o));
    await send({t:'hello',v:2,name,profile:'adult',char:'hero',resume:false,...(token?{token}:{})});
    const w=msgs.find(x=>x.t==='welcome');
    if(!w)throw Error('QA05 missing welcome: '+name);
    return {msgs,send,close:h.close,id:w.playerId,token:w.token};
  }
  let a=await login('QA05-A'), b=await login('QA05-B');
  if(a.id===b.id)throw Error('QA05 fixture player IDs collided');
  await a.send({t:'createRoom',name:'QA05 two-client synthetic',mode:'family'});
  const code=a.msgs.find(x=>x.t==='room')?.room?.code;
  if(!code)throw Error('QA05 room create failed');
  await b.send({t:'joinRoom',code});
  if(!b.msgs.some(x=>x.t==='room'&&x.room?.code===code))throw Error('QA05 B join failed');
  function state(){
    const sim=hub.peekSim(code);
    if(!sim||sim.loadFailed)throw Error('QA05 world not loaded');
    return sim.game.state;
  }
  function balances(){
    const s=state();
    const acct=id=>id===s.activeId?s:s.slices[id];
    if(!acct(a.id)||!acct(b.id))throw Error('QA05 roster missing');
    return {a:acct(a.id).coins,b:acct(b.id).coins,family:s.market.family.coins};
  }
  const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  const rows=[];
  function row(name,checks,actual){rows.push({name,pass:Object.values(checks).every(Boolean),checks,actual});}
  const tx=(id,n)=>id+'.'+(10_000_000+n).toString(36)+'.'+n+'.qa05';
  async function cmd(client,seq,c){
    const from=client.msgs.length;
    await client.send({t:'cmd',seq,c});
    const response=client.msgs.slice(from).find(x=>x.seq===seq&&(x.t==='ack'||x.t==='reject'));
    if(!response)throw Error('QA05 missing command result for seq '+seq);
    return response.t;
  }
  const before=balances(), initialLedger=ledger(state());
  // ledgerDiff intentionally allows new unique IDs; for pure coin movement require both directions.
  const conserved=()=>{const current=ledger(state());return ledgerDiff(initialLedger,current).length===0&&ledgerDiff(current,initialLedger).length===0;};
  const recorded=(id,txId)=>state().market.seen.includes(txId)&&state().market.seenBy?.[id]?.ids.includes(txId)===true;
  if(before.a<10||before.b<10)throw Error('QA05 legacy fixture insufficient capital');
  const deposit={type:'familyPut',coins:5,txId:tx(a.id,1)};
  const ack1=await cmd(a,1,deposit);
  const once=balances(), expected={a:before.a-5,b:before.b,family:before.family+5};
  row('first transport deposit moves coins exactly once',{ack:ack1==='ack',effect:same(once,expected),recorded:recorded(a.id,deposit.txId),conserved:conserved()},{before,once,ack:ack1});
  if(!same(once,expected))throw Error('QA05 prerequisite deposit not applied');
  // Lose the acknowledged transport reply, persist, close both connections, start fresh Hub.
  // No tick advancement or test balance mutation.
  a.close();b.close();await hub.save();
  if(typeof m.get('sim:'+code)!=='string')throw Error('QA05 persisted world missing');
  const at=a.token,bt=b.token,aid=a.id,bid=b.id;
  now+=5_000;hub=new Hub(store,opts);await hub.init();
  a=await login('QA05-A',at);b=await login('QA05-B',bt);
  await a.send({t:'joinRoom',code});await b.send({t:'joinRoom',code});
  if(!a.msgs.some(x=>x.t==='room'&&x.room?.code===code)||!b.msgs.some(x=>x.t==='room'&&x.room?.code===code))throw Error('QA05 rejoin failed');
  const restored=balances();
  row('two token rejoin after Hub restart',{identity:a.id===aid&&b.id===bid,balances:same(restored,once),recorded:recorded(a.id,deposit.txId),conserved:conserved()},{restored});
  const ack2=await cmd(a,2,deposit);
  const repeated=balances();
  row('resend same txId with new transport seq',{noSecondDebit:same(repeated,restored),recorded:recorded(a.id,deposit.txId),conserved:conserved()},{repeated,ack:ack2});
  const freshTx=tx(b.id,2);
  const ack3=await cmd(b,3,{type:'familyPut',coins:3,txId:freshTx});
  const final=balances();
  row('other client fresh transaction remains usable',{ack:ack3==='ack',effect:same(final,{a:restored.a,b:restored.b-3,family:restored.family+3}),recorded:recorded(b.id,freshTx),priorRecorded:recorded(a.id,deposit.txId),conserved:conserved()},{final,ack:ack3});
  a.close();b.close();await hub.save();
  return rows;
}
