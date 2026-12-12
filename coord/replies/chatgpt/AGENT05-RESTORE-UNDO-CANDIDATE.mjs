// QA05 review-only exact replacement; no changes to server source.
export const before = "    if (current !== undefined) await this.store.put(`simbad:${code}:${this.now()}`, current);";
export const after = "    if (current === copy) return true; // repeated restore is a no-op\n    if (current !== undefined) {\n      let at = this.now();\n      let key = `simbad:${code}:${at}`;\n      // Sequential restore: never overwrite a distinct earlier undo at the same clock tick.\n      // Concurrent callers still require the Hub's per-room serialization.\n      let previous = await this.store.get(key);\n      while (previous !== undefined && previous !== current) {\n        key = `simbad:${code}:${++at}`;\n        previous = await this.store.get(key);\n      }\n      if (previous === undefined) await this.store.put(key, current);\n    }";
export async function runRestoreUndoCases(PreMigrate) {
  const results=[];
  for(const scenario of ['repeat-same','alternate-slots','existing-identical-undo','existing-different-undo','write-fail-retry','missing-slot','already-at-copy']) {
    const code='QA05', sim='sim:'+code, base='simbad:'+code+':1000';
    const m=new Map([[sim,'LIVE'],['simpre:'+code+':0','COPY0'],['simpre:'+code+':1','COPY1']]);
    let fail=false;
    const store={get:async k=>m.get(k),put:async(k,v)=>{if(fail&&k===sim){fail=false;throw Error('injected')}m.set(k,v)}};
    const p=new PreMigrate(store,()=>1000,'A');
    let checks={};
    const undos=()=>[...m].filter(([k])=>k.startsWith('simbad:'+code+':')).map(([,v])=>v);
    if(scenario==='repeat-same'){
      await p.restore(code,0);await p.restore(code,0);
      checks={live:m.get(sim)==='COPY0',undo:undos().includes('LIVE'),noRedundant:undos().length===1};
    }else if(scenario==='alternate-slots'){
      await p.restore(code,0);await p.restore(code,1);
      checks={live:m.get(sim)==='COPY1',original:undos().includes('LIVE'),previous:undos().includes('COPY0')};
    }else if(scenario==='existing-identical-undo'){
      m.set(base,'LIVE');await p.restore(code,0);
      checks={live:m.get(sim)==='COPY0',undo:undos().includes('LIVE'),notDuplicated:undos().length===1};
    }else if(scenario==='existing-different-undo'){
      m.set(base,'EARLIER');await p.restore(code,0);
      checks={live:m.get(sim)==='COPY0',earlier:undos().includes('EARLIER'),latest:undos().includes('LIVE')};
    }else if(scenario==='write-fail-retry'){
      fail=true;let rejected=false;try{await p.restore(code,0)}catch(e){if(e.message!=='injected')throw e;rejected=true}
      const old=m.get(sim);await p.restore(code,0);
      checks={rejected,oldIntact:old==='LIVE',live:m.get(sim)==='COPY0',undo:undos().includes('LIVE'),notDuplicated:undos().length===1};
    }else if(scenario==='missing-slot'){
      m.delete('simpre:'+code+':1');const old=JSON.stringify([...m]);const ok=await p.restore(code,1);
      checks={refused:ok===false,unchanged:JSON.stringify([...m])===old};
    }else{
      m.set(sim,'COPY0');const old=JSON.stringify([...m]);const ok=await p.restore(code,0);
      checks={accepted:ok===true,unchanged:JSON.stringify([...m])===old};
    }
    results.push({scenario,pass:Object.values(checks).every(Boolean),checks,undos:undos()});
  }
  return results;
}
