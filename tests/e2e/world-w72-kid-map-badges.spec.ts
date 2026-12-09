/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';
import { readFileSync } from 'node:fs';

/**
 * WORLD W72 (S-87475a2, S-a78f4e5, S-1ef1cc7) in the real client, world v2 kid maps:
 * 1) toddler: a region whose finds are all found shows «🎉 n / n» (the rest keep 🎁);
 * 2) toddler: a small 🔥 by the warm pool;
 * 3) kid map (EN): a village name that covers a region name / dungeon arch drops the word «village».
 * QA: ?kid=toddler under webdriver = the toddler profile. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-w72-kid-map-badges-956x440.png.
 */
async function openMap(q: string, prep: (keys: string[]) => void, keys: string[] = []) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  await page.evaluate(prep, keys);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(800);
  return { browser, page };
}

test('toddler map: 🎉 for a complete region, 🔥 by the warm pool', async () => {
  test.setTimeout(240_000);
  // every once-per-world find of the forest pack (region-packs.ts findKey = `find:<id>`)
  const pack = JSON.parse(readFileSync('data/regions/forest.json', 'utf8'));
  const region = pack.id;
  const keys: string[] = pack.discoveries.filter((d: any) => d.claimPolicy === 'once_per_world').map((d: any) => `find:${d.id}`);
  const { browser, page } = await openMap('?world=2&kid=toddler', (k) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
    (tf.state.discovered ??= ['camp']).push(...k);
  }, keys);
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { texts: c.dataset.findTexts ?? '', fire: c.dataset.poolFire, villages: c.dataset.villageShort };
  });
  console.log('W72 toddler', region, keys.length, JSON.stringify(d));
  const list = d.texts.split(';');
  const party = list.filter((t) => t.startsWith('🎉'));
  expect(party.length).toBe(1);
  expect(party[0]).toMatch(/^🎉 (\d+) \/ \1$/);
  expect(list.filter((t) => t.startsWith('🎁')).length).toBe(list.length - 1);
  expect(d.fire).toMatch(/^1:/);
  await page.screenshot({ path: 'docs/shots/world-w72-kid-map-badges-956x440.png' });
  await browser.close();
});

test('kid map: crowded village names drop «village»; grown-ups keep the full names', async () => {
  test.setTimeout(240_000);
  const prep = (k: string[]) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    if (k[0] === 'kid') tf.command({ type: 'setChildMode', on: true });
  };
  let { browser, page } = await openMap('?world=2', prep, ['kid']);
  const kid = await page.evaluate(() => ({ v: document.getElementById('mapV2Canvas')!.dataset.villageShort ?? '', fire: document.getElementById('mapV2Canvas')!.dataset.poolFire }));
  console.log('W72 kid', JSON.stringify(kid));
  expect(kid.v.length).toBeGreaterThan(0);
  expect(kid.fire).toBe(''); // the 🔥 is the toddler's; a reader sees «Warm swimming hole»
  await browser.close();
  ({ browser, page } = await openMap('?world=2', prep, []));
  const adult = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.villageShort ?? '');
  expect(adult).toBe('');
  await browser.close();
});
