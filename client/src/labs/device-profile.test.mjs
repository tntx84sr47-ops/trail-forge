import test from 'node:test';
import assert from 'node:assert/strict';
import {graphicsDeviceProfile as profile} from './device-profile.mjs';
test('MacBook Safari reports macOS without guessing M1/M2/M3 or exact hardware',()=>{
 const v=profile('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.2 Safari/605.1.15','MacIntel',0,1440,900,2);
 assert.equal(v.os,'macOS');assert.equal(v.browser,'Safari');assert.equal(v.viewport,'1440x900');assert.equal(v.dpr,2);assert.match(v.chip,/not available/);
});
test('iPadOS desktop UA is not mistaken for a MacBook',()=>{
 const v=profile('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15','MacIntel',5,1024,768,2);
 assert.equal(v.os,'iOS/iPadOS');
});
test('iPhone Safari and Chrome Mac are distinct comparison targets',()=>{
 assert.equal(profile('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605.1.15 Safari/604.1','iPhone',5,390,844,3).os,'iOS/iPadOS');
 const m=profile('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0.0.0 Safari/537.36','MacIntel',0,1280,720,1);
 assert.equal(m.os,'macOS');assert.equal(m.browser,'Chrome');
});
