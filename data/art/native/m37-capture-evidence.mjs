/** Evidence gate for native M3.7 captures. This is NOT visual or device acceptance.
 * CLI: node data/art/native/m37-capture-evidence.mjs <capture-directory> [method] [driver] [expected-provenance.json]
 */
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const roles=['before','after','restored'];
const sha=x=>typeof x==='string'&&/^[0-9a-f]{64}$/i.test(x);
export function inspectEvidence(report,images,expected={method:'mobile',driver:'metal'}){
 const issues=[],warn=[];const fail=(ok,m)=>{if(!ok)issues.push(m);};
 fail([2,3].includes(report?.schema),'schema');
 if(expected.requireProvenance===true)fail(report?.schema===3,'schema 3 provenance required');
 if(report?.schema===3){
  for(const k of ['world_sha256','height_sha256'])fail(sha(report[k]),'invalid '+k);
  for(const k of ['source_commit','world_commit'])fail(typeof report[k]==='string'&&/^[0-9a-f]{40}$/i.test(report[k]),'invalid '+k);
  fail(Number.isFinite(report.spot_ground_y),'invalid ground height');
  fail(typeof report.height_path==='string'&&report.height_path.endsWith('.bin'),'height path');
  fail(report.camera_contract&&['back','up','look','lookUp','fovY','near','far'].every(k=>Number.isFinite(report.camera_contract[k])),'camera contract');
  for(const k of ['world_sha256','height_sha256','source_commit','world_commit','spec_sha256','spot','world'])if(expected[k]!==undefined)fail(report[k]===expected[k],'provenance mismatch '+k);
 }else warn.push('legacy schema 2: no world/grid revision evidence; recapture before Golden Scene acceptance');
 fail(report?.saved===true,'saved');
 fail(report?.method===expected.method&&report?.driver===expected.driver,'renderer mismatch');
 fail(report?.effective?.active===true&&report?.effective?.method===report?.method&&report?.effective?.driver===report?.driver,'effective renderer');
 fail(report?.restore_effective?.active===false,'restore state');
 fail(report?.effective?.static_sky_preview===report?.static_sky_requested,'sky path mismatch');
 fail(report?.effective?.volume===false&&report?.effective?.frontier_x===false&&report?.effective?.local_lights===0,'unexpected heavy effect');
 fail(sha(report?.spec_sha256),'manifest hash');
 for(const k of ['engine','device','build','adapter','camera_position','camera_basis','viewport','world','spot'])fail(typeof report?.[k]==='string'&&report[k].trim().length>0,'missing '+k);
 if(report?.build==='dev')warn.push('dev build: pin source SHA externally before acceptance');
 fail(Number.isFinite(report?.hour)&&typeof report?.weather==='string'&&typeof report?.zone==='string'&&['low','medium','high','ultra'].includes(report?.tier),'capture inputs');
 fail(Number.isInteger(report?.settle_frames)&&report.settle_frames>=12&&report.settle_frames<=600,'settle frames');
 for(const k of roles){
  const im=images?.[k];
  fail(sha(im?.sha)&&im.sha===report?.hashes?.[k],'hash mismatch '+k);
  fail(Number.isInteger(im?.width)&&im.width>0&&Number.isInteger(im?.height)&&im.height>0&&im.valid===true,'PNG container '+k);
 }
 if(roles.every(k=>images?.[k]?.valid)){
  fail(roles.every(k=>images[k].width===images.before.width&&images[k].height===images.before.height),'dimension mismatch');
  if(images.before.sha===images.after.sha)warn.push('byte-identical before/after: investigate; not a quality result');
  if(images.before.sha!==images.restored.sha)warn.push('restore PNG differs: inspect pixels/temporal settling; hash inequality alone is not a defect');
 }
 return {status:issues.length?'REJECTED':'REVIEWABLE',issues,warnings:warn,visualAccepted:false,deviceAccepted:false};
}
function crc32(bytes){let c=0xffffffff;for(const x of bytes){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
export function inspectPng(bytes){
 const data=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),dv=new DataView(data.buffer,data.byteOffset,data.byteLength);
 const invalid={valid:false,width:0,height:0};
 if(data.length<45||![137,80,78,71,13,10,26,10].every((v,i)=>data[i]===v))return invalid;
 let width=0,height=0,idat=false,ended=false;
 for(let at=8;at+12<=data.length;){
  const n=dv.getUint32(at),end=at+12+n;
  if(end>data.length)return invalid;
  const type=String.fromCharCode(...data.subarray(at+4,at+8));
  if(crc32(data.subarray(at+4,at+8+n))!==dv.getUint32(at+8+n))return invalid;
  if(at===8){if(type!=='IHDR'||n!==13)return invalid;width=dv.getUint32(at+8);height=dv.getUint32(at+12);}
  else if(type==='IHDR')return invalid;
  if(type==='IDAT'&&n>0)idat=true;
  if(type==='IEND'){if(n!==0||end!==data.length)return invalid;ended=true;break;}
  at=end;
 }
 // Container-level check only: full pixel decoding / visual review still required.
 return {valid:width>0&&height>0&&idat&&ended,width,height};
}
export function runCaptureEvidence(folder,method='mobile',driver='metal',expectedFile=null){
 const report=JSON.parse(readFileSync(join(folder,'report.json'),'utf8')),images={};
 for(const k of roles){
  const bytes=readFileSync(join(folder,k+'.png'));
  images[k]={...inspectPng(bytes),sha:createHash('sha256').update(bytes).digest('hex')};
 }
 const expected=expectedFile?JSON.parse(readFileSync(expectedFile,'utf8')):{};
 return inspectEvidence(report,images,{...expected,method,driver,requireProvenance:true});
}
if(process.argv[1]?.endsWith('m37-capture-evidence.mjs')){
 try{const result=runCaptureEvidence(process.argv[2],process.argv[3],process.argv[4],process.argv[5]);console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='REVIEWABLE'?0:1;}
 catch(e){console.error(String(e));process.exitCode=2;}
}
