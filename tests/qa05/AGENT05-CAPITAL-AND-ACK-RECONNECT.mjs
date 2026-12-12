// Opt-in QA05 integration regression. Requires actual shared game modules; NOT run by V8 stub replay.
// Reuse existing E02 and economy-parity tests for normal replay rather than duplicate those suites.
export function runActualCapitalRoundtrip({createGame,serializeState,deserializeSave,applySaveBlob}) {
  const rows=[];
  for(const worldV of [1,2]) {
    const g=createGame({seed:11,worldV,mapId:'moontrail'});
    g.command({type:'newGame',mapId:'florida',character:'hero',companion:false});
    // Synthetic spending, not real trading or first-hour gameplay.
    g.state.coins=7;
    const village=g.state.villages[0];
    if(!village) throw Error('QA05 missing village');
    village.stock.coins=1;
    const expected={coins:g.state.coins,treasuries:g.state.villages.map(v=>[v.id,v.stock.coins])};
    const code=serializeState(g.state);
    const blob=deserializeSave(code);
    if(!blob) throw Error('QA05 unreadable generated save');
    const fresh=createGame({seed:11,worldV,mapId:'florida'});
    applySaveBlob(fresh.state,blob);
    const actual={coins:fresh.state.coins,treasuries:fresh.state.villages.map(v=>[v.id,v.stock.coins])};
    const checks={coins:actual.coins===expected.coins,treasuries:JSON.stringify(actual.treasuries)===JSON.stringify(expected.treasuries)};
    rows.push({name:'newGame -> spend -> solo reload v'+worldV,pass:Object.values(checks).every(Boolean),checks,expected,actual});
    const again=deserializeSave(serializeState(fresh.state));
    if(!again)throw Error('QA05 second save unreadable');
    const third=createGame({seed:11,worldV,mapId:'florida'});
    applySaveBlob(third.state,again);
    const stable={coins:third.state.coins===fresh.state.coins,treasuries:JSON.stringify(third.state.villages.map(v=>[v.id,v.stock.coins]))===JSON.stringify(actual.treasuries)};
    rows.push({name:'second reload is idempotent v'+worldV,pass:Object.values(stable).every(Boolean),checks:stable});
  }
  return rows;
}

// Reuse LEAD phaseA setup. Unlike existing parity tests, replay the SAME acknowledged
// sale across a server snapshot boundary, then allow a fresh transaction to succeed.
export function runAckLostReconnect({RoomSim,MEMBERS,phaseA,at,fairPrice,economyPrint,ledger,ledgerDiff}) {
  const r=new RoomSim({seed:430});
  for(const m of MEMBERS)r.join(m.id,{profile:m.profile,char:m.char});
  const u=phaseA(r);
  at(r,'kid',u.dadShop);
  const id='kid.'+(10_000_000).toString(36)+'.0.qa05';
  const cmd={type:'shopBuy',uid:u.dadShop,item:'wood',qty:1,price:fairPrice('wood'),txId:id};
  const first=r.command('kid',cmd);
  if(!first.ok)throw Error('QA05 prerequisite sale refused; do not interpret as dedup pass');
  const once=economyPrint(r.game.state);
  const l0=ledger(r.game.state);
  const saved=r.save();
  const r2=new RoomSim({seed:430,save:saved});
  for(const m of MEMBERS)r2.join(m.id,{profile:m.profile,char:m.char});
  const restored=economyPrint(r2.game.state);
  const duplicate=r2.command('kid',cmd);
  const after=economyPrint(r2.game.state);
  const diff=ledgerDiff(l0,ledger(r2.game.state));
  const checks={restoreEqual:once===restored,duplicateRefused:!duplicate.ok,unchanged:after===restored,ledgerEqual:diff.length===0};
  const rows=[{name:'ack lost across snapshot and rejoin',pass:Object.values(checks).every(Boolean),checks,diff}];
  const next=r2.command('kid',{...cmd,txId:'kid.'+(10_000_001).toString(36)+'.1.qa05'});
  const fresh={accepted:next.ok===true,economyChanged:economyPrint(r2.game.state)!==after};
  rows.push({name:'fresh sale after replay',pass:Object.values(fresh).every(Boolean),checks:fresh});
  return rows;
}
