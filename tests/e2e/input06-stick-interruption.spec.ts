import { expect, test, type Page, type CDPSession } from '@playwright/test';
import { launch, touch } from './helpers/touch';

// Separate from input06-touch-cancel (ordinary two-finger gesture). Here test loss
// of the joystick pointer's capture while the finger has NOT sent touchEnd.
// The blur event is explicitly synthetic, not physical app backgrounding.
async function startStick(page: Page, cdp: CDPSession, id: number) {
  const pt = await page.evaluate(() => {
    const zone = document.getElementById('stickZone')!;
    for (const yf of [.70, .60, .80]) for (const xf of [.18, .25, .32]) {
      const x = Math.round(innerWidth * xf), y = Math.round(innerHeight * yf);
      if (document.elementFromPoint(x,y)?.closest('#stickZone') === zone) return {x,y};
    }
    throw new Error('No exposed stick zone');
  });
  await touch(cdp, 'touchStart', [{...pt,id}]);
  for (let i=1;i<=8;i++) {
    await touch(cdp, 'touchMove', [{x:pt.x,y:pt.y-44*i/8,id}]);
    await page.waitForTimeout(40);
  }
  await expect(page.locator('#stick')).toBeVisible();
  return pt;
}
const pose = (page: Page) => page.evaluate(() => {
  const p = (window as any).__tf.state.player.position;
  return {x:p.x as number,z:p.z as number};
});
type Pose = Awaited<ReturnType<typeof pose>>;
const distance = (a: Pose,b: Pose) => Math.hypot(b.x-a.x,b.z-a.z);

for (const viewport of [{width:844,height:390},{width:956,height:440}]) {
  for (const interruption of ['lostpointercapture','blur'] as const) {
    test(`INPUT-06: joystick stops and restarts after ${interruption} @${viewport.width}x${viewport.height}`, async () => {
      test.setTimeout(150_000);
      const {browser,page,cdp} = await launch(viewport);
      try {
        await page.evaluate(() => {
          document.getElementById('tutSkip')?.click();
          const tf = (window as any).__tf;
          if (tf.state.quests?.scenes) tf.state.quests.scenes.length=0;
          if (tf.state.story) tf.state.story.card=null;
          tf.command({type:'openPanel',panel:null});
          const zone = document.getElementById('stickZone')!;
          zone.addEventListener('pointerdown', e => {
            zone.dataset.input06Pointer=String((e as PointerEvent).pointerId);
          });
        });
        const before=await pose(page);
        const pt=await startStick(page,cdp,17);
        await expect.poll(async()=>distance(before,await pose(page)),{timeout:12_000}).toBeGreaterThan(.5);

        if (interruption === 'lostpointercapture') {
          const released=await page.evaluate(() => {
            const z=document.getElementById('stickZone')!;
            const id=Number(z.dataset.input06Pointer);
            if (!z.hasPointerCapture(id)) return false;
            z.releasePointerCapture(id);
            return true;
          });
          expect(released,'active capture was actually released').toBe(true);
          // Browsers dispatch pending lostpointercapture on the next pointer event.
          await touch(cdp,'touchMove',[{x:pt.x,y:pt.y-46,id:17}]);
        } else {
          await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
        }
        await expect.soft(page.locator('#stick'),'old joystick must be hidden before touchEnd').toBeHidden();
        await page.waitForTimeout(1000);
        const stopped=await pose(page);
        await page.waitForTimeout(800);
        expect.soft(distance(stopped,await pose(page)),'no residual movement before physical finger release').toBeLessThan(.3);

        await touch(cdp,'touchEnd',[]);
        const again=await pose(page);
        await startStick(page,cdp,41);
        await expect.poll(async()=>distance(again,await pose(page)),{timeout:12_000}).toBeGreaterThan(.5);
        await touch(cdp,'touchEnd',[]);
        await expect(page.locator('#stick')).toBeHidden();
      } finally {
        await browser.close();
      }
    });
  }
}
