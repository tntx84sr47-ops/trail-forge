import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLifeState, neutralLife, stepLife } from '../../client/src/actors/hero-v2-life.ts';
test('identical seed and inputs replay exactly', () => {
  const a = createLifeState(42), b = createLifeState(42);
  for (let n = 0; n < 7200; n++) {
    const i = {dt: 1/60, idle: n % 500 < 430, fatigue: .7, attentionYaw: .1, speech: n % 200 < 100 ? .8 : 0};
    assert.deepEqual(stepLife(a, i), stepLife(b, i));
  }
});
test('bounds, finite inputs and actual irregular blinks', () => {
  const s = createLifeState(72), starts = [];
  let prior = 0;
  for (let n = 0; n < 7200; n++) {
    const p = stepLife(s, {dt: 1/60, idle: true, fatigue: Infinity, attentionYaw: 99, attentionPitch: -99, speech: 99});
    assert.ok(Object.values(p).every(Number.isFinite));
    assert.ok(Math.abs(p.breath) <= 1 && Math.abs(p.idleShift) <= 1 && Math.abs(p.yaw) <= .14 && Math.abs(p.pitch) <= .08);
    assert.ok(p.blink >= 0 && p.blink <= 1 && p.speech >= 0 && p.speech <= 1);
    if (!prior && p.blink > 0) starts.push(n/60);
    prior = p.blink;
  }
  assert.ok(starts.length > 15);
  const gaps = starts.slice(1).map((t, i) => t-starts[i]);
  assert.ok(gaps.every(x => x >= 2.38 && x <= 6.22));
  assert.ok(new Set(gaps.map(x => x.toFixed(2))).size > 5);
});
test('action, pause and rebuild handoff has immediate neutral and no catchup', () => {
  const s = createLifeState(3);
  for(let n=0;n<100;n++) stepLife(s,{dt:.016,idle:true,speech:1,attentionYaw:.14});
  assert.deepEqual(stepLife(s,{dt:10,idle:false,speech:1}), neutralLife());
  assert.deepEqual(stepLife(s,{dt:0,idle:true}), neutralLife());
  const a = structuredClone(s), b = structuredClone(s);
  assert.deepEqual(stepLife(a,{dt:300,idle:true}),stepLife(b,{dt:.1,idle:true}));
});
test('speech follows supplied envelope and returns to neutral, not generated words', () => {
  const s = createLifeState(7);
  for(let n=0;n<120;n++) stepLife(s,{dt:1/60,idle:true});
  const start=stepLife(s,{dt:1/60,idle:true,speech:1}).speech;
  assert.ok(start>0 && start<1);
  for(let n=0;n<120;n++) stepLife(s,{dt:1/60,idle:true,speech:1});
  assert.ok(s.speech>.99);
  for(let n=0;n<120;n++) stepLife(s,{dt:1/60,idle:true,speech:0});
  assert.ok(s.speech<1e-8);
});
test('independent identities and refresh rate consistency', () => {
  const a=createLifeState(1), b=createLifeState(2);
  assert.notEqual(stepLife(a,{dt:.1,idle:true}).idleShift,stepLife(b,{dt:.1,idle:true}).idleShift);
  const c=createLifeState(42), d=createLifeState(42);
  for(let n=0;n<60;n++) stepLife(c,{dt:1/60,idle:true,attentionYaw:.1});
  for(let n=0;n<30;n++) stepLife(d,{dt:1/30,idle:true,attentionYaw:.1});
  assert.ok(Math.abs(c.phase-d.phase)<1e-12 && Math.abs(c.yaw-d.yaw)<1e-12);
});

import { LifeFrameLayer } from '../../client/src/actors/hero-v2-life.ts';
function fixture(seed = 42) {
  let pose = {head: .31, chest: -.27, lid: .12, jaw: .18};
  let captures = 0, writes = 0;
  const port = {
    capture() { captures++; const saved = {...pose}; return () => { pose = saved; }; },
    apply(s) { writes++; pose.head += s.yaw; pose.chest += s.breath * .01; pose.lid += s.blink; pose.jaw += s.speech * .1; },
  };
  return {layer: new LifeFrameLayer(seed, port), port, read: () => ({...pose}), owner: p => {pose = {...p};}, counts: () => [captures,writes]};
}
test('frame layer restores full changing owner pose across 7200 idle/action frames', () => {
  const f = fixture(); let previous = f.read();
  for (let n=0; n<7200; n++) {
    f.layer.beforePose();
    assert.deepEqual(f.read(), previous);
    previous = {head: Math.sin(n*.03), chest: Math.cos(n*.07), lid: .13, jaw: .24};
    f.owner(previous);
    const idle = n%300<230;
    const s = f.layer.afterPose({dt:1/60,idle,attentionYaw:.11,speech:.4});
    if (!idle) {assert.deepEqual(f.read(),previous); assert.deepEqual(s,neutralLife());}
  }
  f.layer.dispose(); assert.deepEqual(f.read(),previous);
  f.layer.dispose(); assert.deepEqual(f.read(),previous);
});
test('missing beforePose fails closed; repeat beforePose is safe', () => {
  const f=fixture(), base=f.read();
  assert.throws(()=>f.layer.afterPose({dt:.1,idle:true}), /beforePose/);
  f.layer.beforePose(); f.layer.afterPose({dt:.1,idle:true,attentionYaw:.14});
  assert.throws(()=>f.layer.afterPose({dt:.1,idle:true}), /beforePose/);
  f.layer.beforePose(); f.layer.beforePose(); assert.deepEqual(f.read(),base);
  f.layer.afterPose({dt:0,idle:false}); assert.deepEqual(f.read(),base);
  f.layer.dispose(); assert.throws(()=>f.layer.beforePose(), /disposed/);
});
test('failed partial apply restores complete baseline and allows next frame', () => {
  const f=fixture(), base=f.read(), original=f.port.apply;
  f.port.apply=s=>{original(s);throw Error('partial apply');};
  f.layer.beforePose(); assert.throws(()=>f.layer.afterPose({dt:.1,idle:true}), /partial apply/);
  assert.deepEqual(f.read(),base);
  f.port.apply=original; f.layer.beforePose(); f.layer.afterPose({dt:.1,idle:true});
  f.layer.dispose(); assert.deepEqual(f.read(),base);
});
test('idle false never captures or writes, and two models stay independent', () => {
  const a=fixture(3), b=fixture(7), base=b.read();
  a.layer.beforePose(); a.layer.afterPose({dt:.1,idle:true,attentionYaw:.1});
  b.layer.beforePose(); b.layer.afterPose({dt:.1,idle:false});
  assert.deepEqual(b.counts(),[0,0]); assert.deepEqual(b.read(),base);
  a.layer.dispose(); assert.deepEqual(b.read(),base);
});
