/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W68 (S-c05744c) in the real client, world v2: the quest «Goal» label and the «Show on the map» pin label do
 * not cover a village / camp / pool / finds name (they join the W34 label boxes; doors, ferry and «You» keep off them).
 * 956x440 emulated touch (not an iPhone). Shots: docs/shots/world-w68-goal-pin-956x440.png, world-w68-pin-956x440.png.
 */
const over = (a: number[], b: number[]) => a[0]! < b[2]! && a[2]! > b[0]! && a[1]! < b[3]! && a[3]! > b[1]!;

test('goal and pin labels keep clear of the names', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
  });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(800);
  const g = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { goal: c.dataset.goal, goalBox: JSON.parse(c.dataset.goalBox || 'null'), labels: JSON.parse(c.dataset.labelBoxes || '[]') as number[][] };
  });
  console.log('W68 goal', g.goal, JSON.stringify(g.goalBox));
  expect(g.goalBox).not.toBeNull();
  for (const l of g.labels) expect(over(g.goalBox, l), `goal ${g.goalBox} vs ${l}`).toBe(false);
  await page.screenshot({ path: 'docs/shots/world-w68-goal-pin-956x440.png' });
  // a pin right on a village (the market's «Show on the map»): its label keeps off that village's name
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const v = tf.state.villages.find((q: any) => q.id === 'coast') ?? tf.state.villages[0];
    const at = { x: v.center.x, z: v.center.z };
    window.dispatchEvent(new CustomEvent('tf:map-show', { detail: { x: at.x, z: at.z, label: 'Market', icon: '🛒' } }));
  });
  await page.waitForTimeout(800);
  const p = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { pin: c.dataset.pin, label: c.dataset.pinLabel, labels: JSON.parse(c.dataset.labelBoxes || '[]') as number[][] };
  });
  console.log('W68 pin', JSON.stringify(p.pin), p.label);
  await page.screenshot({ path: 'docs/shots/world-w68-pin-956x440.png' });
  expect(p.pin).not.toBe('');
  const [lx, ly] = p.label!.split(',').map(Number);
  // the label centre is not inside any static name box
  for (const l of p.labels) expect(lx! > l[0]! && lx! < l[2]! && ly! > l[1]! && ly! < l[3]!, `pin label ${p.label} in ${l}`).toBe(false);
  await browser.close();
});
