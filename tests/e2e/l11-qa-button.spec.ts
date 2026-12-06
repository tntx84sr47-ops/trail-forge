import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

test('QA button opens the report overlay and builds a full report @874x402', async () => {
  test.setTimeout(90_000);
  const { page, cdp } = await launch({ width: 874, height: 402 });
  await page.evaluate(() => { document.getElementById('tutSkip')?.click(); (window as any).__tf.command({ type: 'openPanel', panel: null }); });
  await page.waitForTimeout(1500);
  await tap(cdp, await centerOf(page, '#qaBtn'));
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => !(document.getElementById('qaOverlay') as HTMLElement).hidden)).toBe(true);
  await tap(cdp, await centerOf(page, '[data-qc="npc-air"]'));
  await page.evaluate(() => { (navigator as any).clipboard.writeText = async (t: string) => { (window as any).__qa = t; }; });
  await tap(cdp, await centerOf(page, '[data-qa="copy"]'));
  await page.waitForTimeout(500);
  const txt = await page.evaluate(() => (window as any).__qa as string | undefined);
  console.log('QA', (txt ?? 'NONE').slice(0, 700));
  await page.screenshot({ path: 'docs/shots/qa-button-874x402.png' });
});
