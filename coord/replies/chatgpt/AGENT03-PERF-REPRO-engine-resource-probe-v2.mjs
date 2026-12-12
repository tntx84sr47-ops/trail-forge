// Browser-injected diagnostic, no engine modifications. Install only in private stress.
export function installResourceProbe() {
  const scene = window.__tf?.scene;
  if (!scene?.traverse) throw Error('scene probe unavailable');
  if (window.__agent03Resources) throw Error('probe already installed');
  const ids = new WeakMap();
  let nextId = 1, scans = 0;
  const kinds = ['geometry','material','texture','skeleton','object'];
  const totals = Object.fromEntries(kinds.map(k=>[k,{observed:0,eventObservable:0,disposeEvents:0,uniqueDisposed:0,repeatDispose:0,departures:0,returns:0}]));
  let previous = Object.fromEntries(kinds.map(k=>[k,new Set()]));
  const priorActors = new Set();
  let actorEntered=0,actorExited=0;
  function observe(obj,kind,sets) {
    if (!obj || typeof obj !== 'object') return;
    let rec=ids.get(obj);
    if (!rec) {
      rec={id:nextId++,kind,disposed:0,seenAt:scans};
      ids.set(obj,rec);
      totals[kind].observed++;
      if(kind!=='object'&&typeof obj.addEventListener==='function') {
        totals[kind].eventObservable++;
        // Closure retains counters/record only, never the resource.
        obj.addEventListener('dispose',()=> {
          totals[kind].disposeEvents++;
          if(rec.disposed++)totals[kind].repeatDispose++;
          else totals[kind].uniqueDisposed++;
        });
      }
    }
    if(rec.kind!==kind)throw Error('resource kind mismatch');
    sets[kind].add(rec.id);
    return rec;
  }
  function scan() {
    scans++;
    const sets=Object.fromEntries(kinds.map(k=>[k,new Set()]));
    const activeDisposed=Object.fromEntries(kinds.map(k=>[k,new Set()]));
    const actorIds=new Set();
    const actors={animal:0,horseLike:0,npcNear:0,npcMid:0,npcFar:0,remote:0};
    const add=(obj,kind)=>{
      const rec=observe(obj,kind,sets);
      if(rec?.disposed)activeDisposed[kind].add(rec.id);
      return rec;
    };
    scene.traverse(o=>{
      const d=o.userData??{};
      let category;
      if(o.name==='npc-mid')category='npcMid';
      else if(o.name==='npc-far')category='npcFar';
      else if(typeof o.name==='string'&&o.name.startsWith('remote-'))category='remote';
      else if(d.npcOwnedMaterials&&d.poser)category='npcNear';
      else if(typeof d.kind==='string'&&d.motionParts)category='animal';
      else if(d.motionLegs&&d.motionHead&&d.motionTail)category='horseLike';
      if(category){actors[category]++;actorIds.add(add(o,'object').id);}
      if(!o.isMesh&&!o.isPoints&&!o.isLine&&!o.isSprite)return;
      add(o.geometry,'geometry');
      for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        if(!mat)continue;
        add(mat,'material');
        // Direct material texture properties only; custom uniforms not covered.
        for(const v of Object.values(mat))if(v?.isTexture)add(v,'texture');
      }
      if(o.skeleton){add(o.skeleton,'skeleton');add(o.skeleton.boneTexture,'texture');}
    });
    for(const k of kinds){
      for(const id of previous[k])if(!sets[k].has(id))totals[k].departures++;
      for(const id of sets[k])if(!previous[k].has(id)){
        // Count returns only if this id appeared in an earlier scan.
        // Object identity history is tracked without storing strong references.
        if(seenIds[k].has(id))totals[k].returns++;
        seenIds[k].add(id);
      }
    }
    previous=sets;
    for(const id of actorIds)if(!priorActors.has(id))actorEntered++;
    for(const id of priorActors)if(!actorIds.has(id))actorExited++;
    priorActors.clear();for(const id of actorIds)priorActors.add(id);
    return {scans,actors,actorEntered,actorExited,resources:Object.fromEntries(kinds.map(k=>[k,{...totals[k],attached:sets[k].size,previouslyDisposedAttached:activeDisposed[k].size}]))};
  }
  const seenIds=Object.fromEntries(kinds.map(k=>[k,new Set()]));
  window.__agent03Resources={scan};
  return scan();
}
