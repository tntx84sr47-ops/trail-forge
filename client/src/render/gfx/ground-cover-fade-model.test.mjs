import test from 'node:test';
import assert from 'node:assert/strict';
import {nearCoverFadeBounds,injectNearCoverFade} from './ground-cover-fade-model.mjs';

test('fade uses safety margin for cover radius and camera snap jitter',()=>{
  assert.deepEqual(nearCoverFadeBounds(35),[15,27]);
  assert.deepEqual(nearCoverFadeBounds(48),[28,40]);
  assert.deepEqual(nearCoverFadeBounds(64),[44,56]);
  for(const bad of [NaN,Infinity,-100,0])assert.deepEqual(nearCoverFadeBounds(bad),[0,1]);
});
test('patch retains wind and aim code and enables radial dither before standard three dithering',()=>{
  const fragment='varying vec3 vTfWorld;\n#include <color_fragment>\n/* existing aim and gust */\n#include <dithering_fragment>';
  const out=injectNearCoverFade(fragment);
  assert.ok(out.includes('uniform vec2 uTfCoverEdge;'));
  assert.ok(out.includes('tfCoverAlpha'));
  assert.ok(out.includes('cameraPosition.xz'));
  assert.ok(out.includes('/* existing aim and gust */'));
  assert.ok(out.indexOf('tfCoverAlpha')<out.indexOf('#include <dithering_fragment>'));
  assert.equal(out.match(/#include <dithering_fragment>/g)?.length,1);
  assert.equal(injectNearCoverFade(out),out);
});
test('fail closed on unexpected shader layouts',()=>{
  for(const shader of ['','some fragment','varying vec3 vTfWorld;','#include <dithering_fragment>'])
    assert.equal(injectNearCoverFade(shader),shader);
});
