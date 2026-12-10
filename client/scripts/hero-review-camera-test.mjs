import assert from 'node:assert/strict';
import {reviewAngles,reviewDistance} from '../src/render/gfx/hero-review-camera.mjs';
let n=0;
for(const h of [1.5,1.65,1.92,2.1])for(const w of [.65,.9,1.1])for(const a of [.18,.23,.35,.5,.71,1,1.42,2])for(const fov of [30,35,45]){
 const d=reviewDistance(h,w,a,fov),v=2*d*Math.tan(fov*Math.PI/360);
 assert.ok(Number.isFinite(d)&&h<=v*.85+1e-12&&w<=v*a*.85+1e-12);n++;
}
assert.deepEqual(Object.keys(reviewAngles),['front','quarter','side','back']);assert.equal(reviewAngles.back,Math.PI);console.log({n});
