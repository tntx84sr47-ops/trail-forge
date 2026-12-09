import assert from 'node:assert/strict';
import {alignWeatherSamples} from './m37-align-weather-samples.mjs';
const make=(times,mix=.5)=>times.map(sim_seconds=>({sim_seconds,weather_mix:mix}));
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};
const r=alignWeatherSamples(make([.10,.17]),make([.04,.11]));eq(r.pairs,[[0,0],[1,1]]);ok(Math.abs(r.totalOffsetSeconds-.12)<1e-12,'greedy counterexample');
eq(alignWeatherSamples(make([.1]),make([.04,.11])).pairs,[[0,1]]);
eq(alignWeatherSamples(make([1],0),make([1],.001)).pairs,[]);
eq(alignWeatherSamples(make([1],1),make([1],.999)).pairs,[]);
eq(alignWeatherSamples(make([1],.4),make([1],.43)).pairs,[]);
eq(alignWeatherSamples([],make([1])).pairs,[]);
assert.throws(()=>alignWeatherSamples(make([2,1]),make([1])));checks++;
assert.throws(()=>alignWeatherSamples(make(Array(121).fill(1)),[]));checks++;
// Independent exhaustive enumeration of all ordered pairings for short sequences.
function brute(a,b){let bestN=0,bestCost=0;function visit(i,j,n,c){if(n>bestN||(n===bestN&&c<bestCost)){bestN=n;bestCost=c;}for(let x=i;x<a.length;x++)for(let y=j;y<b.length;y++){const d=Math.abs(a[x].sim_seconds-b[y].sim_seconds);if(d<=.075+1e-12)visit(x+1,y+1,n+1,c+d);}}visit(0,0,0,0);return [bestN,bestCost];}
const subsets=Array.from({length:32},(_,mask)=>make([0,.04,.08,.12,.16].filter((_,i)=>mask&(1<<i))));
for(const a of subsets)for(const b of subsets){const out=alignWeatherSamples(a,b),[n,c]=brute(a,b);ok(out.pairs.length===n,'optimal cardinality');ok(Math.abs(out.totalOffsetSeconds-c)<1e-10,'optimal offset');ok(out.pairs.every(([i,j],k)=>k===0||(i>out.pairs[k-1][0]&&j>out.pairs[k-1][1])),'ordered uniqueness');}
const full=make(Array.from({length:120},(_,i)=>i*.1));eq(alignWeatherSamples(full,full).pairs.length,120);
console.log(JSON.stringify({suite:'M37 optimal weather alignment',checks,exhaustiveCases:1024,synthetic:true,visualAccepted:false,deviceAccepted:false}));
