import assert from 'node:assert/strict';
import {inspectEvidence,inspectPng} from './m37-capture-evidence.mjs';
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
const hash='a'.repeat(64),other='b'.repeat(64);
const im={valid:true,width:1920,height:1080,sha:hash};
const images={before:im,after:{...im,sha:other},restored:im};
const report={schema:2,saved:true,method:'mobile',driver:'metal',effective:{active:true,method:'mobile',driver:'metal',static_sky_preview:true,volume:false,frontier_x:false,local_lights:0},restore_effective:{active:false},static_sky_requested:true,spec_sha256:hash,engine:'4.5',device:'synthetic',build:'test',adapter:'synthetic',camera_position:'(0,0,0)',camera_basis:'identity',viewport:'1920x1080',world:'seed42',spot:'forest',hour:17,weather:'clear',zone:'forest',tier:'medium',settle_frames:120,hashes:{before:hash,after:other,restored:hash}};
const good=inspectEvidence(report,images);check(good.status==='REVIEWABLE'&&!good.visualAccepted&&!good.deviceAccepted,'review only');
for(const [key,value] of [['schema',1],['saved',false],['driver','vulkan'],['method','gl_compatibility'],['spec_sha256','bad'],['settle_frames',1],['hour',NaN],['camera_basis',''],['static_sky_requested',false],['restore_effective',{active:true}],['effective',{...report.effective,frontier_x:true}]]){
 check(inspectEvidence({...report,[key]:value},images).status==='REJECTED','reject '+key);
}
for(const key of ['before','after','restored']){
 check(inspectEvidence(report,{...images,[key]:{...images[key],sha:'c'.repeat(64)}}).status==='REJECTED','hash '+key);
 check(inspectEvidence(report,{...images,[key]:{...images[key],valid:false}}).status==='REJECTED','invalid png '+key);
 check(inspectEvidence(report,{...images,[key]:{...images[key],width:1}}).status==='REJECTED','dimensions '+key);
}
const same=inspectEvidence({...report,hashes:{...report.hashes,after:hash}}, {...images,after:im});
check(same.warnings.some(x=>x.includes('byte-identical'))&&!same.visualAccepted,'identical not proof');
const restored=inspectEvidence({...report,hashes:{...report.hashes,restored:other}},{...images,restored:images.after});
check(restored.warnings.some(x=>x.includes('restore PNG differs'))&&!restored.visualAccepted,'restore diff flagged');
const provenance={...report,schema:3,world:'res://data/golden-v2-s42',spot:'golden-camp',world_sha256:hash,height_sha256:other,source_commit:'c'.repeat(40),world_commit:'d'.repeat(40),height_path:'res://data/golden-height-v2-s42.bin',spot_ground_y:10.74,camera_contract:{back:6.5,up:3.6,look:18,lookUp:1.2,fovY:60,near:.08,far:1600}};
const expected={method:'mobile',driver:'metal',requireProvenance:true,world_sha256:hash,height_sha256:other,source_commit:provenance.source_commit,world_commit:provenance.world_commit,spot:'golden-camp'};
check(inspectEvidence(provenance,images,expected).status==='REVIEWABLE','pinned schema 3');
check(inspectEvidence(report,images,expected).status==='REJECTED','strict legacy reject');
for(const [key,value] of [['world_sha256','f'.repeat(64)],['height_sha256','bad'],['source_commit','bad'],['world_commit','e'.repeat(40)],['spot','golden-market'],['height_path',''],['spot_ground_y',NaN],['camera_contract',{}]])check(inspectEvidence({...provenance,[key]:value},images,expected).status==='REJECTED','provenance '+key);
// Fixed valid 1x1 PNG produced by a standard encoder. CRC corruption and truncation must fail.
const hex='89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c63606060f80f00010401005fe5c34b0000000049454e44ae426082';
const png=Uint8Array.from(hex.match(/../g).map(x=>parseInt(x,16)));
check(inspectPng(png).valid,'valid PNG');
for(const i of [0,16,32,48,png.length-1]){const copy=png.slice();copy[i]^=1;check(!inspectPng(copy).valid,'corruption '+i);}
for(let n=0;n<png.length;n++)check(!inspectPng(png.slice(0,n)).valid,'truncation '+n);
console.log(JSON.stringify({suite:'M37 capture evidence',checks,status:'PASS',scope:'synthetic evidence only'}));
