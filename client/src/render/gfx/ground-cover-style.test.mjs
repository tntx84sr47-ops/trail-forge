import test from 'node:test';
import assert from 'node:assert/strict';
import { COVER_PALETTES,groundCoverRegion,groundCoverStyle } from './ground-cover-style.mjs';

test('map polygons select a local biome before nearest-centre fallback',()=>{
  const regions=[
    {id:'forest',mapId:'moontrail',centre:[0,0],polygon:[[-5,-5],[5,-5],[5,5],[-5,5]]},
    {id:'meadow',mapId:'moontrail',centre:[30,0],polygon:[[25,-5],[35,-5],[35,5],[25,5]]},
    {id:'lighthouse',mapId:'florida',centre:[0,0],polygon:[[-8,-8],[8,-8],[8,8],[-8,8]]}
  ];
  assert.equal(groundCoverRegion(regions,'moontrail',2,1),'forest');
  assert.equal(groundCoverRegion(regions,'moontrail',27,1),'meadow');
  assert.equal(groundCoverRegion(regions,'moontrail',70,1),'meadow');
  assert.equal(groundCoverRegion(regions,'florida',0,0),'lighthouse');
  assert.equal(groundCoverRegion(regions,'missing',0,0),'default');
  assert.equal(groundCoverRegion(regions,'moontrail',NaN,0),'default');
});

test('each 2m cell has deterministic tint and bounded nonuniform silhouette',()=>{
  for(const region of Object.keys(COVER_PALETTES))for(let slot=0;slot<100;slot++){
    const a=groundCoverStyle(region,slot%10,Math.floor(slot/10),slot,42,.1);
    assert.deepEqual(a,groundCoverStyle(region,slot%10,Math.floor(slot/10),slot,42,.1));
    assert.ok(Number.isInteger(a.color)&&a.color>=0&&a.color<=0xffffff);
    assert.ok(a.width>=.7&&a.width<1.28&&a.height>=.68&&a.height<1.58);
    assert.ok(Math.abs(a.tiltX)<=.075&&Math.abs(a.tiltZ)<=.075);
  }
});

test('region palettes differ; rare flower accents never appear on steep ground',()=>{
  let blooms=0;
  const greens=new Set(),dry=new Set();
  for(let i=0;i<10000;i++){
    const x=i%100,z=Math.floor(i/100),slot=i%17;
    const lake=groundCoverStyle('lake',x,z,slot,42,.1);
    const ridge=groundCoverStyle('ridge',x,z,slot,42,.1);
    greens.add(lake.color);dry.add(ridge.color);
    blooms+=lake.bloom?1:0;
    assert.equal(groundCoverStyle('lake',x,z,slot,42,.5).bloom,false);
  }
  assert.ok(blooms>=50&&blooms<=220,'flower density should be ~1.4%, got '+blooms);
  assert.ok(greens.size>5&&dry.size>5);
  assert.notDeepEqual([...COVER_PALETTES.forest],[...COVER_PALETTES.meadow]);
});
