// Supplement to AGENT05-ROTATION-RECOVERY-CANDIDATE.mjs, apply after its exact replacement.
export const cleanupBefore="      await this.store.put(key, '');";
export const cleanupAfter="      if (this.store.del) await this.store.del(key);\n      else await this.store.put(key, '');";
export async function runCleanupCrashMatrix(PreMigrate) {
  const rows=[];
  // Same six writes, but operation six is a real delete when supported.
  for(const canDelete of [true,false])for(const phase of ['before','after'])for(let failAt=1;failAt<=6;failAt++){
    const code='QA05', pre=i=>'simpre:'+code+':'+i, key=pre('info')+':pending', ver='simver:'+code;
    const m=new Map([[pre(0),'W1'],[pre(1),'W0'],[ver,'A'],[pre('info'),JSON.stringify([{slot:0,from:'P',to:'A',at:1}])]]);
    let n=0,armed=true;
    const op=fn=>{const fault=armed&&++n===failAt;if(fault&&phase==='before')throw Error('injected');fn();if(fault&&phase==='after')throw Error('injected')};
    const store={get:async k=>m.get(k),put:async(k,v)=>op(()=>m.set(k,v))};
    if(canDelete)store.del=async k=>op(()=>m.delete(k));
    let failed=false;
    try{await new PreMigrate(store,()=>2,'B').beforeOpen(code,'W2')}catch(e){if(e.message!=='injected')throw e;failed=true}
    armed=false;
    const p=new PreMigrate(store,()=>3,'B');
    await p.beforeOpen(code,'W2');
    const info=await p.info(code);
    const checks={failed,previous:m.get(pre(1))==='W1',newest:m.get(pre(0))==='W2',stamp:m.get(ver)==='B',
      provenance:info[0]?.from==='A'&&info[0]?.to==='B'&&info[1]?.from==='P'&&info[1]?.to==='A',
      cleaned:canDelete?!m.has(key):!m.get(key)};
    rows.push({canDelete,phase,failAt,pass:Object.values(checks).every(Boolean),checks});
  }
  return rows;
}
