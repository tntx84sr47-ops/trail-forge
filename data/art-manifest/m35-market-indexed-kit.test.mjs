import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compactMarketKit} from "./m35-market-indexed-kit.mjs";
const full=new URL("./m35-market-full-kit/",import.meta.url), out=new URL("./m35-market-indexed-kit/",import.meta.url);
const json=(dir,name)=>JSON.parse(readFileSync(new URL(name,dir),"utf8"));
test("V11c.3 published assets regenerate exactly from V11c.2",()=>{
 const c=json(full,"control.gltf"),p=json(full,"pbr.gltf"),buffers=c.buffers.map(b=>readFileSync(new URL(b.uri,full)));
 const g=compactMarketKit(c,p,buffers);
 assert.deepEqual(g.control,json(out,"control.gltf"));
 assert.deepEqual(g.pbr,json(out,"pbr.gltf"));
 assert.deepEqual(g.metrics,json(out,"metrics.json"));
 for(const [name,bytes] of Object.entries(g.files))assert.deepEqual(Buffer.from(bytes),readFileSync(new URL(name,out)));
 assert.equal(g.metrics.nodes,215);assert.equal(g.metrics.meshes,46);assert.equal(g.metrics.triangles,9596);
 assert.ok(g.metrics.geometryAfter<g.metrics.geometryBefore/2);
 for(const image of g.pbr.images)assert.ok(readFileSync(new URL(image.uri,out)).length>0);
});
test("V11c.3 rejects inconsistent source buffer lengths",()=>{
 const c=json(full,"control.gltf"),p=json(full,"pbr.gltf"),buffers=c.buffers.map(b=>readFileSync(new URL(b.uri,full)));
 buffers[0]=buffers[0].subarray(1);
 assert.throws(()=>compactMarketKit(c,p,buffers),/source buffer sizes/);
});
