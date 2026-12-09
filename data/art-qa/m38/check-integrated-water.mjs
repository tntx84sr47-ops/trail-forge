// Reproduce the integrated CPU audit from explicit immutable WORLD/M3.7 checkouts.
// Usage: node check-integrated-water.mjs <world-root> <lighting-root> <rain-root>
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {readGolden} from './golden-landscape.mjs';
import {waterReview} from './golden-water-review.mjs';
import {resolveWaterJunctions} from './resolve-water-junctions.mjs';
import {waterSeamAudit} from './water-seam-audit.mjs';
import {reconcileWaterSeams} from './reconcile-water-seams.mjs';
import {waterAppearance} from './water-appearance.mjs';
import {packWaterMasks,sampleIntegratedWater,WATER_REVIEW_TIERS} from './water-integrated-review.mjs';
const here=dirname(fileURLToPath(import.meta.url)),load=n=>JSON.parse(readFileSync(resolve(here,n),'utf8'));
const pins=load('water-interaction-pins.json'),lp=load('water-optics-lighting-pins.json');
const [world,lights,rainRoot]=process.argv.slice(2);if(!world||!lights||!rainRoot)throw Error('three pinned source roots required');
function pinned(root,p){const path=resolve(root,p.path),b=readFileSync(path);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),p.sha,p.path);return {path,b};}
const raw=pins.world.files.map(p=>pinned(world,p).b);
const {sampleLighting}=await import(pathToFileURL(pinned(lights,lp.files[0]).path).href),spec=JSON.parse(pinned(lights,lp.files[1]).b);
const {rainRipple}=await import(pathToFileURL(pinned(rainRoot,pins.rain).path).href);
const g=readGolden(JSON.parse(raw[0]),raw[1]),r=resolveWaterJunctions(waterReview(g,JSON.parse(raw[2]).rivers)),b=reconcileWaterSeams(r,waterSeamAudit(r)),a=waterAppearance(b);
let checks=0;const ok=x=>{checks++;assert.ok(x,'assertion '+checks)};
const seen=new Map();let packedBytes=0,oldBytes=0,maxMaskError=0;
for(const kind of ['lake','rivers']){const m=a[kind],packed=packWaterMasks(m);packedBytes+=packed.length;oldBytes+=m.foam.length*8;for(let i=0;i<m.p.length/3;i++){const p=m.p.slice(3*i,3*i+3).map(Math.fround),key=p.join(','),depth=Math.fround(m.depth[i]),normal=m.norm.slice(3*i,3*i+3),flow=m.flow.slice(2*i,2*i+2);for(const [j,v] of [[0,m.foam[i]],[1,m.roughness[i]]]){const e=Math.abs(packed[2*i+j]/255-v);ok(e<=.5/255+1e-12);maxMaskError=Math.max(maxMaskError,e);}if(!seen.has(key))seen.set(key,{p,depth,normal,flow,roughness:m.roughness[i]});}}
const stats={};for(const tier of Object.keys(WATER_REVIEW_TIERS)){let samples=0,min=Infinity,max=0,rainUsed=0,causticValid=0;for(const preset of lp.presets){const l=sampleLighting(spec,{...preset,zone:'river'});for(const {p,depth,normal,flow,roughness} of seen.values()){const q=sampleIntegratedWater({x:p[0],z:p[2],time:5,depth,normal,flow,roughness,view:[0,1,0],bottomAlbedo:[.19,.26,.13],lighting:l,wind:preset.weather==='storm'?1:.6,heading:.7,footprint:.015,turbidity:preset.weather==='storm'?.65:preset.weather==='rain'?.3:.1,rain:preset.weather==='storm'?1:preset.weather==='rain'?.7:0,distance:5,tier,receiverValid:true},{rainRipple});ok(Math.abs(Math.hypot(...q.normal)-1)<1e-12);ok(q.optics.rgb.every(v=>Number.isFinite(v)&&v>=0));ok(q.foam.coverage>=0&&q.foam.coverage<=1);ok(!q.causticApplied);ok(tier==='high'||q.causticDiagnostic.gain===1);ok(preset.id!=='night'||q.causticDiagnostic.gain===1);samples++;rainUsed+=+q.rainProviderUsed;causticValid+=+q.causticDiagnostic.valid;const y=q.optics.rgb.reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);min=Math.min(min,y);max=Math.max(max,y);}}stats[tier]={samples,rainUsed,causticValid,minLuminance:min,maxLuminance:max};}
const result={checks,positions:seen.size,stats,packedBytes,oldBytes,maxMaskError,triangles:b.lake.triangles+b.rivers.triangles};
const expected=load('golden-water-integration-audit.json');
for(const k of ['checks','positions','packedBytes','oldBytes','triangles'])assert.equal(result[k],expected[k],k);
assert.ok(Math.abs(result.maxMaskError-expected.maxMaskError)<1e-12);
for(const [tier,s] of Object.entries(stats))for(const [k,v] of Object.entries(s))assert.ok(Math.abs(v-expected.stats[tier][k])<1e-10,tier+' '+k);
console.log(JSON.stringify(result,null,2));
