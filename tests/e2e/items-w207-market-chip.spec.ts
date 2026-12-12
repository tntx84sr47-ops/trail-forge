import { test, expect, type Page } from '@playwright/test';
import { launch, tapExactly, settled } from './helpers/touch';

/**
 * ITEMS W2-07 stage 7 (first hour on the integrated build) at 956x440 touch. The live run found a dead end: in a village
 * the market opened only from ☰ Menu → Trade → Market, and the one hint (a 4.5 s toast, once per session) said «Menu →
 * Market». Now the village near-action column shows «🪙 Market»: walk in → the hint names it → a real tap opens the
 * market → sell wood coin for coin from the treasury → close → the button is back → walk out → it is gone.
 * Family (EN, default world) and Classic (RU, ?world=2). Shots: docs/shots/items-w207-market-chip-{en,ru}-956x440.png.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
const CHIP = '#tf-market-chip';

const step = (page: Page, vid: string, toward: boolean, m: number) =>
  page.evaluate(
    ([id, tw, d]) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      const p = tf.state.player.position;
      const v = tf.state.villages.find((x: { id: string }) => x.id === id);
      const dx = v.center.x - p.x, dz = v.center.z - p.z, len = Math.hypot(dx, dz) || 1;
      const k = tw ? Math.min(d as number, len - 3) : -(d as number);
      p.x += (dx / len) * k;
      p.z += (dz / len) * k;
      p.y = tf.game.heightAt(p.x, p.z) + 1;
      return Math.round(Math.hypot(v.center.x - p.x, v.center.z - p.z));
    },
    [vid, toward, m] as const,
  );
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await settled(page, sel);
  await tapExactly(page, cdp as never, sel, 70);
  await page.waitForTimeout(300);
}
const read = (page: Page, vid: string) =>
  page.evaluate((id) => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    const v = s.villages.find((x: { id: string }) => x.id === id);
    return { coins: s.coins, treasury: Math.floor(v.stock.coins), wood: s.inventory.filter((r: { id: string }) => r.id === 'wood').reduce((a: number, r: { qty: number }) => a + r.qty, 0), panel: s.panel };
  }, vid);

for (const run of [
  { name: 'Family, EN, default world', family: true, ru: false, query: '' },
  { name: 'Classic, RU, Moontrail', family: false, ru: true, query: '?world=2' },
])
  test(`W2-07 s7: «🪙 Market» in the village column (${run.name})`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch(VP, run.query);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const vid = await page.evaluate(
      ([family, ru]) => {
        document.getElementById('tutSkip')?.click();
        setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
        const tf = (window as unknown as { __tf: TF }).__tf;
        const s = tf.state;
        s.familyMode = family;
        if (s.story) s.story.card = null;
        if (ru) [...document.querySelectorAll<HTMLButtonElement>('[data-act="lang"]')].find((x) => x.offsetParent !== null)?.click();
        const p = s.player.position;
        const v = [...s.villages].sort((a: any, b: any) => Math.hypot(a.center.x - p.x, a.center.z - p.z) - Math.hypot(b.center.x - p.x, b.center.z - p.z))[0]; // eslint-disable-line @typescript-eslint/no-explicit-any
        // start 70 m out on the line from the camp, with the starting bag's wood; the village as a new world has it
        const d = Math.hypot(v.center.x - p.x, v.center.z - p.z) || 1;
        p.x = v.center.x + ((p.x - v.center.x) / d) * 70;
        p.z = v.center.z + ((p.z - v.center.z) / d) * 70;
        p.y = tf.game.heightAt(p.x, p.z) + 1;
        for (const h of s.horses ?? []) if (Math.hypot(h.x - v.center.x, h.z - v.center.z) < 40) h.x += 80;
        s.inventory = s.inventory.filter((r: { id: string }) => r.id !== 'wood');
        s.inventory.push({ id: 'wood', qty: 24 });
        v.stock.wood = 4;
        v.stock.coins = 80;
        return v.id as string;
      },
      [run.family, run.ru] as const,
    );
    await page.waitForTimeout(600);
    await expect(page.locator(CHIP)).toBeHidden(); // out of the village: no button
    // walk in (2 m steps): the hint now names the button, and the button appears in the near-action column
    const toasts: string[] = [];
    for (let i = 0; i < 40; i++) {
      await step(page, vid, true, 2);
      await page.waitForTimeout(120);
      for (const t of await page.locator('#toastStack > *').allInnerTexts()) if (!toasts.includes(t)) toasts.push(t);
      if (await page.locator(CHIP).isVisible()) break;
    }
    await expect(page.locator(CHIP)).toBeVisible();
    await expect(page.locator(CHIP)).toHaveText(run.ru ? '🪙 Рынок' : '🪙 Market');
    await expect(page.locator(`#tf-near-dock > ${CHIP}`)).toHaveCount(1);
    await expect.poll(async () => (await page.locator('#toastStack > *').allInnerTexts()).concat(toasts).join(' | '), { timeout: 5000 }).toContain(run.ru ? 'нажми 🪙 Рынок' : 'tap 🪙 Market');
    await settled(page, CHIP);
    await page.screenshot({ path: `docs/shots/items-w207-market-chip-${run.ru ? 'ru' : 'en'}-956x440.png` });
    // a real tap on the button opens the village market (nothing covers it)
    await tapExactly(page, cdp as never, CHIP, 70);
    await expect.poll(async () => (await read(page, vid)).panel).toBe('market');
    await expect(page.locator(CHIP)).toBeHidden();
    const row = page.locator('[data-k="wood"]').first();
    await expect(row).toBeVisible({ timeout: 15_000 });
    const a = await read(page, vid);
    // the window may redraw once right after it opens; a real player taps ×5 again if it did not take
    for (let i = 0; i < 4 && !(await page.locator('[data-mq="5"].on').count()); i++) {
      await tapSel(page, cdp, '[data-mq="5"]');
      await page.waitForTimeout(300);
    }
    await expect(page.locator('[data-k="wood"] [data-ms="wood"]').first()).toHaveAttribute('data-n', '5');
    await tapSel(page, cdp, '[data-k="wood"] [data-ms="wood"]');
    await expect.poll(async () => (await read(page, vid)).wood).toBe(a.wood - 5);
    const b = await read(page, vid);
    expect(b.coins - a.coins).toBeGreaterThan(0);
    expect(b.coins - a.coins).toBe(a.treasury - b.treasury); // the village paid it, coin for coin
    await tapSel(page, cdp, '#panel [data-x="1"]'); // the market's own Close
    await expect.poll(async () => (await read(page, vid)).panel).toBe(null);
    await expect(page.locator(CHIP)).toBeVisible();
    // walk out: the button goes
    for (let i = 0; i < 30 && (await page.locator(CHIP).isVisible()); i++) {
      await step(page, vid, false, 3);
      await page.waitForTimeout(120);
    }
    await expect(page.locator(CHIP)).toBeHidden();
    expect(errs).toEqual([]);
    await browser.close();
  });
