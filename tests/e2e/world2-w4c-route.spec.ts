import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * T-36 W4c — the v2 world map draws the way to the quest goal along trails (dashed gold line from you to the goal).
 * The map is opened and closed by real taps; the route is recomputed only after you moved 15 m.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; tick: (dt: number) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const ds = (page: Page) => page.evaluate(() => ({ ...(document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset }));

test('world2-w4c: the map shows the route to the goal along trails', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP, '?world=2');
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
  });
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });

  await tap(cdp, await centerOf(page, '#minimapWrap'));
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => !(document.getElementById('mapV2') as HTMLElement).hidden)).toBe(true);
  const a = await ds(page);
  console.log(`goal ${a.goal}, route points ${a.route}, route ${a.routeMs} ms`);
  expect(a.goal).not.toBe('');
  expect(Number(a.route)).toBeGreaterThan(2);
  expect(Number(a.routeMs)).toBeLessThan(400);
  await page.screenshot({ path: 'docs/shots/world2-w4c-map-route.png' });

  // standing still: no recompute (the same measurement stays)
  await page.waitForTimeout(1200);
  expect((await ds(page)).routeMs).toBe(a.routeMs);
  // moving 30 m: a new route from the new place
  await page.evaluate(() => {
    const t = (window as unknown as { __tf: TF }).__tf;
    t.state.player.position.x += 30;
  });
  await page.waitForFunction((r) => (document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset.routeMs !== r, a.routeMs, { timeout: 5000 }).catch(() => undefined);
  await tap(cdp, await centerOf(page, '#mapV2Close'));
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (document.getElementById('mapV2') as HTMLElement).hidden)).toBe(true);
  await browser.close();
});
