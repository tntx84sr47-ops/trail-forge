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
