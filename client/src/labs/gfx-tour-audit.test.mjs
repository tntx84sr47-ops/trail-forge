import test from 'node:test';
import assert from 'node:assert/strict';
import {gfxTourSummary,gfxTourCompare} from './gfx-tour-audit.mjs';
const row=(progress,ms,calls=50,triangles=15000)=>({progress,ms,calls,triangles});
test('empty and corrupted frames are refused instead of reporting a fake fast run',()=>{
 assert.equal(gfxTourSummary('forest|clear',[]),null);
 assert.equal(gfxTourSummary('x',[row(.2,0),row(.5,Infinity),row(.2,-300)]),null);
});
test('reports real p95 per distance quarter and max GPU work, without averaging frame calls',()=>{
 const samples=[row(.1,12,51,13000),row(.2,14,54,14000),row(.3,17,53,16000),row(.4,19,55,15000),row(.6,21,58,17000),row(.7,23,60,19000),row(.8,24,63,20000),row(.99,31,61,18000)];
 const s=gfxTourSummary('forest|day|clear',samples);
 assert.equal(s.frames,8);assert.equal(s.p95Ms,31);
 assert.deepEqual(s.bins.map(x=>x.frames),[2,2,2,2]);
 assert.deepEqual(s.bins.map(x=>x.p95Ms),[14,19,23,31]);
 assert.equal(s.maxCalls,63);assert.equal(s.maxTriangles,20000);
});
test('compares exactly matching route/weather/day; reports deltas without asserting performance wins',()=>{
 const before=gfxTourSummary('forest|day|clear',[row(.1,12,40,1000),row(.2,12,40,1000),row(.3,12,40,1000),row(.4,12,40,1000),row(.6,12,40,1000),row(.7,12,40,1000),row(.8,18,42,1200),row(.9,18,42,1200)]);
 const after=gfxTourSummary('forest|day|clear',[row(.1,17,45,1600),row(.2,17,45,1600),row(.3,17,45,1600),row(.4,17,45,1600),row(.6,17,45,1600),row(.7,17,45,1600),row(.8,24,46,1300),row(.9,24,46,1300)]);
 assert.deepEqual(gfxTourCompare(before,after),{key:'forest|day|clear',beforeFrames:8,afterFrames:8,p95DeltaMs:6,callsDelta:4,trianglesDelta:400});
 assert.equal(gfxTourCompare(before,gfxTourSummary('forest|night|clear',[row(.2,17)])),null);
 assert.equal(gfxTourCompare(null,after),null);
});

test('retains a >250 ms freeze as a hitch instead of hiding it',()=>{
 const sample=[row(.1,12),row(.2,13),row(.3,14),row(.4,15),row(.6,16),row(.7,17),row(.8,18),row(.9,1100)];
 const report=gfxTourSummary('forest|day|clear',sample);
 assert.equal(report.frames,8);
 assert.equal(report.maxFrameMs,1100);
 assert.equal(report.hitches250,1);
 assert.equal(report.p95Ms,1100);
 assert.equal(report.complete,true);
});
test('rejects A/B comparison for incomplete or sparsely sampled routes',()=>{
 const short=gfxTourSummary('forest|day|clear',[row(.1,14),row(.9,16)]);
 const complete=gfxTourSummary('forest|day|clear',[row(.1,14),row(.2,14),row(.3,14),row(.4,14),row(.6,14),row(.7,14),row(.8,14),row(.9,14)]);
 assert.equal(short.complete,false);
 assert.equal(complete.complete,true);
 assert.equal(gfxTourCompare(short,complete),null);
});
