// Self-contained function: Playwright can evaluate this directly in the browser.
// No runtime changes or new graphics instrumentation; uses the existing __tf API.
export function lifecycleProbe({action, expectedQuality}) {
  const w = globalThis;
  const tf = w.__tf;
  if (!tf?.scene || !tf.gpuMem || !tf.stats) throw Error('Existing __tf diagnostic API unavailable');
  const mem = tf.gpuMem();
  const stats = tf.stats();
  const roots = Object.fromEntries(['lake','grass','reeds','trees'].map(name => [name,tf.scene.children.find(o=>o.name===name)]));
  if (Object.values(roots).some(o=>!o)) throw Error('Expected world roots missing');
  const sample = {build:tf.buildSha(),quality:stats.quality,map:tf.state.mapId,seed:tf.state.seed,worldV:tf.state.worldV,roots:Object.fromEntries(Object.entries(roots).map(([k,v])=>[k,v.uuid])),forestReady:!!roots.trees.userData.lod,gl:mem.gl,scene:{textures:mem.scene.textures,textureBytes:mem.scene.textureBytes,geometries:mem.scene.geometries,geometryBytes:mem.scene.geometryBytes},info:mem.info,drawCalls:stats.drawCalls,triangles:stats.triangles};
  if (!mem.gl) throw Error('Open with ?mem=1 to enable the existing GL tracker');
  if (expectedQuality && stats.quality!==expectedQuality) throw Error('Quality changed unexpectedly');
  if (action==='sample') return sample;
  if (action==='arm') {
    if (w.__w204Probe) throw Error('Previous observer not collected');
    const records=new Map();
    function watch(o,kind,owner) {
      if (!o || records.has(o)) return;
      if (typeof o.addEventListener!=='function') throw Error('Non-Three resource');
      const r={kind,owner,count:0}; const fn=()=>r.count++;
      o.addEventListener('dispose',fn);records.set(o,{r,fn});
    }
    function privateMesh(o,owner) {
      if (o.isInstancedMesh) watch(o,'instance',owner);
      watch(o.geometry,'geometry',owner);
      for(const mat of Array.isArray(o.material)?o.material:[o.material]) watch(mat,'material',owner);
    }
    // Match only the explicitly owned factory resources covered by the patch.
    const surface=roots.lake.getObjectByName('water-surface');
    if(!surface?.material?.uniforms?.uDepth?.value) throw Error('Lake depth texture missing');
    // Lake group may have other children; current factory uses surface and lilies.
    for(const o of roots.lake.children) if(o===surface || o.isInstancedMesh) privateMesh(o,'lake');
    watch(surface.material.uniforms.uDepth.value,'depth','lake');
    privateMesh(roots.grass,'grass');
    for(const o of roots.reeds.children) privateMesh(o,'reeds');
    const lod=roots.trees.userData.lod;
    if (!lod) throw Error('Wait for real GLB forest + impostor atlas before arming');
    for(const o of roots.trees.children) {
      if(o.isInstancedMesh) watch(o,'instance','trees');
      if(o.name==='tree-colliders'||o.name==='tree-impostors') privateMesh(o,'trees');
    }
    watch(lod.target,'atlasTarget','trees');
    const shared=new Set();
    for(const o of roots.trees.children) if(o.name!=='tree-colliders'&&o.name!=='tree-impostors') {
      if(o.geometry) shared.add(o.geometry);
      for(const mat of Array.isArray(o.material)?o.material:[o.material]) if(mat) shared.add(mat);
    }
    for(const o of shared) watch(o,'shared','trees');
    w.__w204Probe={records,roots:Object.values(roots)};
    return {...sample,watched:records.size};
  }
  if(action!=='collect'||!w.__w204Probe) throw Error('Invalid observer action');
  const armed=w.__w204Probe;delete w.__w204Probe;
  const events=[];
  for(const [o,{r,fn}] of armed.records){o.removeEventListener('dispose',fn);events.push(r);}
  const remaining=armed.roots.filter(o=>o.parent!==null).length;
  return {...sample,remaining,events,missing:events.filter(r=>r.kind!=='shared'&&r.count!==1),sharedDisposed:events.filter(r=>r.kind==='shared'&&r.count!==0)};
}
