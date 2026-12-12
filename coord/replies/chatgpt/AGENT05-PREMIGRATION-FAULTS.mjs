// Agent 05: independent acceptance fixture. No production state or external Store.
// Run with the actual PreMigrate export, not a second implementation.
export async function runPreMigrationFaults(PreMigrate) {
  const rows = [];
  const room = 'QA05';
  const live = 'sim:' + room;
  const ver = 'simver:' + room;
  const pre = i => 'simpre:' + room + ':' + i;
  const info = pre('info');
  const entries = [
    [live, 'W2'], [ver, 'A'], [pre(0), 'W1'], [pre(1), 'W0'],
    [info, JSON.stringify([{slot:0,from:'P',to:'A',at:1},{slot:1,from:'O',to:'P',at:0}])]
  ];
  function store(initial = entries) {
    const m = new Map(initial);
    let failAt = 0, writes = 0;
    return {
      m,
      arm(n) { failAt = n; writes = 0; },
      get: async k => m.get(k),
      put: async (k,v) => {
        if (++writes === failAt) throw new Error('QA05 injected write failure');
        m.set(k,v);
      },
      del: async k => { m.delete(k); }
    };
  }
  async function throws(fn) {
    try { await fn(); return false; }
    catch(e) { if (e.message !== 'QA05 injected write failure') throw e; return true; }
  }
  function row(name, checks, actual) {
    rows.push({name, pass:Object.values(checks).every(Boolean), checks, actual});
  }
  for (let fault=0; fault<=4; fault++) {
    const st=store(), p=new PreMigrate(st,()=>2,'B');
    let injected=false;
    if(fault) {
      st.arm(fault);
      injected=await throws(()=>p.beforeOpen(room,'W2'));
      st.arm(0);
    }
    await p.beforeOpen(room,'W2');
    const records=await p.info(room);
    const snap={live:st.m.get(live), newest:st.m.get(pre(0)), previous:st.m.get(pre(1)), stamp:st.m.get(ver), records};
    row('beforeOpen put '+fault+' (0=no fault)', {
      injection:!fault||injected, live:snap.live==='W2', newest:snap.newest==='W2',
      previous:snap.previous==='W1', stamp:snap.stamp==='B',
      metadata:JSON.stringify(records)===JSON.stringify([{slot:0,from:'A',to:'B',at:2},{slot:1,from:'P',to:'A',at:1}])
    },snap);
  }
  {
    const st=store(), p=new PreMigrate(st,()=>3,'A');
    const a=await p.restore(room,0), b=await p.restore(room,0);
    const undo=[...st.m].filter(([k])=>k.startsWith('simbad:'+room+':'));
    row('same-clock repeated restore', {
      accepted:a===true, repeatSafe:b===true||b===false,
      live:st.m.get(live)==='W1', originalUndo:undo.some(([,v])=>v==='W2')
    },{undo,live:st.m.get(live)});
  }
  {
    const st=store(), p=new PreMigrate(st,()=>3,'A');
    const before=JSON.stringify([...st.m]);
    const outcomes=await Promise.all([-1,2,0.5,NaN].map(slot=>p.restore(room,slot)));
    row('invalid slots do not mutate storage', {
      refused:outcomes.every(x=>x===false), unchanged:JSON.stringify([...st.m])===before
    },{outcomes});
  }
  for (let fault=1; fault<=2; fault++) {
    const st=store(), p=new PreMigrate(st,()=>3,'A');
    st.arm(fault);
    const injected=await throws(()=>p.restore(room,0));
    const liveAfterFault=st.m.get(live);
    st.arm(0);
    const ok=await p.restore(room,0);
    const undo=[...st.m].filter(([k])=>k.startsWith('simbad:'+room+':'));
    row('restore put '+fault+' then retry', {
      injection:injected, liveAfterFault:liveAfterFault==='W2', restored:ok&&st.m.get(live)==='W1',
      originalUndo:undo.some(([,v])=>v==='W2')
    },{liveAfterFault,undo,live:st.m.get(live)});
  }
  return rows;
}
