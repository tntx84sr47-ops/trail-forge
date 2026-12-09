/** Manual interactive reviewer receipt. Deliberately separate from the native automated gate. */
const roles=['before','after','restored'];
const zones={'golden-camp':'camp','golden-river':'river','golden-market':'market'};
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
const vector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const equalArray=(a,b,n)=>vector(a,n)&&vector(b,n)&&a.every((v,i)=>v===b[i]);
function validCamera(c){
 return c?.current===true&&vector(c.position,3)&&vector(c.basis,9)&&vector(c.window,2)&&c.window.every(x=>Number.isInteger(x)&&x>0)&&[c.fov,c.near,c.far].every(Number.isFinite)&&c.fov>0&&c.fov<180&&c.near>0&&c.far>c.near;
}
function sameCamera(a,b){
 return validCamera(a)&&validCamera(b)&&['position','basis','window'].every((k,i)=>equalArray(a[k],b[k],[3,9,2][i]))&&['fov','near','far'].every(k=>a[k]===b[k]);
}
export function inspectManualTriplet(report,images){
 const issues=[],warnings=[];const check=(ok,label)=>{if(!ok)issues.push(label);};
 check(report?.schema===1&&report.kind==='m37-interactive-static-triplet','manual schema');
 check(report?.status==='CAPTURED'&&report.baseline_restored===true,'incomplete capture or restore');
 check(report?.visualAccepted===false&&report.deviceAccepted===false,'unexpected acceptance claim');
 check(report?.scope==='manual visual review only; not automated native gate','scope');
 check(Object.hasOwn(zones,report?.spot)&&zones[report.spot]===report.zone,'spot/zone');
 check(Number.isFinite(report?.hour)&&report.hour>=0&&report.hour<24&&['clear','rain','storm','fog'].includes(report.weather)&&['low','medium','high','ultra'].includes(report.tier),'settings');
 check(report?.settle_frames===120,'settle frames');
 for(const k of ['spec_sha256','world_sha256','height_sha256','preview_sha256'])check(hash(report?.[k]),'invalid '+k);
 for(const k of ['method','driver','engine','device','adapter'])check(nonempty(report?.[k]),'missing '+k);
 check(validCamera(report?.camera),'camera');
 const frames=report?.frames;
 check(Array.isArray(frames)&&frames.length===3,'frame count');
 check(report?.hashes&&Object.keys(report.hashes).length===3,'hash inventory');
 let width=null,height=null;
 for(let i=0;i<roles.length;i++){
  const role=roles[i],f=Array.isArray(frames)?frames[i]:null,im=images?.[role],e=f?.effective;
  check(f?.role===role,role+' order');
  check(sameCamera(f?.camera,report?.camera),role+' camera');
  check(hash(f?.sha256)&&f.sha256===report?.hashes?.[role]&&im?.sha===f.sha256,role+' hash');
  check(im?.valid===true&&Number.isInteger(f?.width)&&f.width>0&&Number.isInteger(f?.height)&&f.height>0&&f.width===im.width&&f.height===im.height,role+' dimensions');
  if(i===0){width=f?.width;height=f?.height;}else check(f?.width===width&&f?.height===height,role+' resolution mismatch');
  check(e?.active===(role==='after')&&e?.static_sky_preview===(role==='after'),role+' state');
  check(e?.method===report?.method&&e?.driver===report?.driver&&e?.volume===false&&e?.frontier_x===false&&e?.local_lights===0,role+' renderer/effects');
 }
 if(report?.method!=='mobile'||report?.driver!=='metal')warnings.push('Manual renderer is not mobile/Metal; do not use as Metal evidence.');
 if(issues.length===0){
  if(images.before.sha===images.after.sha)warnings.push('Before and after PNGs are byte-identical; inspect actual effect.');
  if(images.before.sha!==images.restored.sha)warnings.push('Restored PNG differs; review decoded pixels and settling.');
 }
 return {status:issues.length?'REJECTED':'MANUAL_REVIEWABLE',issues,warnings,visualAccepted:false,deviceAccepted:false,nativeGateAccepted:false};
}
