/** Fixed WORLD pilot route; pure planning and review consistency checks.
 * No renderer, filesystem, process or hardware claims. */
const sha40=x=>typeof x==='string'&&/^[0-9a-f]{40}$/i.test(x);
const sha64=x=>typeof x==='string'&&/^[0-9a-f]{64}$/i.test(x);
const spots=[['golden-camp','camp'],['golden-river','river'],['golden-market','market']];
const cameraKeys=['back','up','look','lookUp','fovY','near','far'];
const sameCamera=(a,b)=>cameraKeys.every(k=>Number.isFinite(a?.[k])&&a[k]===b?.[k]);
export function buildGoldenBatch(meta,provenance){
 if(!meta||meta.heightFile!=='golden-height-v2-s42'||meta.n!==251||meta.cell!==2||!Array.isArray(meta.origin)||meta.origin.length!==2||!meta.origin.every(Number.isFinite))throw Error('Unexpected WORLD pilot export');
 const c=meta.bench?.contract?.camera;
 if(!sameCamera(c,c)||c.near<=0||c.far<=c.near||c.fovY<=0||c.fovY>=180)throw Error('Invalid camera contract');
 if(!sha40(provenance?.source_commit)||!sha40(provenance?.world_commit)||!['world_sha256','height_sha256','spec_sha256'].every(k=>sha64(provenance[k])))throw Error('Missing pinned provenance');
 const list=meta.bench?.spots;
 if(!Array.isArray(list)||list.length!==spots.length||list.some((s,i)=>s?.name!==spots[i][0]))throw Error('Unexpected spot list/order');
 return spots.map(([spot,zone],i)=>{
  const p=list[i];
  if(!['px','pz','heading','gy'].every(k=>Number.isFinite(p[k])))throw Error('Invalid spot '+spot);
  const expected={...provenance,method:'mobile',driver:'metal',requireProvenance:true,world:'res://data/golden-v2-s42',spot,zone,hour:17,weather:'clear',tier:'medium',static_sky_requested:true,settle_frames:120,camera_contract:Object.fromEntries(cameraKeys.map(k=>[k,c[k]])),spot_ground_y:p.gy};
  return {id:spot,expected,args:['--world='+expected.world,'--spot='+spot,'--zone='+zone,'--hour=17','--weather=clear','--tier=medium','--static_sky=1','--settle_frames=120','--expect_method=mobile','--expect_driver=metal','--source_commit='+provenance.source_commit,'--world_commit='+provenance.world_commit]};
 });
}
export function checkGoldenBatch(plan,results){
 const issues=[];
 if(!Array.isArray(plan)||plan.length!==3||!Array.isArray(results)||results.length!==3)return {status:'INCOMPLETE',issues:['expected three complete capture sets'],visualAccepted:false,deviceAccepted:false};
 let common=null;
 for(let i=0;i<plan.length;i++){
  const {id,expected}=plan[i],r=results[i],report=r?.report;
  if(r?.id!==id||r?.evidence?.status!=='REVIEWABLE'||!report){issues.push(id+': missing reviewable evidence');continue;}
  for(const k of ['spot','zone','hour','weather','tier','static_sky_requested','settle_frames','world','world_sha256','height_sha256','spec_sha256','source_commit','world_commit','method','driver'])if(report[k]!==expected[k])issues.push(id+': mismatch '+k);
  if(!sameCamera(expected.camera_contract,report.camera_contract))issues.push(id+': camera contract');
  if(!Number.isFinite(report.spot_ground_y)||Math.abs(report.spot_ground_y-expected.spot_ground_y)>.01)issues.push(id+': ground mismatch');
  if(!Number.isInteger(r.width)||r.width<=0||!Number.isInteger(r.height)||r.height<=0)issues.push(id+': dimensions');
  const signature=JSON.stringify([r.width,r.height,report.viewport,report.engine,report.adapter,report.device,report.build]);
  if(common===null)common=signature;else if(common!==signature)issues.push(id+': cross-capture renderer or viewport mismatch');
 }
 return {status:issues.length?'REJECTED':'REVIEWABLE',issues,visualAccepted:false,deviceAccepted:false};
}
