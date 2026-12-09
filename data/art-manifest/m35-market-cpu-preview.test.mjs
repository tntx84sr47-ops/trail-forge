import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderMarketMesh,compareMarketMesh} from "./m35-market-cpu-preview.mjs";
import {bakeDetailMaterial} from "./m35-detail-materials.mjs";
import {bakeLitterMaterial} from "./m35-litter-material.mjs";
import {bakeLimestone} from "./m35-limestone-material.mjs";
import {detailPng} from "./m35-textured-detail-gltf.mjs";
const root=new URL("./",import.meta.url),json=n=>JSON.parse(readFileSync(new URL(n,root),"utf8"));
test("V11c.9 matched preview evidence regenerates from published geometry and map bytes",()=>{
 const aDir="m35-market-indexed-kit/",bDir="m35-market-stone-kit/",a=json(aDir+"pbr.gltf"),b=json(bDir+"dry.gltf"),w=json(bDir+"wet.gltf"),ab=a.buffers.map(x=>readFileSync(new URL(aDir+x.uri,root))),bb=b.buffers.map(x=>readFileSync(new URL(bDir+x.uri,root)));
 const maps={bark:bakeDetailMaterial("bark",128,42),endgrain:bakeDetailMaterial("endgrain",128,42),dry_leaf:bakeDetailMaterial("dry_leaf",128,42),limestone:bakeLitterMaterial("limestone",64,42),needle:bakeLitterMaterial("needle",64,42),leaf_fragment:bakeLitterMaterial("leaf_fragment",64,42),limestone_dry:bakeLimestone(128,42,0),limestone_wet:bakeLimestone(128,42,1)};
 const prefixes={bark:"m35-textured-detail/m35-detail-bark",endgrain:"m35-textured-detail/m35-detail-endgrain",dry_leaf:"m35-textured-detail/m35-detail-dry_leaf",limestone:"m35-market-full-kit/m35-limestone",needle:"m35-market-full-kit/m35-needle",leaf_fragment:"m35-market-full-kit/m35-leaf_fragment",limestone_dry:"m35-market-limestone-kit/m35-limestone-dry",limestone_wet:"m35-market-limestone-kit/m35-limestone-wet"};
 for(const [k,m] of Object.entries(maps))for(const role of ["albedo","normal","orm"])assert.deepEqual(Buffer.from(detailPng(m.size,m.size,m[role],role==="albedo")),readFileSync(new URL(prefixes[k]+"-"+role+".png",root)));
 const metrics=[];
 function compare(name,meshIndex,x,y,xb,yb,includeMesh){const A=renderMarketMesh(x,xb,meshIndex,maps),B=renderMarketMesh(y,yb,meshIndex,maps,{camera:A.camera}),z=compareMarketMesh(A,B);assert.equal(z.metrics.maskDifference,0);assert.equal(z.metrics.trianglesBefore,z.metrics.trianglesAfter);assert.deepEqual(Buffer.from(detailPng(z.width,z.height,z.rgba,true)),readFileSync(new URL("../../docs/shots/m35-v11c9-"+name+".png",root)));metrics.push({name,...(includeMesh?{mesh:x.meshes[meshIndex].name}:{}),...z.metrics});}
 for(const [name,i] of [["stone",1],["wood",0],["leaf",7],["pine",6]])compare(name,i,a,b,ab,bb,true);
 compare("dry-wet",1,b,w,bb,bb,false);assert.deepEqual(metrics,json("m35-market-cpu-preview-metrics.json"));
});