import assert from 'node:assert/strict';
import { wantsAuthoredLiveHead } from '../client/src/actors/hero-live-head-policy.mjs';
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
