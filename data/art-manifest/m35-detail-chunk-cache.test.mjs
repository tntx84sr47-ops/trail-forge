import test from "node:test";
import assert from "node:assert/strict";
import {createDetailChunkCache} from "./m35-detail-chunk-cache.mjs";
import {createStreamingDetailStudy} from "./m35-streaming-detail-study.mjs";
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
const build=b=>[{id:b.ix+":"+b.iz,x:b.minX+.5,z:b.minZ+.5,revision:b.revision}];
test("negative chunks, gradual admission, bounded residency and revision invalidation",()=>{
 const c=createDetailChunkCache({chunkSize:4,radius:5,maxChunks:12,maxItems:12,maxBuilds:2});
 let f;for(let i=0;i<40;i++){f=c.step([-4.1,-.1],"a",build);assert.ok(f.stats.built<=2);assert.ok(f.stats.residentChunks<=12);assert.ok(f.stats.residentItems<=12);}
 assert.equal(f.pending,0);assert.equal(f.stats.built,0);assert.ok(f.loaded.some(k=>k.startsWith("-")));
 const old=f.stats.residentChunks;f=c.step([100,100],"b",build);assert.equal(f.stats.invalidated,old);assert.ok(f.items.every(i=>i.revision==="b"));assert.ok(f.stats.residentChunks<=2);
});
test("half-open scatter partition is exactly equal to a whole rectangle",()=>{
 const opts={profile:"hammock",seed:42,density:.8};const a=scatterGroundDetails({...opts,minX:-8,minZ:-8,maxX:8,maxZ:8}),b=[];
 for(let z=-8;z<8;z+=8)for(let x=-8;x<8;x+=8)b.push(...scatterGroundDetails({...opts,minX:x,minZ:z,maxX:x+8,maxZ:z+8}));
 const sort=v=>v.sort((a,b)=>a.id.localeCompare(b.id));assert.deepEqual(sort(a),sort(b));
});
test("LRU eviction, teleport and bounded build attempts",()=>{
 const c=createDetailChunkCache({chunkSize:4,radius:3,maxChunks:4,maxItems:4,maxBuilds:1});let evicted=0;
 for(let i=0;i<150;i++){const f=c.step([i*.7,0],"a",build);assert.ok(f.stats.built<=1);assert.ok(f.stats.residentChunks<=4&&f.stats.residentItems<=4);assert.equal(new Set(f.items.map(p=>p.id)).size,f.items.length);evicted+=f.stats.evicted;}
 assert.ok(evicted>0);
 const f=c.step([-200,200],"a",build);assert.ok(f.items.every(p=>p.x<-190&&p.z>190));
});
test("oversized and invalid chunks cannot enter residency",()=>{
 const c=createDetailChunkCache({maxItems:0,maxBuilds:1});const f=c.step([0,0],"a",build);assert.equal(f.stats.oversize,1);assert.equal(f.stats.residentItems,0);
 assert.throws(()=>c.step([0,0],"a",()=>[{id:"bad",x:999,z:999}]));
});
test("revision change immediately removes prior geometry including fade tails",()=>{
 const c=createStreamingDetailStudy({cacheOptions:{chunkSize:4,radius:3,maxChunks:4,maxItems:1000,maxBuilds:2}});
 const dry=(x,z)=>({height:0,blocked:false,waterDepth:0,clearance:100}),wet=(x,z)=>({height:0,blocked:true,waterDepth:1,clearance:0});
 let f;for(let i=0;i<6;i++)f=c.step({camera:[0,0],revision:"dry",sample:dry,density:.2});
 assert.ok(f.fade.draws.length>0);f=c.step({camera:[0,0],revision:"wet",sample:wet,density:.2});assert.equal(f.reset,true);assert.equal(f.fade.draws.length,0);assert.equal(f.target.selected.length,0);
});
