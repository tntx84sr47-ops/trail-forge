import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * T-36 W3 — the v2 world map in RU and EN (real taps on the minimap), the map frame stays cheap (static layer cached:
 * median `dataset.ms` of 30 frames < 3 ms — W13, SwiftShader noise made the old "< 1 ms" of 9 frames flaky), and walking up to a place reveals it on the map (fog of war: found places only).
 * The two-device version (a partner's dot in green/grey) is BLOCKED until online v2 rooms exist (see HANDOFF).
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; tick: (dt: number) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const MAP = JSON.parse(readFileSync('data/world-map.json', 'utf8')) as { poi: { id: string; x: number; z: number; signal?: string }[] };
const RUINS = MAP.poi.find((p) => p.id === 'breakwood_ruins')!;

async function ready(page: Page) {
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
  });
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
}
const ds = (page: Page) => page.evaluate(() => ({ ...(document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset }));
const isOpen = (page: Page) => page.evaluate(() => !(document.getElementById('mapV2') as HTMLElement).hidden);

async function openMap(page: Page, cdp: Parameters<typeof tap>[0]) {
  await tap(cdp, await centerOf(page, '#minimapWrap'));
  await page.waitForTimeout(1500); // several frames: the static layer is drawn once, then only blitted
  expect(await isOpen(page)).toBe(true);
}
async function closeMap(page: Page, cdp: Parameters<typeof tap>[0]) {
  await tap(cdp, await centerOf(page, '#mapV2Close'));
  await page.waitForTimeout(400);
  expect(await isOpen(page)).toBe(false);
}

test('world2-w3: map RU/EN by real taps, cheap frames, walking reveals a place', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch(VP, '?world=2');
  await page.evaluate(() => localStorage.setItem('tf.locale', 'ru'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready(page);

  // RU map; frame cost
  await openMap(page, cdp);
  const ru = await ds(page);
  expect(ru.lang).toBe('ru');
  await page.screenshot({ path: 'docs/shots/world2-w3-map-ru.png' });
  // QUEUE-WORLD-4 W13: median of 30 frames, 3 ms cap (one frame's dataset.ms on SwiftShader swings 0.9–2.1 ms)
  const samples: number[] = [];
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(100);
    samples.push(Number((await ds(page)).ms));
  }
  samples.sort((a, b) => a - b);
  const median = (samples[14]! + samples[15]!) / 2;
  const foundBefore = Number(ru.found);
  console.log(`map frame median ${median} ms of ${samples.length} (max ${samples[samples.length - 1]}, static layer ${ru.staticMs} ms), found places ${foundBefore}`);
  expect(median).toBeLessThan(3);
  await closeMap(page, cdp);

  // walk up to the Breakwood ruins: the place becomes found, the map shows one more place
  await page.evaluate(
    ([x, z]) => {
      const t = (window as unknown as { __tf: TF }).__tf;
      t.state.player.position.x = x + 20;
      t.state.player.position.z = z;
      for (let i = 0; i < 12; i++) t.tick(0.1);
    },
    [RUINS.x, RUINS.z] as const,
  );
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.discovered as string[])).toContain('poi:breakwood_ruins');
  await openMap(page, cdp);
  expect(Number((await ds(page)).found)).toBe(foundBefore + 1);
  await closeMap(page, cdp);

  // EN map: names follow the language
  await page.evaluate(() => localStorage.setItem('tf.locale', 'en'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready(page);
  await openMap(page, cdp);
  await page.screenshot({ path: 'docs/shots/world2-w3-map-en.png' });
  expect((await ds(page)).lang).toBe('en');
  await browser.close();
});
