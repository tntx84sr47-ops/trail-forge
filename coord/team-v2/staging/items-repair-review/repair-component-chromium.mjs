import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.TF_TEST_CHROMIUM??'/tmp/chromium',args:['--disable-dev-shm-usage']});
try {
const p=await browser.newPage({viewport:{width:956,height:440},hasTouch:true,isMobile:true});
p.on('pageerror',e=>console.error('PAGE ERROR',e.message));
await p.goto(new URL('items-touch-fixture.html',process.env.TF_APP??'http://127.0.0.1:4883/').href,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>typeof window.getRepairFixture==='function',null,{timeout:45000});
const pos=await p.locator('.gear-slot').boundingBox();
const c=await p.context().newCDPSession(p),pt={x:pos.x+pos.width/2,y:pos.y+pos.height/2,id:1};
const act=(type,touchPoints=[])=>c.send('Input.dispatchTouchEvent',{ type, touchPoints });
const state=()=>p.evaluate(()=>window.getRepairFixture());
const isOpen=()=>p.locator('.rp-row.on[data-rp-target="s:bag"]').isVisible();
const wait=ms=>new Promise(r=>setTimeout(r,ms));
await act('touchStart',[pt]);await wait(280);await act('touchEnd');
assert.equal(await isOpen(),false);assert.equal((await state()).fallthrough,1);
await act('touchStart',[pt]);await wait(180);await act('touchMove',[{...pt,x:pt.x+25}]);await act('touchMove',[pt]);await wait(500);await act('touchEnd');
assert.equal(await isOpen(),false);
await act('touchStart',[pt]);await wait(520);await act('touchCancel');
assert.equal(await isOpen(),false);
const before=await state();
await act('touchStart',[pt]);await wait(550);assert.equal(await isOpen(),false);await act('touchEnd');
await p.locator('.rp-row.on[data-rp-target="s:bag"]').waitFor({timeout:6000});
assert.deepEqual(await state(),before);
if(process.env.TF_REPAIR_SHOT)await p.screenshot({path:process.env.TF_REPAIR_SHOT});
console.log('COMPONENT 956x440 real Chromium CDP touch: 280ms pass-through, move and cancel no opener, 550ms release opened actual Repair UI on actual createGame bag, unchanged coins/bag/condition/inventory; capture stopped underlying click');
} finally {await browser.close();}
