// MARINE-17 deterministic synthetic fleet and single-variant timing contract.
export function marineBenchConfig(q){
 const get=k=>q.get(k),mode=get('variant')??'legacy',fleet=Number(get('fleet')??8),seconds=Number(get('secs')??120),warmup=Number(get('warmup')??10),ratio=Number(get('px')??1.4);
 if(!['legacy','candidate'].includes(mode)||![2,8,40].includes(fleet)||!Number.isFinite(seconds)||seconds<10||seconds>120||!Number.isFinite(warmup)||warmup<2||warmup>20||!Number.isFinite(ratio)||ratio<1||ratio>2)throw Error('invalid bench configuration');
 return {mode,fleet,seconds,warmup,ratio,moving:get('moving')==='1'};
}
export function marineBenchFrame(config,t){
 if(!Number.isFinite(t)||t<0)throw Error('time');
 const n=config.fleet,travel=config.moving?3.5*t:0,focus={x:n===2?-21:0,z:travel-Math.floor(n/8)*3},d=n===2?13:n===8?32:55;
 const boats=Array.from({length:n},(_,i)=>({id:'b'+i,owner:i%2?'village:lakeside':'player',x:(i%8-3.5)*7,z:travel-Math.floor(i/8)*9,y:0,yaw:0,rower:config.moving?(i%2?'npc':'player'):null,passenger:null}));
 return {boats,focus,camera:{x:focus.x+d*.55,y:d*.7,z:focus.z+d*.85}};
}
export function marineBenchSummary(samples){
 if(!samples.length||samples.some(s=>![s.ms,s.updateMs,s.calls,s.tris].every(Number.isFinite)||s.ms<=0||s.updateMs<0||s.calls<0||s.tris<0))throw Error('invalid samples');
 const sorted=samples.map(s=>s.ms).sort((a,b)=>a-b),sum=a=>a.reduce((s,v)=>s+v,0),pct=p=>sorted[Math.ceil(sorted.length*p)-1],fps=a=>1000*a.length/sum(a.map(s=>s.ms)),n=Math.max(1,Math.floor(samples.length/3)),worst=sorted.slice(-Math.max(1,Math.ceil(sorted.length*.01)));
 return {frames:samples.length,seconds:sum(sorted)/1000,meanFps:fps(samples),p50:pct(.5),p95:pct(.95),p99:pct(.99),low1:1000*worst.length/sum(worst),over33:samples.filter(s=>s.ms>33).length,firstFps:fps(samples.slice(0,n)),lastFps:fps(samples.slice(-n)),meanUpdateMs:sum(samples.map(s=>s.updateMs))/samples.length,meanCalls:sum(samples.map(s=>s.calls))/samples.length,meanTriangles:sum(samples.map(s=>s.tris))/samples.length};
}
export function selectMarineRenderer(mode,factories){
 if(!['legacy','candidate'].includes(mode))throw Error('variant');
 const active=factories[mode]();if(typeof active.update!=='function')throw Error('renderer contract');
 return active;
}
