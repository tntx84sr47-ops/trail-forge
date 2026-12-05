import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS audit B: profile the open-bag frame at 956x440 — a 40-row bag, the bag panel open, 4 s of frames. Reports script time
 * per frame and JS heap growth (CDP Performance metrics). Chromium/SwiftShader numbers: relative, not a phone measurement.
 */
test('Audit B: open-bag frame profile', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    for (let i = 0; i < 30; i++) st.inventory.push({ id: 'axe', qty: 1, g: i % 5, dur: 40 + i, uid: `pf${i}` });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await page.waitForTimeout(1500);
  const c = cdp as { send: (m: string, p?: unknown) => Promise<any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
  await c.send('Performance.enable');
  const metric = async () => {
    const m = (await c.send('Performance.getMetrics')).metrics as { name: string; value: number }[];
    const v = (n: string) => m.find((x) => x.name === n)!.value;
    return { script: v('ScriptDuration'), heap: v('JSHeapUsedSize') };
  };
  const a = await metric();
  const frames = await page.evaluate(
    () => new Promise<number>((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 4000) requestAnimationFrame(f); else res(n); }; requestAnimationFrame(f); }),
  );
  const b = await metric();
  const perFrame = ((b.script - a.script) * 1000) / frames;
  console.log(`[audit B] open bag: ${frames} frames in 4 s, script ${perFrame.toFixed(2)} ms/frame, heap ${((b.heap - a.heap) / 1024).toFixed(0)} KB`);
  expect(frames).toBeGreaterThan(5);
  expect((await page.evaluate(() => (window as any).__tf.state.panel))).toBe('inventory'); // eslint-disable-line @typescript-eslint/no-explicit-any
  await browser.close();
});
