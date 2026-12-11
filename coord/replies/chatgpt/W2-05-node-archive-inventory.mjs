import fs from 'node:fs';
import path from 'node:path';
// Read-only offline inventory for node-server.ts's flat sanitized file names.
// Run against a stopped server's disposable copy, never use output to delete data.
const dir=process.argv[2];
if(!dir)throw Error('Usage: node w205-node-archive-inventory.mjs <offline TF_DATA copy>');
const code='([ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6})';
const patterns=[['marker',`^roomused_${code}$`],['primary',`^sim_${code}$`],['daily',`^simday_${code}(?:_t)?$`],['hourly',`^simbak_${code}_(?:[0-2]|t|pending)$`],['pre',`^simpre_${code}_(?:[01]|t|info|info_pending)$`],['version',`^simver_${code}$`],['undo',`^simprev_${code}_-?\\d+$`],['damaged',`^simbad_${code}_-?\\d+$`]].map(([kind,re])=>[kind,new RegExp(re)]);
const byCode=new Map(),unknown=[],staged=[],unsafe=[];
const record=c=>{if(!byCode.has(c))byCode.set(c,{code:c,kinds:new Set(),files:0,staged:0,primaryRoster:false,backupRoster:false});return byCode.get(c)};
for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
 if(e.isSymbolicLink()){unsafe.push(e.name);continue}if(!e.isFile())continue;
 const tmp=e.name.endsWith('.json.tmp');if(!tmp&&!e.name.endsWith('.json'))continue;
 const stem=e.name.slice(0,tmp?-9:-5);if(/^meta(?:_bak)?$|^metabad_-?\d+$/.test(stem)){if(tmp)staged.push(e.name);continue}
 let hit=false;for(const [kind,re] of patterns){const m=re.exec(stem);if(!m)continue;const r=record(m[1]);r.files++;if(tmp){r.staged++;staged.push(e.name)}else r.kinds.add(kind);hit=true;break}if(!hit)unknown.push(e.name);
}
const roster={};for(const [name,field] of [['meta.json','primaryRoster'],['meta_bak.json','backupRoster']]){
 try{const file=path.join(dir,name);if(fs.lstatSync(file).isSymbolicLink())throw Error('symlink');const data=JSON.parse(fs.readFileSync(file,'utf8'));if(!data||!data.rooms||typeof data.rooms!=='object'||Array.isArray(data.rooms))throw Error('invalid rooms');const keys=Object.keys(data.rooms);let bad=0;for(const c of keys){if(!new RegExp('^'+code+'$').test(c)){bad++;continue}record(c)[field]=true}roster[name]={status:bad?'invalid-code':'readable',rooms:keys.length,invalidCodes:bad}}catch(e){roster[name]={status:e.code==='ENOENT'?'missing':'unreadable'}}
}
const rooms=[...byCode.values()].sort((a,b)=>a.code.localeCompare(b.code)).map(r=>{const kinds=[...r.kinds].sort(),marked=kinds.includes('marker'),live=r.primaryRoster||r.backupRoster;return {...r,kinds,marked,live,legacyUndoOnly:!live&&!marked&&kinds.length>0&&kinds.every(k=>k==='undo'||k==='damaged'),reservationReview:!marked}});
console.log(JSON.stringify({scope:'read-only offline Node flat store inventory; no snapshot payloads or player identifiers; not Cloudflare',roster,counts:{codes:rooms.length,marked:rooms.filter(r=>r.marked).length,unmarked:rooms.filter(r=>!r.marked).length,legacyUndoOnly:rooms.filter(r=>r.legacyUndoOnly).length,staged:staged.length,unknown:unknown.length,unsafe:unsafe.length},rooms,staged,unknown,unsafe},null,2));
if(unsafe.length||unknown.length||staged.length||Object.values(roster).some(r=>r.status!=='readable'))process.exitCode=2;
