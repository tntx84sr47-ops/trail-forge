// Review-only candidate. Store put is assumed atomic per key; callers serialized per room.
// Each scenario creates a NEW PreMigrate after interruption, like process restart.
export const before="  /** Call before a room is built from `saved`. Copies it when this build is not the one that last opened the room. True when it did. */\n  async beforeOpen(code: string, saved: string | undefined): Promise<boolean> {\n    const last = await this.store.get(verKey(code));\n    if (last === this.build) return false;\n    let copied = false;\n    if (saved !== undefined) {\n      for (let i = PRE_SLOTS - 1; i > 0; i--) {\n        const older = await this.store.get(preKey(code, i - 1));\n        if (older !== undefined) await this.store.put(preKey(code, i), older);\n      }\n      await this.store.put(preKey(code, 0), saved);\n      const infos = (await this.info(code)).filter((x) => x.slot + 1 < PRE_SLOTS).map((x) => ({ ...x, slot: x.slot + 1 }));\n      infos.unshift({ slot: 0, from: last ?? 'unknown', to: this.build, at: this.now() });\n      await this.store.put(preInfoKey(code), JSON.stringify(infos));\n      copied = true;\n    }\n    await this.store.put(verKey(code), this.build);\n    return copied;\n  }\n\n";
export const after="  /** Complete an interrupted rotation before opening any new version. Sequential caller required. */\n  async beforeOpen(code: string, saved: string | undefined): Promise<boolean> {\n    const key = preInfoKey(code) + ':pending';\n    const finish = async (p: { saved: string; infos: PreInfo[]; build: string }) => {\n      await this.store.put(preKey(code, 0), p.saved);\n      await this.store.put(preInfoKey(code), JSON.stringify(p.infos));\n      await this.store.put(verKey(code), p.build);\n      await this.store.put(key, '');\n    };\n    const raw = await this.store.get(key);\n    if (raw) {\n      const p = JSON.parse(raw) as { saved: string; infos: PreInfo[]; build: string };\n      if (!p || typeof p.saved !== 'string' || typeof p.build !== 'string' || !Array.isArray(p.infos)) {\n        throw new Error('Invalid pre-migration pending record');\n      }\n      await finish(p);\n    }\n    const last = await this.store.get(verKey(code));\n    if (last === this.build) return !!raw;\n    if (saved === undefined) {\n      await this.store.put(verKey(code), this.build);\n      return !!raw;\n    }\n    const infos = (await this.info(code)).filter((x) => x.slot + 1 < PRE_SLOTS).map((x) => ({ ...x, slot: x.slot + 1 }));\n    infos.unshift({ slot: 0, from: last ?? 'unknown', to: this.build, at: this.now() });\n    // Slot 1 is written before the pending record. If that write fails, slot 0 remains\n    // untouched, so repeating the rotation before staging is harmless.\n    for (let i = PRE_SLOTS - 1; i > 0; i--) {\n      const older = await this.store.get(preKey(code, i - 1));\n      if (older !== undefined) await this.store.put(preKey(code, i), older);\n    }\n    // The pending record pins the exact input bytes and metadata. Replaying finish()\n    // never rotates the ring again, even after a crash following the version stamp.\n    const pending = { saved, infos, build: this.build };\n    await this.store.put(key, JSON.stringify(pending));\n    await finish(pending);\n    return true;\n  }\n\n";
export const dropBefore="    await this.store.del?.(preInfoKey(code));";
export const dropAfter="    await this.store.del?.(preInfoKey(code));\n    await this.store.del?.(preInfoKey(code) + ':pending');";
export async function runRotationCrashMatrix(PreMigrate, writes) {
  const rows=[];
  for(const phase of ['before','after'])for(let failAt=1;failAt<=writes;failAt++){
    const code='QA05',pre=i=>'simpre:'+code+':'+i,ver='simver:'+code,live='sim:'+code;
    const m=new Map([[live,'W2'],[ver,'A'],[pre(0),'W1'],[pre(1),'W0'],[pre('info'),JSON.stringify([{slot:0,from:'P',to:'A',at:1},{slot:1,from:'O',to:'P',at:0}])]]);
    let count=0,armed=true;
    const store={get:async k=>m.get(k),put:async(k,v)=>{
      const fault=armed&&++count===failAt;
      if(fault&&phase==='before')throw Error('injected');
      m.set(k,v);
      if(fault&&phase==='after')throw Error('injected');
    },del:async k=>{m.delete(k)}};
    let failed=false;
    try{await new PreMigrate(store,()=>2,'B').beforeOpen(code,'W2')}catch(e){if(e.message!=='injected')throw e;failed=true}
    armed=false;
    const q=new PreMigrate(store,()=>3,'B');
    await q.beforeOpen(code,'W2');
    const records=await q.info(code);
    const checks={injected:failed,live:m.get(live)==='W2',newest:m.get(pre(0))==='W2',previous:m.get(pre(1))==='W1',
      stamp:m.get(ver)==='B',provenance:records.length===2&&records[0].from==='A'&&records[0].to==='B'&&records[1].from==='P'&&records[1].to==='A',
      cleared:!m.get(pre('info')+':pending')};
    rows.push({phase,failAt,pass:Object.values(checks).every(Boolean),checks,actual:{newest:m.get(pre(0)),previous:m.get(pre(1)),records}});
  }
  return rows;
}
export async function runRotationEdgeCases(PreMigrate) {
  const rows=[];
  const row=(name,checks)=>rows.push({name,pass:Object.values(checks).every(Boolean),checks});
  const code='QA05',pre=i=>'simpre:'+code+':'+i,ver='simver:'+code;
  function store(initial=[]){
    const m=new Map(initial);return {m,get:async k=>m.get(k),put:async(k,v)=>{m.set(k,v)},del:async k=>{m.delete(k)}};
  }
  {
    const s=store(),p=new PreMigrate(s,()=>1,'A');
    const yes=await p.beforeOpen(code,undefined);
    row('new empty world',{noCopy:!yes,stamp:s.m.get(ver)==='A',noSlot:!s.m.has(pre(0))});
  }
  {
    const s=store(),p=new PreMigrate(s,()=>1,'A');
    const yes=await p.beforeOpen(code,'OLD');
    const again=await p.beforeOpen(code,'OLD');
    row('legacy saved world',{copied:yes,notAgain:!again,bytes:s.m.get(pre(0))==='OLD',unknown:(await p.info(code))[0]?.from==='unknown'});
  }
  {
    const s=store([[ver,'A'],[pre(0),'W1'],[pre('info'),JSON.stringify([{slot:0,from:'P',to:'A',at:1}])]]);
    const put=s.put;let once=true;
    s.put=async(k,v)=>{if(once&&k===pre(0)){once=false;throw Error('injected')}await put(k,v)};
    try{await new PreMigrate(s,()=>2,'B').beforeOpen(code,'W2')}catch(e){if(e.message!=='injected')throw e}
    const c=new PreMigrate(s,()=>3,'C');
    await c.beforeOpen(code,'W3');
    const info=await c.info(code);
    row('different build after interrupted B',{newest:s.m.get(pre(0))==='W3',previous:s.m.get(pre(1))==='W2',stamp:s.m.get(ver)==='C',
      provenance:info[0]?.from==='B'&&info[0]?.to==='C'&&info[1]?.from==='A'&&info[1]?.to==='B'});
    await c.drop(code);
    row('drop clears keys',{none:![pre(0),pre(1),pre('info'),pre('info')+':pending',ver].some(k=>s.m.has(k))});
  }
  return rows;
}
