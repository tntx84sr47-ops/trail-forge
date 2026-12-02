import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

test('K6: after a long absence a summary window opens; real tap closes it', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(undefined, '?gpu=1');
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  const code = await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'exportSave' });
    const bin = atob(tf.game.state.saveCode);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const blob = JSON.parse(new TextDecoder().decode(bytes));
    blob.state.labor.lastWallMs = Date.now() - 5 * 3600 * 1000;
    blob.state.labor.points = 20;
    blob.state.farms = [
      { id: 'f0', x: 3, z: 3, growT: 60, ready: false },
      { id: 'f1', x: 6, z: 3, growT: 90, ready: false },
      { id: 'f2', x: 9, z: 3, growT: 9000, ready: false },
    ];
    const out = new TextEncoder().encode(JSON.stringify(blob));
    let s = '';
    out.forEach((b) => (s += String.fromCharCode(b)));
    return btoa(s);
  });
  await page.evaluate((c) => (window as any).__tf.command({ type: 'importSave', code: c }), code);
  await page.waitForFunction(() => (window as any).__tf.game.state.panel === 'away', null, { timeout: 20_000 });
  const text = await page.evaluate(() => document.getElementById('panel')!.innerText);
  expect(text).toMatch(/2 (of|из) 3/);
  expect(text).toMatch(/5 (h|ч)/);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/K6-away-land.png' });

  await tap(cdp, await centerOf(page, '#panel [data-x]'), 90);
  await page.waitForFunction(() => (window as any).__tf.game.state.panel === null, null, { timeout: 15_000 });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as any).__tf.game.state.panel)).toBeNull();
  await browser.close();
});
