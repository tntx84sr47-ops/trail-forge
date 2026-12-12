// Agent05: exercise both existing writers in Hub.sim order, using injected functions.
export async function runSharedPreKeys(PreMigrate, keepPreMigration) {
  const code='QA05';
  const k=i=>'simpre:'+code+':'+i;
  const m=new Map();
  const st={get:async key=>m.get(key),put:async(key,v)=>{m.set(key,v);}};
  let time=10;
  const p=new PreMigrate(st,()=>time,'A');
  const simulatedRoom=(bytes)=>({loadFailed:false,restoredFrom:null,save:()=>bytes});
  const capture=async()=>({slot0:m.get(k(0)),slot1:m.get(k(1)),info:await p.info(code)});
  const rows=[];
  const row=(name,checks,actual)=>rows.push({name,pass:Object.values(checks).every(Boolean),checks,actual});
  // Different build: version writer takes the raw copy; post-load writer must not duplicate it.
  await p.beforeOpen(code,'W0');
  const changed=await keepPreMigration(st,()=>time,code,'W0',simulatedRoom('W0-normalized'));
  let state=await capture();
  row('new build both writers', {notDuplicated:!changed,slot0:state.slot0==='W0',slot1:state.slot1===undefined,listed:state.info.length===1},state);
  // Same build, subsequent load normalizes different raw bytes. The other writer rotates the
  // very same keys. Menu metadata must still correspond to the actual copies, or not advertise them.
  time=20;
  const same=await p.beforeOpen(code,'W1');
  const normalized=await keepPreMigration(st,()=>time,code,'W1',simulatedRoom('W1-normalized'));
  state=await capture();
  row('same-build normalization rotates shared slots', {
    expectedWriters:!same&&normalized,
    bytesPreserved:state.slot0==='W1'&&state.slot1==='W0',
    originalBuildLabelMatchesOriginalSlot:!state.info.some(x=>x.slot===0&&x.at===10),
    allExistingCopiesListed:state.info.length===2
  },state);
  // Following version change rotates again: stale metadata must not follow the wrong payload.
  time=30;
  const q=new PreMigrate(st,()=>time,'B');
  await q.beforeOpen(code,'W2');
  const after={slot0:m.get(k(0)),slot1:m.get(k(1)),info:await q.info(code)};
  row('next build after same-build normalization', {
    bytesPreserved:after.slot0==='W2'&&after.slot1==='W1',
    newestLabel:after.info.some(x=>x.slot===0&&x.at===30&&x.from==='A'&&x.to==='B'),
    previousNotMislabeledAsW0:!after.info.some(x=>x.slot===1&&x.at===10)
  },after);
  return rows;
}
