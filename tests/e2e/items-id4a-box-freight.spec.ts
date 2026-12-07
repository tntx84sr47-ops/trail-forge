import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-D4a at 956x440 (SwiftShader: layout only, no phone claim): planks wait in my exchange box in a far village while
 * I stand in another village → «My storage» shows «Send here by freight» on the far row; a real tap posts the courier offer
 * (pay escrowed, goods leave the box and wait in the offer at the far village). RU shot too.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
const st = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state);
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}
const openStorage = (page: Page) =>
  page.evaluate(() => {
    const b = document.createElement('button');
    b.dataset.itemsStorage = '1';
    document.body.appendChild(b);
    b.click();
    b.remove();
  });

test('I-D4a: send by freight from a far box (956x440, EN + RU)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const far = await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    const here = s.villages[0];
    const other = s.villages.find((x: { id: string }) => x.id !== here.id);
    s.player.position.x = here.center.x;
    s.player.position.z = here.center.z;
    s.player.position.y = tf.game.heightAt(here.center.x, here.center.z) + 1;
    s.coins = 300;
    tf.command({ type: 'orderClaim', villageId: other.id, txId: 'warm' }); // makes sure the book exists
    const book = (s.market.book ??= { box: {} });
    ((book.box ??= {})[s.activeId] ??= {})[other.id] = { plank: 24 };
    return other.id as string;
  });
  await openStorage(page);
  await expect(page.locator('#tf-storage')).toBeVisible();
  const btn = `#tf-storage [data-st-v="${far}"] [data-st="send"]`;
  await expect(page.locator(btn)).toContainText('×24');
  await expect(page.locator(`#tf-storage [data-st-v="${far}"] [data-st-sendrow]`)).toContainText('Send here by freight');
  await page.screenshot({ path: 'docs/shots/items-id4a-send-en-956x440.png' });
  const c0 = (await st(page)).coins;
  await tapSel(page, cdp, btn);
  await expect.poll(async () => (await st(page)).market?.fr?.jobs?.length ?? 0).toBe(1);
  const s = await st(page);
  const j = s.market.fr.jobs[0];
  expect(j).toMatchObject({ from: far, item: 'plank', qty: 24, goods: 24 });
  expect(s.coins).toBe(c0 - j.pay);
  expect(s.market.book.box[s.activeId][far].plank ?? 0).toBe(0);
  await expect(page.locator(btn)).toHaveCount(0);
  await expect(page.locator('#tf-storage [data-st-fr]')).toHaveCount(1);
  await tapSel(page, cdp, '#tf-storage [data-st="x"]');
  // RU: a second box, the row in Russian
  await page.evaluate((v) => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    s.market.book.box[s.activeId][v] = { plank: 6 };
  }, far);
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await page.waitForTimeout(300);
  await openStorage(page);
  await expect(page.locator(`#tf-storage [data-st-v="${far}"] [data-st-sendrow]`)).toContainText('Привезти обозом сюда');
  await page.screenshot({ path: 'docs/shots/items-id4a-send-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
