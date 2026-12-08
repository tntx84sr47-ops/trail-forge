import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * LIVEOPS S-fdae4b7 at 956x440 touch: a broken worn bag and a broken axe in hand carry a red frame and a red
 * «Сломано» / "Broken" tag on their slot (a word, not colour only); healthy slots carry none; the tag follows the
 * language switch, fits inside its slot and does not block the tap (tap = take off).
 * Shots: docs/shots/liveops-broken-worn-{ru,en}-956x440.png.
 */
async function openWorn(page: Page) {
  await page.evaluate(() => {
    const tf = (window as any).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.equipment = { ...st.equipment, chest: 'hide_vest', bag: 'ranger_bag' };
    st.equipQ = { ...(st.equipQ || {}), chest: { g: 4, dur: 80 }, bag: { g: 2, dur: 0 } };
    st.toolDurability = { ...(st.toolDurability || {}), axe: 0 }; // the starting axe in hand is broken
    for (const r of st.inventory) if (r.id === 'axe') r.dur = 0;
    tf.command({ type: 'openPanel', panel: null });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await page.locator('[data-inv-tab="gear"]').click();
}

function tagOf(page: Page, sel: string) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (!el) return null;
    const a = getComputedStyle(el, '::after');
    const r = el.getBoundingClientRect();
    return { content: a.content, bg: a.backgroundColor, border: getComputedStyle(el).borderTopColor, pe: a.pointerEvents,
      w: parseFloat(a.width), slotW: r.width, inScreen: r.right <= innerWidth && r.bottom <= innerHeight };
  }, sel);
}

test('S-fdae4b7: broken worn / in-hand pieces are marked in words', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => { localStorage.setItem('tf.locale', 'ru'); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 }); // the game has loaded its save
  await openWorn(page);
  await expect.poll(async () => (await tagOf(page, '.gear-slot[data-gear="bag"]'))?.content).toBe('"Сломано"');
  const bag = await tagOf(page, '.gear-slot[data-gear="bag"]');
  expect(bag?.content).toBe('"Сломано"');
  expect(bag?.bg).toBe('rgb(224, 69, 58)');
  expect(bag?.border).toBe('rgb(224, 69, 58)');
  expect(bag?.pe).toBe('none');
  expect(bag!.w).toBeLessThanOrEqual(bag!.slotW);
  expect(bag?.inScreen).toBe(true);
  const chest = await tagOf(page, '.gear-slot[data-gear="chest"]');
  expect(chest?.content).toBe('none'); // healthy worn piece: no tag
  // S-b4f15e6: the 32 px icon's red slash is really red on screen (items-art's grayscale filter used to grey it out)
  const ico = await page.evaluate(() => { const r = document.querySelector('.gear-slot[data-gear="bag"] .it-ico.broken')!.getBoundingClientRect(); return { x: r.left + 2, y: r.top + 8, width: r.width - 4, height: r.height - 10 }; });
  const png = (await page.screenshot({ clip: ico })).toString('base64');
  const red = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d')!;
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 170 && d[i + 1] < 110 && d[i + 2] < 100) n++;
    return n;
  }, png);
  expect(red).toBeGreaterThanOrEqual(60); // measured: 148 with the fix, 0 before it (the slash was grey, R−G ≤ 19); the clip starts below the «Сломано» tag
  const axe = await page.evaluate(() => {
    const c = [...document.querySelectorAll('.ld-cell')].find((e) => /Топор|Axe/.test((e as HTMLElement).innerText));
    c?.setAttribute('data-probe', 'axe');
    return !!c;
  });
  expect(axe).toBe(true);
  expect((await tagOf(page, '[data-probe="axe"]'))?.content).toBe('"Сломано"'); // broken axe in hand
  // the tag never hides the green «▲ better» badge (corner) of the same cell
  const clash = await page.evaluate(() => {
    const c = document.querySelector('[data-probe="axe"]') as HTMLElement;
    const up = c.querySelector('.ld-up') as HTMLElement | null;
    if (!up) return 'no-up';
    const r = c.getBoundingClientRect(); const u = up.getBoundingClientRect(); const w = parseFloat(getComputedStyle(c, '::after').width);
    const left = r.left + r.width / 2 - w / 2, right = r.left + r.width / 2 + w / 2;
    return right <= u.left || left >= u.right ? 'clear' : `overlap ${left}-${right} vs ${u.left}-${u.right}`;
  });
  expect(['clear', 'no-up']).toContain(clash);
  const hand2 = await tagOf(page, '.ld-cell:not([data-probe])'); // first other hand cell: healthy, no tag
  expect(hand2?.content).toBe('none');
  await page.screenshot({ path: 'docs/shots/liveops-broken-worn-ru-956x440.png' });
  await page.evaluate(() => { localStorage.setItem('tf.locale', 'en'); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 }); // the game has loaded its save
  await openWorn(page);
  await expect.poll(async () => (await tagOf(page, '.gear-slot[data-gear="bag"]'))?.content).toBe('"Broken"');
  await page.screenshot({ path: 'docs/shots/liveops-broken-worn-en-956x440.png' });
  // tap still takes the broken bag off (the tag does not steal the tap)
  await page.locator('.gear-slot[data-gear="bag"]').click();
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.equipment.bag ?? null)).toBeNull(); // eslint-disable-line @typescript-eslint/no-explicit-any
  await browser.close();
});
