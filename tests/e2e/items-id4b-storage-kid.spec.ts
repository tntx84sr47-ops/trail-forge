import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-D4b at 956x440 (SwiftShader: layout only, no phone claim): the horse stands next to me with planks in the
 * saddlebag → «My storage» shows the 🐴 Saddlebag row with «Take all»; a real tap moves the planks into the bag. Kid mode:
 * big icon tiles and one big «Take all» per village, no prices / sources / freight. EN shot (adult) + RU shot (kid).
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
const planks = async (page: Page) => (await st(page)).inventory.filter((x: { id: string }) => x.id === 'plank').reduce((a: number, x: { qty: number }) => a + x.qty, 0);

test('I-D4b: saddlebag container + kid-mode list in My storage (956x440, EN + RU kid)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    const here = s.villages[0];
    s.player.position.x = here.center.x;
    s.player.position.z = here.center.z;
    s.player.position.y = tf.game.heightAt(here.center.x, here.center.z) + 1;
    const p = s.player.position;
    let h = s.horses.find((x: { tamed: boolean }) => x.tamed);
    if (!h) {
      h = { id: 'e2e_h', x: 0, y: 0, z: 0, yaw: 0, mounted: false, tamed: true, summoned: true, follow: 'stay' };
      s.horses.push(h);
    }
    h.x = p.x + 3;
    h.z = p.z;
    h.y = p.y;
    h.follow = 'stay';
    h.bag = [{ id: 'plank', qty: 12 }];
    const other = s.villages.find((x: { id: string }) => x.id !== here.id);
    tf.command({ type: 'orderClaim', villageId: other.id, txId: 'warm' });
    const book = (s.market.book ??= { box: {} });
    ((book.box ??= {})[s.activeId] ??= {})[other.id] = { wood: 9, stone: 4 };
    ((book.box[s.activeId] ??= {})[here.id] = { fiber: 5 });
  });
  await openStorage(page);
  await expect(page.locator('#tf-storage [data-st-v="horse"]')).toContainText('Saddlebag');
  await expect(page.locator('#tf-storage [data-st-v="horse"] [data-st="horse"]')).toBeVisible();
  await page.screenshot({ path: 'docs/shots/items-id4b-saddlebag-en-956x440.png' });
  const p0 = await planks(page);
  await tapSel(page, cdp, '#tf-storage [data-st="horse"]');
  await expect.poll(() => planks(page)).toBe(p0 + 12);
  await expect(page.locator('#tf-storage [data-st-v="horse"]')).toHaveCount(0);
  await tapSel(page, cdp, '#tf-storage [data-st="x"]');

  // kid mode, RU: tiles + one big Take all here; the far village has tiles and a walking distance, no Take, no freight
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    s.childMode = true;
    s.horses.find((x: { tamed: boolean }) => x.tamed).bag = [{ id: 'rope', qty: 3 }];
  });
  await openStorage(page);
  await expect(page.locator('#tf-storage.kid')).toBeVisible();
  await expect(page.locator('#tf-storage .st-v.near:not(.horse) [data-st="take"]')).toContainText('Забрать всё');
  expect(await page.locator('#tf-storage [data-st-kid] span').count()).toBeGreaterThanOrEqual(4);
  await expect(page.locator('#tf-storage [data-st-send], #tf-storage [data-st-sendrow], #tf-storage [data-st-fr], #tf-storage [data-st-src]')).toHaveCount(0);
  const box = await page.locator('#tf-storage .st-v.near:not(.horse) [data-st="take"]').boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(60);
  await page.screenshot({ path: 'docs/shots/items-id4b-kid-ru-956x440.png' });
  await tapSel(page, cdp, '#tf-storage .st-v.near:not(.horse) [data-st="take"]');
  await expect.poll(async () => (await st(page)).inventory.filter((x: { id: string }) => x.id === 'fiber').reduce((a: number, x: { qty: number }) => a + x.qty, 0)).toBeGreaterThanOrEqual(5);
  expect(errs).toEqual([]);
  await browser.close();
});
