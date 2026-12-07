/* LEAD G4: tapExactly() names what covers a button instead of tapping the wrong thing. Plain page, no game. */
import { test, expect, chromium } from '@playwright/test';
import { SWIFT, hitCheck, tapExactly } from './helpers/touch';

test('tapExactly taps a free button and throws with the name of a covering element', async () => {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await page.setContent(`<button id="free" style="position:absolute;left:10px;top:10px;width:80px;height:50px">free</button>
    <button id="under" style="position:absolute;left:200px;top:10px;width:80px;height:50px">under</button>
    <div id="cover" class="veil dark" style="position:absolute;left:190px;top:0;width:120px;height:80px"></div>
    <script>window.hits=[];for(const id of ['free','under','cover'])document.getElementById(id).addEventListener('touchstart',()=>window.hits.push(id));</script>`);
  expect((await hitCheck(page, '#free')).ok).toBe(true);
  const bad = await hitCheck(page, '#under');
  expect(bad.ok).toBe(false);
  expect(bad.hit).toBe('div#cover.veil.dark');
  await tapExactly(page, cdp, '#free');
  await expect(tapExactly(page, cdp, '#under')).rejects.toThrow(/#under is covered by div#cover\.veil\.dark/);
  expect(await page.evaluate(() => (window as unknown as { hits: string[] }).hits)).toEqual(['free']); // nothing was tapped on the cover
  await browser.close();
});
