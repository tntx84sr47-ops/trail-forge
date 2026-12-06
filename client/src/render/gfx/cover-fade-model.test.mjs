import test from 'node:test';
import assert from 'node:assert/strict';
import { fadeAlpha, patchVegetationFade } from './cover-fade-model.mjs';

const profiles = [
  { kind: 'undergrowth', start: 125, end: 150, maxDistance: 170 },
  { kind: 'reeds', start: 145, end: 170, maxDistance: 190 },
];
for (const p of profiles) {
  test(`${p.kind} has bounded monotone fade, 20m cull margin`, () => {
    assert.equal(p.maxDistance - p.end, 20);
    let last = 1;
    for (let d = 0; d <= p.maxDistance + 25; d += 0.25) {
      const a = fadeAlpha(d, p.start, p.end);
      assert.ok(a >= 0 && a <= 1 && a <= last + 1e-12, `distance ${d}, alpha ${a}`);
      if (d <= p.start) assert.equal(a, 1);
      if (d >= p.end) assert.equal(a, 0);
      last = a;
    }
    assert.ok(Math.abs(fadeAlpha((p.start + p.end) / 2, p.start, p.end) - 0.5) < 1e-12);
  });
}

test('unknown or malformed shader anchors fail closed', () => {
  const v = '#include <common>\nvoid main(){vec3 transformed=vec3(0.0); #include <fog_vertex> }';
  const f = '#include <common>\nvoid main(){ #include <color_fragment> if (tfAim.w > .5) discard; }';
  assert.equal(patchVegetationFade(v, f, 150, 125), null);
  assert.equal(patchVegetationFade(v, f, 0, Infinity), null);
  assert.equal(patchVegetationFade(v.replace('fog_vertex', 'fog_skip'), f, 125, 150), null);
  assert.equal(patchVegetationFade(v, f + f, 125, 150), null);
  const p = patchVegetationFade(v, f, 125, 150);
  assert.ok(p);
  assert.match(p.vertexShader, /instanceMatrix \* tfCoverPos/);
  assert.match(p.vertexShader, /cameraPosition\.xz/);
  assert.match(p.vertexShader, /#include <fog_vertex>/);
  assert.match(p.fragmentShader, /tfAim\.w/);
  assert.match(p.fragmentShader, /tfCoverNoise/);
  assert.match(p.fragmentShader, /150\.000/);
  assert.equal(patchVegetationFade(p.vertexShader, p.fragmentShader, 125, 150), null);
});

test('invalid math inputs do not cause undefined discard', () => {
  for (const bad of [NaN, Infinity, -Infinity]) assert.equal(fadeAlpha(bad, 125, 150), 1);
  assert.equal(fadeAlpha(120, 150, 150), 1);
  assert.equal(fadeAlpha(120, -1, 150), 1);
});
