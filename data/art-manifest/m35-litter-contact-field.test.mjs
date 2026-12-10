import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {extractTriangles,contactField,summarize} from "./m35-litter-contact-field.mjs";
const base=new URL("./m35-litter-density-kit/",import.meta.url);
const doc=JSON.parse(readFileSync(new URL("patch.gltf",base),"utf8"));
const buffers=doc.buffers.map(b=>{const bytes=readFileSync(new URL(b.uri,base));assert.equal(bytes.length,b.byteLength);return bytes});
test("published density fixture, field is finite, bounded and order-independent",()=>{
 const t=extractTriangles(doc,buffers,"enhanced-density"),old=extractTriangles(doc,buffers,"legacy-density");
 assert.equal(t.length,4386);assert.equal(old.length,2068);
 const f=contactField(t),rev=contactField([...t].reverse()),empty=contactField([]);
 for(let i=0;i<f.field.length;i++){assert.equal(f.field[i],rev.field[i]);assert.ok(f.field[i]>=0&&f.field[i]<=.38000002);assert.equal(empty.field[i],0)}
 assert.equal(summarize(f).active,9158);assert.equal(summarize(contactField(old)).active,9688);
});
test("elevation, input rejection, triangle duplicates and boundary taper",()=>{
 const ground=()=>0,t=[[[-.02,0,-.02],[.02,0,-.02],[0,0,.02]]],high=t.map(q=>q.map(([x,y,z])=>[x,y+.03,z]));
 assert.ok(summarize(contactField(t,{ground})).max>.3);
 assert.equal(summarize(contactField(high,{ground})).max,0);
 assert.deepEqual(contactField(t,{ground}).field,contactField([...t,...t],{ground}).field);
 assert.throws(()=>contactField(t,{size:0}));assert.throws(()=>contactField([[[NaN,0,0],[0,0,0],[0,0,0]]]));
 const edge=[[[-.3,0,-.3],[.3,0,-.3],[0,0,.3]]],f=contactField(edge,{ground});
 assert.ok(f.field[64]<.05);
});
