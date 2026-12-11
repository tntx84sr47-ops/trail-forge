import assert from 'node:assert/strict';
import { wantsAuthoredLiveHead, wantsTailoredLiveOutfit } from '../client/src/actors/hero-live-head-policy.mjs';
let n = 0;
for (const gender of ['male','female']) for (const hairStyle of ['short','buzz','long','bun','bald'])
for (const beard of ['none','stubble','short','full']) for (const lite of [false,true])
for (const search of ['', '?herohead=authored', '?herohead=0', '?herohead=authored-extra', '?other=herohead%3Dauthored', '?jac=0&herohead=authored']) {
  const expected = !lite && gender === 'male' && hairStyle === 'short' && beard === 'none' &&
    ['?herohead=authored','?jac=0&herohead=authored'].includes(search);
  assert.equal(wantsAuthoredLiveHead(search,{gender,hairStyle,beard},lite),expected);
  n++;
}
console.log(`${n} compatibility cases passed`);

let outfits = 0;
for (const gender of ['male','female']) for (const build of [0,.5,1])
for (const height of [0,.5,1]) for (const top of ['tee','long','vest'])
for (const bottom of ['jeans','cargo','shorts']) for (const shoes of ['boots','sneakers','sandals'])
for (const lite of [false,true]) for (const search of ['', '?herooutfit=tailored', '?herooutfit=0', '?herooutfit=tailored-extra', '?herohead=authored&herooutfit=tailored']) {
  const expected = !lite && gender === 'male' && build === .5 && height === .5 && top === 'long' &&
    bottom === 'jeans' && shoes === 'boots' && ['?herooutfit=tailored','?herohead=authored&herooutfit=tailored'].includes(search);
  assert.equal(wantsTailoredLiveOutfit(search,{gender,build,height,top,bottom,shoes},lite),expected);
  outfits++;
}
console.log(`${outfits} outfit compatibility cases passed`);
