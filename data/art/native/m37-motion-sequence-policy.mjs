/** Extra contract for manual weather sequences. Legacy operator manifests unchanged.
 * Checks declarations, not actual camera or hardware authentication. */
const weather=['clear','rain','storm','fog'];
const sha=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const vec=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(Number.isFinite);
export function validateMotionSequence(m){
 const fail=(ok,msg)=>{if(!ok)throw Error('Manual sequence: '+msg);};
 fail(m?.capture_kind==='m37-interactive-weather-sequence'&&m.schema===1&&m.status==='CAPTURED'&&m.baseline_restored===true,'incomplete or restore failed');
 fail(m.visualAccepted===false&&m.deviceAccepted===false&&m.scope==='manual sampled weather transition; not FPS or native acceptance','scope');
 const from=weather.indexOf(m.weather_from);
 fail(from>=0&&m.weather_to===weather[(from+1)%4]&&typeof m.sky_trial==='boolean','weather pair');
 fail(Number.isFinite(m.hour)&&m.hour>=0&&m.hour<24&&['low','medium','high','ultra'].includes(m.tier)&&['golden-camp','golden-river','golden-market'].includes(m.spot),'settings');
 for(const k of ['spec_sha256','world_sha256','height_sha256','preview_sha256'])fail(sha(m[k]),k);
 const c=m.camera;
 fail(c?.current===true&&vec(c.position,3)&&vec(c.basis,9)&&vec(c.window,2)&&c.window.every(x=>Number.isInteger(x)&&x>0)&&Number.isFinite(c.fov)&&c.fov>0&&c.fov<180&&Number.isFinite(c.near)&&Number.isFinite(c.far)&&c.near>0&&c.far>c.near,'camera');
 fail(Number.isInteger(m.width)&&Number.isInteger(m.height)&&m.width>=8&&m.height>=8&&m.width*m.height<=2073600,'dimensions');
 fail(Number.isInteger(m.total_bytes)&&m.total_bytes>0&&m.total_bytes<=134217728,'byte budget');
 fail(m.thresholds?.stepThreshold===12&&m.thresholds.reversalThreshold===8&&m.thresholds.maxGapMs===250,'review thresholds');
 fail(Array.isArray(m.frames)&&m.frames.length>=3&&m.frames.length<=120,'frame budget');
 let previous=null,maxGapMs=0,wideGaps=0;
 for(let i=0;i<m.frames.length;i++){
  const f=m.frames[i];
  fail(f?.file==='frame-'+String(i+1).padStart(4,'0')+'.png'&&f.segment==='fixed-weather-transition'&&sha(f.sha256),'frame inventory');
  fail(Number.isFinite(f.ms)&&f.ms>=0&&f.ms<=18000&&Number.isFinite(f.sim_seconds)&&f.sim_seconds>=0&&f.sim_seconds<=f.ms/1000+1e-6,'timestamp');
  fail(Number.isFinite(f.weather_mix)&&f.weather_mix>=0&&f.weather_mix<=1&&['sun','moon','none'].includes(f.key)&&Number.isFinite(f.ev)&&f.ev>=-.65-1e-6&&f.ev<=.65+1e-6&&Number.isFinite(f.gain)&&f.gain>=0&&Number.isInteger(f.sky_updates)&&f.sky_updates>=0,'frame state');
  fail(m.sky_trial?f.sky_updates>=1:f.sky_updates===0,'sky path');
  if(previous){
   const gap=f.ms-previous.ms;
   fail(gap>=100-1e-6&&f.sim_seconds>=previous.sim_seconds&&f.weather_mix>=previous.weather_mix&&f.sky_updates>=previous.sky_updates,'sequence ordering');
   maxGapMs=Math.max(maxGapMs,gap);if(gap>250)wideGaps++;
  }
  previous=f;
 }
 fail(m.frames[0].weather_mix===0&&m.frames[0].sim_seconds<=.1+1e-6&&previous.weather_mix===1&&previous.sim_seconds>=7,'transition coverage');
 return {weatherFrom:m.weather_from,weatherTo:m.weather_to,skyTrial:m.sky_trial,simSeconds:previous.sim_seconds,wallMs:previous.ms,maxGapMs,wideGaps,baselineRestored:true,nativeGateAccepted:false};
}
