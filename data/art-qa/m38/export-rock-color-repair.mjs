import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {ROCK_PINS,repairRockColor} from './rock-color-repair.mjs';
const [root,out]=process.argv.slice(2);assert.ok(root&&out&&process.argv.length===4,'Usage: node export-rock-color-repair.mjs <pinned checkout> <fresh output dir>');
const hash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b),rows=[];
for(const p of ROCK_PINS){
 const source=readFileSync(resolve(root,'client/public/assets/rocks',p.name+'.glb'));
 assert.equal(source.length,p.bytes);assert.equal(hash(source),p.sha);
 const fixed=repairRockColor(source,decode);assert.equal(fixed.stats.components,p.expected);
 const again=repairRockColor(fixed.bytes,decode);assert.equal(again.stats.components,0);assert.deepEqual(again.bytes,fixed.bytes);
 rows.push({name:p.name,sourceSHA:p.sha,outputSHA:hash(fixed.bytes),...fixed});
}
mkdirSync(resolve(out),{recursive:false});
for(const r of rows)writeFileSync(resolve(out,r.name+'.glb'),r.bytes,{flag:'wx'});
console.log(JSON.stringify(rows.map(({bytes,...r})=>r),null,2));
