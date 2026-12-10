/* ==== LIVEOPS ==== S-920c501 at 956x440, REAL touch: a child's phone gets «Папа просит: Дерево» (the hub's ask_bring
   notice, fed into the client's receive path as the room server sends it) while a crate 20 m away holds wood →
   «🧭 Где это? · 20 м» under the toast; a finger tap walks the child to the crate (walkTo, stops 1.5 m short).
   A grown-up gets the plain line only; no crate with it → no chip. Shots: docs/shots/liveops-ask-where-{ru,en}-956x440.png */
import { test, expect, type Page } from '@playwright/test';
import { launch, tapExactly } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function setup(page: Page, lang: 'ru' | 'en', child: boolean, withCrate: boolean) {
  await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.net, null, { timeout: 90_000 });
  await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(({ child, withCrate }) => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.story) st.story.card = null;
    tf.command({ type: 'setChildMode', on: child });
    tf.command({ type: 'openPanel', panel: null });
  }, { child, withCrate });
  crate = withCrate;
}
let crate = true;
const ask = async (page: Page, child = true) => {
  await expect.poll(() => page.evaluate(() => !!(window as any).__tf.state.childMode)).toBe(child);
  await page.evaluate((withCrate) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const i = tf.state.builds.findIndex((b: any) => b.uid === 'e2e-crate');
    if (i >= 0) tf.state.builds.splice(i, 1);
    if (withCrate) tf.state.builds.push({ uid: 'e2e-crate', id: 'crate', mat: 'wood', x: p.x + 20, y: p.y, z: p.z, rot: 0, store: { slots: [{ id: 'wood', qty: 7 }] } });
  }, crate);
  await page.evaluate(() => (window as any).__tf.net.onMessage(JSON.stringify({ t: 'notice', k: 'ask_bring', name: 'Папа', item: 'wood' })));
};

for (const lang of ['ru', 'en'] as const) {
  test(`S-920c501: a child asked for wood gets «🧭 Где это?» and walks to the crate (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 });
    try {
      await setup(page, lang, true, true);
      const start = await page.evaluate(() => ({ ...(window as any).__tf.state.player.position }));
      await ask(page);
      const chip = page.locator('#tfAskWhere');
      await expect(chip).toBeVisible({ timeout: 5_000 });
      expect(await chip.textContent()).toBe(lang === 'ru' ? '🧭 Где это? · 20 м' : '🧭 Where is it? · 20 m');
      expect(await page.textContent('#pn-toast')).toContain(lang === 'ru' ? 'Папа просит: ' : 'Папа asks: ');
      const box = (await chip.boundingBox())!;
      expect(box.y >= 0 && box.y + box.height <= 440 && box.height >= 44).toBe(true);
      await Promise.all([page.screenshot({ path: `docs/shots/liveops-ask-where-${lang}-956x440.png` }), tapExactly(page, cdp, '#tfAskWhere')]);
      await expect(chip).toHaveCount(0);
      const wt = await page.evaluate(() => (window as any).__tf.state.walkTarget);
      expect(wt).toBeTruthy();
      expect(Math.hypot(wt.x - (start.x + 18.5), wt.z - start.z)).toBeLessThan(0.6); // 1.5 m short of the crate
      // the child really walks towards it
      await expect.poll(() => page.evaluate((s) => { const p = (window as any).__tf.state.player.position; return Math.hypot(p.x - s.x, p.z - s.z); }, start), { timeout: 20_000 }).toBeGreaterThan(3);
    } finally {
      await browser.close();
    }
  });
}

test('S-920c501: a grown-up gets the plain line; no crate with it → no chip @956x440', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  try {
    await setup(page, 'ru', false, true);
    await ask(page, false);
    await expect(page.locator('#pn-toast')).toContainText('Папа просит');
    await page.waitForTimeout(500);
    expect(await page.locator('#tfAskWhere').count()).toBe(0);
    await setup(page, 'ru', true, false);
    await ask(page);
    await expect(page.locator('#pn-toast')).toContainText('Папа просит');
    await page.waitForTimeout(500);
    expect(await page.locator('#tfAskWhere').count()).toBe(0);
  } finally {
    await browser.close();
  }
});
