/** Reproducible comparison against prior reset-on-profile-change behavior.
 * Caller provides both coordinators; baseline must be pinned at 4309ea9.
 * Data is logical light commands, NOT pixels or timing benchmark. */
export function compareQualityRoute(before,after,spec,frontier){
 const keys=['lighting','fog','shadow','fixtures','wet','foliage','actor','contact','reflection','bloom','volume'];
 const features=[...keys,'shadow1024','shadow2048','localLights','localShadow1','volumetricFog'];
 const yes=Object.fromEntries(features.map(k=>[k,true]));
 const common={gates:{wd4:true,m38:true,adapter:true,rollback:true,volumeAccepted:true},ownership:{...Object.fromEntries(keys.map(k=>[k,'m37'])),nativeContact:'disabled',legacyVolume:'disabled'},capabilities:{...yes,paths:yes},requireLightingBudget:true};
 const fixtures=Array.from({length:8},(_,i)=>({id:'l'+i,kind:'lantern',position:[i*.4,1,0]})),frames=[];
 for(let n=-90;n<=180;n++){
  const t=n/60,now=t+2,low=t>=.5&&t<1.5;
  const b={schema:1,authority:'world-quality',level:low?'reduced':'full',issuedAt:now,expiresAt:now+5,thermal:'nominal',memory:'normal',deviceLost:false,renderFailure:false};
  if(t>=.15&&t<.5)b.prepare={localLights:2,deadline:2.5};
  const ctx={...common,tier:low?'high':'ultra',nowSeconds:now,lightingBudget:b};
  const input={hour:20,weather:'clear',zone:'camp',viewer:[0,1.6,0],anchor:[0,0,0],dt:1/60,fixtures,distance:10};
  const measure=o=>({retained:o.commands.fixtures.slice(0,2).reduce((a,f)=>a+f.intensity,0),tail:o.commands.fixtures.slice(2).reduce((a,f)=>a+f.intensity,0),cap:o.plan.quality.localLights});
  const a=measure(before.step(spec,frontier,ctx,input)),c=measure(after.step(spec,frontier,ctx,input));
  if(n>=0)frames.push({t,before:a,after:c});
 }
 return frames;
}
export function routeSVG(frames){
 const W=850,H=425,max=Math.max(...frames.map(f=>Math.max(f.before.retained+f.before.tail,f.after.retained+f.after.tail))),x=t=>65+t/3*755;
 const path=(mode,key,top)=>frames.map((f,i)=>(i?'L':'M')+x(f.t).toFixed(2)+' '+(top+125-125*f[mode][key]/max).toFixed(2)).join(' ');
 const s=['<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><rect width="100%" height="100%" fill="#20292e"/><g font-family="sans-serif" fill="#e7ece8"><text x="16" y="26" font-size="20" font-weight="bold">M3.7 | Quality change continuity</text><text x="16" y="47" font-size="12">Same scene, hard cap 5 → 2 → 5. Logical commanded intensity; not GPU or rendered evidence.</text>'];
 for(const [i,mode] of ['before','after'].entries()){
  const top=82+i*152;
  s.push('<text x="16" y="'+(top-7)+'" font-size="13" font-weight="bold">'+(i===0?'BEFORE — reset on profile change':'AFTER — retained slots + announced pre-fade')+'</text><rect x="'+x(.5)+'" y="'+top+'" width="'+(x(1.5)-x(.5))+'" height="125" fill="#87969b" opacity=".13"/>');
  for(const v of [.5,1.5])s.push('<path d="M'+x(v)+' '+top+'V'+(top+125)+'" stroke="#a8a9a0" stroke-dasharray="4 4"/>');
  s.push('<path d="'+path(mode,'retained',top)+'" stroke="#81b89d" stroke-width="2.5" fill="none"/><path d="'+path(mode,'tail',top)+'" stroke="#d6a55e" stroke-width="2.5" fill="none"/><path d="M65 '+(top+125)+'H820" stroke="#748087"/>');
 }
 for(let t=0;t<=3;t+=.5)s.push('<text x="'+x(t)+'" y="377" font-size="10" text-anchor="middle">'+t.toFixed(1)+'s</text>');
 s.push('<text x="16" y="399" font-size="11" fill="#81b89d">Green: first two slots</text><text x="205" y="399" font-size="11" fill="#d6a55e">Gold: remaining slots</text><text x="445" y="399" font-size="11">Shaded: two-light hard cap</text><text x="16" y="416" font-size="10">Previous committed coordinator versus candidate; synthetic fixture positions and fixed weather.</text></g></svg>');
 return s.join('');
}
