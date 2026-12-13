# H12 mount playback continuity candidate
Base 23dd512fb8fb6b8561d1cc2d34922057b488cfe1. Review-only candidate; no production writes. Exact GLB git blob e1e18093e24adcc14fba62d695f533939e0778f4 (3,672,508 bytes), H12_Mount 370 keys/track and 15.375 s. Three r187, Node 24. This checks playback policy through real AnimationMixer on decoded production quaternion tracks; game state, collision, visual clearance, actual mount input, and device not tested. Keep H16 gate separate.

```diff
--- a/client/src/actors/hero-glb-live.ts
+++ b/client/src/actors/hero-glb-live.ts
@@ -525,7 +525,10 @@
   if (h.current !== action) {
     h.action?.fadeOut(0.1);
     const next = h.mixer.clipAction(clip);
-    next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.12).play();
+    // Mount includes an approach; hold the last seated pose while mounted.
+    const holdSeated = action === 'mount';
+    next.clampWhenFinished = holdSeated;
+    next.reset().setLoop(holdSeated ? THREE.LoopOnce : THREE.LoopRepeat, holdSeated ? 1 : Infinity).fadeIn(0.12).play();
     h.action = next;
     h.current = action;
     heroV2Stats.h12Clip = action;
```

Result at 15.355 -> 15.395 simulated seconds: old time wrapped to 0.020 s and joint deltas [pelvis 5.000°, thigh_l 67.183°, thigh_r 65.655°, calf_l 38.838°, calf_r 32.329°]. Candidate held time at 15.375 s and delta was <=0.001° on all tested joints; 600 more mixer updates (10 s) produced no measured change; stop reset active state, reentry advanced from zero, and an isolated gather control retained repeat/no clamp. No rule changes for socket, coordinates, reins, rig, export, or deploy. Held endpoint still counts as active H12 override, so existing h12Playing status is unchanged.

Reproduce in pinned working tree with existing client dependencies. Run the snippet below from repo root via `node --input-type=commonjs`. It compares the exact old policy and candidate without applying any changes. For actual integration, additionally capture an unpaused mounted walk through 15.375 s, dismount into walk, and remount; verify no clearance regressions on both sides.

```js
const fs = require('node:fs'), assert = require('node:assert/strict');
const crypto = require('node:crypto');
const THREE = require('./client/node_modules/three/build/three.cjs');
const bytes = fs.readFileSync('client/public/assets/hero-v2/actions/hero-g1-father-a-starter-mount-h12.glb');
const gitBlob = crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
assert.equal(gitBlob, 'e1e18093e24adcc14fba62d695f533939e0778f4');
const n = bytes.readUInt32LE(12), gl = JSON.parse(bytes.toString('utf8',20,20+n));
const names = new Set(['pelvis','thigh_l','thigh_r','calf_l','calf_r']);
const read = (id) => {
  const a=gl.accessors[id], view=gl.bufferViews[a.bufferView], width={SCALAR:1,VEC4:4}[a.type];
  assert.equal(a.componentType,5126); assert(width);
  const start=28+n+(view.byteOffset??0)+(a.byteOffset??0);
  return Array.from({length:a.count*width},(_,i)=>bytes.readFloatLE(start+Math.floor(i/width)*(view.byteStride??4*width)+4*(i%width)));
};
const anim=gl.animations[0], tracks=[];
for(const c of anim.channels){
  const name=gl.nodes[c.target.node].name;
  if(!names.has(name)||c.target.path!=='rotation') continue;
  const a=anim.samplers[c.sampler]; assert.equal(a.interpolation,'LINEAR');
  tracks.push(new THREE.QuaternionKeyframeTrack(name+'.quaternion',read(a.input),read(a.output)));
}
assert.equal(tracks.length,5);
const clip=new THREE.AnimationClip(anim.name,-1,tracks), D=clip.duration;
const setup=(hold)=>{
  const root=new THREE.Object3D();
  for(const t of tracks){const o=new THREE.Object3D();o.name=t.name.split('.')[0];root.add(o);}
  const mixer=new THREE.AnimationMixer(root), a=mixer.clipAction(clip);
  const start=()=>{a.clampWhenFinished=hold;a.reset().setLoop(hold?THREE.LoopOnce:THREE.LoopRepeat,hold?1:Infinity).fadeIn(.12).play();};
  const pose=()=>root.children.map(x=>x.quaternion.clone().normalize());
  start(); return {root,mixer,a,pose,start};
};
const delta=(a,b)=>a.map((qa,i)=>qa.angleTo(b[i])*180/Math.PI);
const across=(hold)=>{
  const v=setup(hold);v.mixer.update(D-.02);const pre=v.pose();v.mixer.update(.04);
  return {v,snap:delta(pre,v.pose())};
};
const old=across(false), fixed=across(true);
assert(old.v.a.time<.03&&Math.max(...old.snap)>30);
assert.equal(fixed.v.a.time,D); assert(Math.max(...fixed.snap)<.01);
const p=fixed.v.pose();
for(let i=0;i<600;i++)fixed.v.mixer.update(1/60);
assert(Math.max(...delta(p,fixed.v.pose()))<.01);
fixed.v.mixer.stopAllAction();fixed.v.start();fixed.v.mixer.update(.1);
assert(Math.abs(fixed.v.a.time-.1)<1e-9&&!fixed.v.a.paused);
console.log({tracks:tracks.map(t=>t.name),D,old:old.snap,fixed:fixed.snap});
```
