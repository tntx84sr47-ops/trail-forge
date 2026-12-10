// QA05 deterministic interleavings of actual extracted Hub handler/save and PreMigrate.
// Dependencies are injected. This is a source-path reproduction, not a full Hub test.
export async function runRestoreSaveRace(PreMigrate,restoreHandler,saveHandler) {
  const code='QA05', key='sim:'+code, m=new Map([[key,'DISK'],['simpre:'+code+':0','COPY']]);
  let release, entered;
  const blocked=new Promise(r=>{entered=r});
  const resume=new Promise(r=>{release=r});
  let once=true;
  const store={
    get:async k=>m.get(k),
    put:async(k,v)=>{
      if(once&&k===key&&v==='PENDING-LIVE'){
        once=false;entered();await resume;
      }
      m.set(k,v);
    }
  };
  const c={room:code}, msgs=[], sim={save:()=>'PENDING-LIVE',dispose:()=>{},game:{state:{simTime:10}}};
  const ctx={rooms:{[code]:{host:'H',mode:'family'}},sims:new Map([[code,sim]]),dirty:new Set([code]),
    premig:new PreMigrate(store,()=>1000,'A'),send:(_c,msg)=>msgs.push(msg),pinOk:async()=>true,
    watch:{forget:()=>{},maybe:()=>{},allowBackup:()=>false},vitals:{forget:()=>{},snap:(_c,s)=>s},
    roomConns:()=>[c],store,now:()=>1000,metaDirty:false,daily:{maybeDaily:async()=>{}},backups:{maybeBackup:async()=>{}}};
  const inFlight=saveHandler.call(ctx);
  await blocked;
  await restoreHandler.call(ctx,c,{id:'H'},{code,confirm:code,slot:0});
  const afterRestore=m.get(key);
  const success=msgs.some(x=>x.t==='worldRestored');
  release();await inFlight;
  const afterDelayedSave=m.get(key);
  return {pass:success&&afterRestore==='COPY'&&afterDelayedSave==='COPY',success,afterRestore,afterDelayedSave,undo:m.get('simbad:'+code+':1000')};
}
