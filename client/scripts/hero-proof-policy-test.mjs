import assert from 'node:assert/strict';
import {proofKinds,proofLabels,proofBlocker,proofView,splitViewport} from '../src/render/gfx/hero-proof-policy.mjs';
let states=0,ready=0,views=0,viewportStates=0;
for(const k of proofKinds)for(const atlasOn of [false,true])for(const atlasStatus of ['off','loading','ready','failed'])for(const surface of [false,true])for(const idleEligible of [false,true])for(const idleGate of [0,.1,.11,1])for(const grip of [0,1]){
 const s={atlasOn,atlasStatus,surface,idleEligible,idleGate,grip};
 const want=(!(k==='skin'||k==='combined'||k==='neckColor'||atlasOn)||atlasStatus==='ready')&&(k!=='hair'||surface)&&(k!=='idle'||idleEligible&&idleGate>.1&&grip===0);
 const got=proofBlocker(k,s)===null;assert.equal(got,want);if(got)ready++;states++;
}
for(const k of proofKinds)for(let previous=0;previous<4;previous++){assert.equal(proofView(k,previous),k==='trouserFit'||k==='trouserDQS'?5:k==='handFinish'||k==='handTopology'?2:k==='bootFinish'||k==='cuffFit'?4:(k==='neckNormals'||k==='neckColor'||k==='neckShape')?1:k==='proportions'?0:k==='boots'?4:k==='idle'?0:(k==='body'||k==='waist'||k==='neck'||k==='shoulders'||k==='textiles'||k==='construction'||k==='folds'||k==='shoulderAnchor'||k==='shirtPattern'||k==='clavicle'||k==='posture')?3:k==='combined'?(previous===1?1:0):1);assert.equal(proofLabels[k].length,2);views++;}
for(let w=2;w<=2048;w++)for(const h of [1,390,440,844,1024]){const v=splitViewport(w,h);assert.equal(v.rightX-v.half,w%2);assert.equal(v.rightX+v.half,w);assert.equal(v.aspect,v.half/h);viewportStates++;}
assert.ok(proofBlocker('posture',{postureAmount:0}));assert.equal(proofBlocker('posture',{postureAmount:-.2}),null);assert.ok(proofBlocker('clavicle',{claviclePotential:0}));assert.equal(proofBlocker('clavicle',{claviclePotential:.2}),null);assert.ok(proofBlocker('invalid',{}));assert.ok(proofBlocker('combined',{atlasStatus:'ready',connected:true}));assert.ok(proofBlocker('combined',{atlasStatus:'ready',neckReady:false}));console.log({states,ready,views,viewportStates});
