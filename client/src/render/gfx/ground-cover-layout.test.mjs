import test from 'node:test';
import assert from 'node:assert/strict';
import {GROUND_COVER_MAX_INSTANCES,groundCoverCap,groundCoverSamples,groundCoverCells,groundCoverCacheKey} from './ground-cover-layout.mjs';

test('max tier cap does not exceed the allocated instance buffer',()=>{
  assert.equal(GROUND_COVER_MAX_INSTANCES,12000);
  for(const q of ['medium','high','ultra'])assert.ok(groundCoverCap(q)>0&&groundCoverCap(q)<=GROUND_COVER_MAX_INSTANCES);
  assert.equal(groundCoverCap('low'),0);
});
test('cover cells are unique, centre-first and ordered by Chebyshev radius',()=>{
  for(const span of [0,1,5,20,40]){
    const cells=[...groundCoverCells(span)];
    assert.equal(cells.length,(2*span+1)**2);
    assert.deepEqual(cells[0],[0,0]);
    assert.equal(new Set(cells.map(p=>p.join(','))).size,cells.length);
    let prev=0;const unique=new Set(cells.map(p=>p.join(',')));
    for(const [x,z] of cells){
      const r=Math.max(Math.abs(x),Math.abs(z));assert.ok(r>=prev&&r<=span);prev=r;
      assert.ok(unique.has((-x)+','+(-z)));
    }
  }
});
test('near ground is denser and invalid distances cannot produce instances',()=>{
  for(const tier of ['medium','high','ultra']){
    const n=groundCoverSamples(tier,1,64),m=groundCoverSamples(tier,28,64),f=groundCoverSamples(tier,58,64);
    assert.ok(n>m&&m>f&&f>0);
    assert.equal(groundCoverSamples(tier,65,64),0);
    for(const bad of [NaN,Infinity,-Infinity]){
      assert.equal(groundCoverSamples(tier,bad,64),0);
      assert.equal(groundCoverSamples(tier,1,bad),0);
    }
  }
});
test('each unmasked tier fits the budget with visible cover in all four outer quadrants',()=>{
  for(const [tier,radius] of [['medium',35],['high',48],['ultra',64]]){
    let total=0;const directions=new Set();
    for(const [x,z] of groundCoverCells(Math.ceil((radius+9)/2))){
      const dx=x*2+1,dz=z*2+1,d=Math.hypot(dx,dz),count=groundCoverSamples(tier,d,radius);
      total+=count;
      if(count&&d>=radius*.8)directions.add(Math.sign(dx)+','+Math.sign(dz));
    }
    assert.ok(total<=groundCoverCap(tier),tier+' overflow '+total);
    assert.ok(total>groundCoverCap(tier)*.7,tier+' cover under-filled');
    assert.equal(directions.size,4,tier+' outer quadrant missing');
  }
});

test('earthworks revision invalidates stationary cover, while stable snapshots keep their instance placement',()=>{
  const make=(rev,builds=[])=>groundCoverCacheKey(11,'moontrail',2,'high',3,-4,rev,builds);
  const rev0=make(0),rev1=make(1),rev2=make(2);
  assert.equal(rev0,make(undefined));
  assert.equal(rev1,make(1));
  assert.notEqual(rev0,rev1);
  assert.notEqual(rev1,rev2);
  assert.notEqual(make(2),make(2,[{uid:'hut',x:2,z:4}]));
  assert.notEqual(make(2,[{uid:'hut',x:2,z:4}]),make(2,[{uid:'hut',x:3,z:4}]));
  assert.equal(make(NaN),rev0);
  assert.equal(make(-2),rev0);
});
