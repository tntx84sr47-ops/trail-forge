import test from "node:test";
import assert from "node:assert/strict";
import {legacyGroundMaps} from "./m35-legacy-ground.mjs";
function fixture(){const n=64,base={width:n,height:n,data:new Uint8Array(n*n*3)},normal={width:n,height:n,data:new Uint8Array(n*n*3)};for(let i=0;i<n*n;i++){base.data.set(i%2?[255,255,255]:[0,0,0],i*3);normal.data.set([128,191,238],i*3);}return [base,normal];}
test("linear-light downsample and provisional ORM",()=>{const m=legacyGroundMaps(...fixture(),32,"GL",.8);assert.equal(m.albedo[0],188);assert.deepEqual([...m.orm.slice(0,4)],[255,204,0,255]);assert.equal(m.provisional,true);assert.equal(m.invalidNormalFraction,0);});
test("DX inversion and unit normal",()=>{const a=legacyGroundMaps(...fixture(),32,"GL",.8),b=legacyGroundMaps(...fixture(),32,"DX",.8);assert.equal(a.normal[1]+b.normal[1],255);assert.ok(Math.abs(Math.hypot(...[0,1,2].map(c=>a.normal[c]/127.5-1))-1)<.014);});
test("reject missing metadata and upsample",()=>{assert.throws(()=>legacyGroundMaps(...fixture(),32,"unknown",.8));assert.throws(()=>legacyGroundMaps(...fixture(),128,"GL",.8));assert.throws(()=>legacyGroundMaps(...fixture(),32,"GL",NaN));});
test("invalid normals counted and fallback",()=>{const [b,n]=fixture();n.data.fill(0);const m=legacyGroundMaps(b,n,32,"GL",.8);assert.equal(m.invalidNormalFraction,1);assert.deepEqual([...m.normal.slice(0,4)],[128,128,255,255]);});
