import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const original=fs.readFileSync('w208-art-grip.mjs','utf8');
const before='[n.gripL?.children.length?.valueOf()?1:0,n.gripR?.children.length?.valueOf()?1:0]';
const after='[n.gripL?.children.some(x=>x.name===`tool:lantern`)?0.6:n.gripL?.children.length?1:0,n.gripR?.children.some(x=>x.name===`tool:hammer`)?0.8:n.gripR?.children.length?1:0]';
assert.equal(original.split(before).length,2);
const candidate=original.replace(before,after);
assert.equal(candidate.replace(after,before),original);
fs.writeFileSync('w208-art-grip-profile.mjs',candidate);
const audit=fs.readFileSync('w208-contact-audit.mjs','utf8');
const old="const modes=[['baseline',await import('./hero-adult-BPPk0xlL.js'),await import('./hero-art-live-CtsxT6ax.js')],['grip',await import('./w208-adult-grip.mjs'),await import('./w208-art-grip.mjs')]];";
const next="const modes=[['grip',await import('./w208-adult-grip.mjs'),await import('./w208-art-grip.mjs')],['profile',await import('./w208-adult-grip.mjs'),await import('./w208-art-grip-profile.mjs')]];";
assert.equal(audit.split(old).length,2);
fs.writeFileSync('w208-profile-audit.mjs',audit.replace(old,next));
const result=spawnSync(process.execPath,['w208-profile-audit.mjs'],{encoding:'utf8',maxBuffer:8*1024*1024});
assert.equal(result.status,0,result.stderr);
const rows=JSON.parse(result.stdout);
assert.equal(rows.length,60);
const count=mode=>rows.filter(r=>r.mode===mode&&Math.min(...r.minMm)<=5).length;
assert.equal(count('grip'),18);assert.equal(count('profile'),24);
for(const r of rows.filter(r=>r.mode==='profile')){
 const prev=rows.find(p=>p.mode==='grip'&&p.kind===r.kind&&p.lite===r.lite&&p.lookName===r.lookName);
 if(r.kind==='lantern'||r.kind==='hammer')assert.ok(Math.min(...r.minMm)<Math.min(...prev.minMm));
 else {assert.ok(r.minMm.every((v,i)=>Math.abs(v-prev.minMm[i])<=.03));assert.deepEqual(r.within5mm,prev.within5mm);}
}
assert.equal(fs.readFileSync('w208-art-grip.mjs','utf8'),original);
process.stdout.write(result.stdout);
