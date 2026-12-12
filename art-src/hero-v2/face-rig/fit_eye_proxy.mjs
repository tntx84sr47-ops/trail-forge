import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {vertices,fitEyeProxy} from './fit_eye_proxy_core.mjs';
const [input,sha,output]=process.argv.slice(2);
if(!input||!sha||!output||process.argv.length!==5||!/^[a-f0-9]{64}$/i.test(sha)||existsSync(output))throw Error('usage: node fit_eye_proxy.mjs <full hm08 source-order OBJ> <SHA256> <fresh output dir>');
const hash=(algo,b)=>createHash(algo).update(b).digest('hex');
const data=readFileSync(input);
if(hash('sha256',data)!==sha.toLowerCase())throw Error('input SHA256 mismatch');
const base=vertices(data.toString('utf8'));
const dir=join(dirname(fileURLToPath(import.meta.url)),'source-intake');
const pins=JSON.parse(readFileSync(join(dir,'SOURCE-PINS.json'),'utf8'));
if(pins.source_commit!=='a8bc2d54ff0ac92e78ff71431b1023eda42bf482')throw Error('source pin mismatch');
function read(p){const x=readFileSync(join(dir,p)),rec=pins.files.find(a=>a.path===p);if(!rec||rec.size!==x.length||hash('sha1',Buffer.concat([Buffer.from('blob '+x.length+'\0'),x]))!==rec.sha)throw Error('asset pin mismatch '+p);return x;}
const prefix='makehuman/data/eyes/';
const results={};
for(const lod of ['high-poly','low-poly']){const p=prefix+lod+'/'+lod;results[lod]=fitEyeProxy(base,read(p+'.obj').toString('utf8'),read(p+'.mhclo').toString('utf8'));}
const texture=read(prefix+'materials/brown_eye.png');
mkdirSync(output);
const receipt={status:'source-space fit only; no artistic/closure/runtime acceptance',inputSha256:sha,sourceOrder:'caller must preserve all hm08 IDs incl helpers; retopology is not valid input',assets:{}};
for(const [lod,res] of Object.entries(results)){writeFileSync(join(output,lod+'.obj'),res.obj);receipt.assets[lod]={...res.stats,sha256:hash('sha256',res.obj)};}
writeFileSync(join(output,'brown_eye.png'),texture);
writeFileSync(join(output,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
