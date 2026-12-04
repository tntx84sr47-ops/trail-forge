import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * T-5 stage 1: G6 weather wired into the live game (client/src/wire.ts). 956x440, SwiftShader.
 * Proves browser correctness (overlay + state mapping + no errors), not GPU frame time.
 */
const VP = { width: 956, height: 440 };

type Wire = { errors: string[]; setWeather: (k: string | null, i?: number) => void };

async function prep(page: Page) {
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
  });
}

async function setSim(page: Page, weather: string, tod: number) {
  await page.evaluate(
    ([w, t]) => {
      const s = (window as unknown as { __tf: { state: { weather: string; timeOfDay: number } } }).__tf.state;
      s.weather = w as string;
      s.timeOfDay = t as number;
    },
    [weather, tod],
  );
}

/** Alpha of the weather overlay canvas (absent canvas = 0). */
async function overlayAlpha(page: Page): Promise<number> {
  return page.evaluate(() => {
    const cs = [...document.querySelectorAll('#app canvas')].filter((c) => c.id !== 'game-canvas') as HTMLCanvasElement[];
    const c = cs.find((x) => x.style.pointerEvents === 'none' && x.style.position === 'absolute');
    if (!c || c.width < 2) return 0;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let a = 0;
    for (let i = 3; i < d.length; i += 4) a += d[i]!;
    return a / (d.length / 4);
  });
}

test('T5-weather: day/night/rain/fog/storm change the live scene and fog draws the G6 mist overlay', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch(VP);
  await prep(page);
  const shot = async (n: string) => page.screenshot({ path: `docs/shots/t5-weather-${n}-956x440.png` });

  await setSim(page, 'clear', 0.45);
  await page.waitForTimeout(1500);
  expect(await overlayAlpha(page)).toBe(0);
  await shot('day-clear');

  await setSim(page, 'clear', 0.03);
  await page.waitForTimeout(1500);
  await shot('night-clear');

  await setSim(page, 'rain', 0.45);
  await page.waitForTimeout(1500);
  await shot('day-rain');

  await setSim(page, 'fog', 0.45);
  await expect.poll(() => overlayAlpha(page), { timeout: 30_000 }).toBeGreaterThan(1);
  await shot('day-fog');

  await setSim(page, 'storm', 0.45);
  await page.waitForTimeout(3000);
  await shot('day-storm');

  await setSim(page, 'clear', 0.45);
  await expect.poll(() => overlayAlpha(page), { timeout: 30_000 }).toBeLessThan(0.5);
  const errs = await page.evaluate(() => (window as unknown as { __tfWire: Wire }).__tfWire.errors);
  expect(errs).toEqual([]);
  await browser.close();
});

for (const kind of ['snow', 'autumn']) {
  test(`T5-weather-${kind}: ?wx=${kind} draws the G6 overlay / season cover without errors`, async () => {
    test.setTimeout(180_000);
    const { browser, page } = await launch(VP, `?wx=${kind}`);
    await prep(page);
    await setSim(page, 'clear', 0.45);
    if (kind === 'snow') await expect.poll(() => overlayAlpha(page), { timeout: 40_000 }).toBeGreaterThan(0.2);
    await page.waitForTimeout(5000);
    await page.screenshot({ path: `docs/shots/t5-weather-${kind}-956x440.png` });
    const errs = await page.evaluate(() => (window as unknown as { __tfWire: Wire }).__tfWire.errors);
    expect(errs).toEqual([]);
    await browser.close();
  });
}
