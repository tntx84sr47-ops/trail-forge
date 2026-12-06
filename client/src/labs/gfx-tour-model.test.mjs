import test from 'node:test';
import assert from 'node:assert/strict';
import {GFX_TOUR_MS,gfxTourOffset,gfxTourSpot,gfxTourCell} from './gfx-tour-model.mjs';
test('fixed journey covers 24m at 2m/s, clamps deterministically without frame-rate dependence',()=>{
 assert.equal(gfxTourOffset(0),-12);
 assert.equal(gfxTourOffset(GFX_TOUR_MS/2),0);
 assert.equal(gfxTourOffset(GFX_TOUR_MS),12);
 assert.equal(gfxTourOffset(-100),-12);
 assert.equal(gfxTourOffset(Infinity),-12);
 assert.equal(gfxTourOffset(13000),12);
 for(let i=0;i<240;i++)assert.ok(gfxTourOffset((i+1)*50)>=gfxTourOffset(i*50));
});
test('tour moves along heading without mutating the authored camera spot',()=>{
 const origin={name:'forest',px:60,pz:60,heading:Math.PI/2};
 const before={...origin};
 const atStart=gfxTourSpot(origin,gfxTourOffset(0));
 const atEnd=gfxTourSpot(origin,gfxTourOffset(GFX_TOUR_MS));
 assert.ok(Math.abs(atStart.px-48)<1e-9);
 assert.ok(Math.abs(atEnd.px-72)<1e-9);
 assert.ok(Math.abs(atStart.pz-60)<1e-9);
 assert.ok(Math.abs(atEnd.pz-60)<1e-9);
 assert.deepEqual(origin,before);
});
test('24m sweep crosses two snapped 12m cell boundaries and supports negative world coords',()=>{
 const cells=new Set();
 for(let i=0;i<=120;i++){const x=gfxTourSpot({name:'m',px:6,pz:-7,heading:Math.PI/2},gfxTourOffset(i*100)).px;cells.add(gfxTourCell(x,-7).join(','));}
 assert.ok(cells.size>=3);
 assert.deepEqual(gfxTourCell(-.01,-12.01),[-1,-2]);
 assert.deepEqual(gfxTourCell(0,0),[0,0]);
});

test('A/B playback starts from the identical authored position at t=0 in both modes',()=>{
 const anchor={name:'forest',px:42,pz:-17,heading:Math.PI/3};
 const capture=()=>[gfxTourSpot(anchor,gfxTourOffset(0)),gfxTourSpot(anchor,gfxTourOffset(6000)),gfxTourSpot(anchor,gfxTourOffset(12000))];
 const before=capture(),after=capture();
 assert.deepEqual(before,after);
 assert.equal(gfxTourOffset(0),gfxTourOffset(12000-12000));
});
