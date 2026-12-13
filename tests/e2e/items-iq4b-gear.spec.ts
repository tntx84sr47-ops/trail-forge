import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS IQ4b at 956x440 (SwiftShader: layout only, no phone claim): the exchange's "⚔ Gear" tab. With real CDP taps:
 * list a unique axe from the bag (it leaves the bag and shows as my lot), buy another member's Legendary pickaxe (coins
 * go down, it waits in my gear box at the hub), take it to the bag (same uid, grade and condition). EN + RU shots.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
const st = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state);

async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center', inline: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}

test('IQ4b: Gear tab — list, buy from another member, take to bag (956x440, EN + RU)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => localStorage.setItem('tf.uiTier', 'full'));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    for (let i = 0; i < 70; i++) tf.game.tick(1);
    const hubId: string = Object.keys(s.market?.book?.car ?? {})[0] ?? s.villages[0].id;
    const v = s.villages.find((x: { id: string }) => x.id === hubId);
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    s.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    s.coins = 400;
    s.inventory.push({ id: 'axe', qty: 1, g: 2, dur: 40, uid: 'U-e2e-axe' });
    // another family member (offline) already listed a Legendary pickaxe here
    s.slices.kid = { ...(s.slices.kid ?? {}), coins: 0, inventory: [] };
    const b = s.market.book;
    b.lots = [{ id: 'L9001', pid: 'kid', v: hubId, row: { id: 'pick', qty: 1, g: 4, dur: 55, uid: 'U-e2e-pick', by: 'kid' }, price: 90, t: s.simTime, exp: s.simTime + 7200 }];
    // I-H15: a hammer the kid bought at this hub's market, listed again — the lot says where it was bought
    b.lots.push({ id: 'L9002', pid: 'kid', v: hubId, row: { id: 'hammer', qty: 1, g: 0, dur: 100, uid: 'U-e2e-ham', by: 'v:' + hubId }, price: 20, t: s.simTime, exp: s.simTime + 7200 });
    (window as unknown as { __hub: string }).__hub = hubId;
  });
  await page.waitForSelector('#tf-book-chip', { state: 'visible', timeout: 30_000 });
  await tapSel(page, cdp, '#tf-book-chip');
  await tapSel(page, cdp, '[data-bk="item"][data-id="gear"]');
  await expect(page.locator('[data-gear="lots"] [data-lot="L9001"]')).toBeVisible();
  await expect(page.locator('[data-gear="lots"] [data-lot="L9001"]')).toContainText('Legendary');
  // I-H15: maker / bought-in line on the lots
  await expect(page.locator('[data-lot="L9001"] [data-maker="kid"]')).toContainText('Made by');
  await expect(page.locator('[data-lot="L9002"] [data-bought]')).toContainText('Bought in');
  await page.evaluate(() => (document.querySelector('[data-gear="lots"]') as HTMLElement).scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/items-h15-lot-maker-en-956x440.png' });
  // I-H15: the horse button (#tf-mount) never covers the exchange sheet's Buy buttons
  await expect(page.locator('#tf-mount')).toBeHidden();

  // list the axe at 60
  await page.fill('input[data-gear-price="U-e2e-axe"]', '60');
  await tapSel(page, cdp, '[data-bk="gearlist"][data-uid="U-e2e-axe"]');
  await expect.poll(async () => (await st(page)).market.book.lots.some((l: { row: { uid: string }; price: number }) => l.row.uid === 'U-e2e-axe' && l.price === 60)).toBe(true);
  expect((await st(page)).inventory.some((r: { uid?: string }) => r.uid === 'U-e2e-axe')).toBe(false);
  await expect(page.locator('[data-bk="gearcancel"]')).toHaveCount(1);

  // buy the pickaxe: 90 + 1 fee
  await tapSel(page, cdp, '[data-bk="gearbuy"][data-id="L9001"]');
  await expect.poll(async () => (await st(page)).coins).toBe(400 - 91);
  await expect(page.locator('[data-gear="box"]')).toContainText('Legendary');
  await page.evaluate(() => (document.querySelector('[data-gear="box"]') as HTMLElement).scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/items-iq4b-gear-en-956x440.png' });
  await tapSel(page, cdp, '[data-bk="gearclaim"]');
  await expect
    .poll(async () => (await st(page)).inventory.find((r: { uid?: string }) => r.uid === 'U-e2e-pick') ?? null)
    .toMatchObject({ id: 'pick', g: 4, dur: 55 });

  // RU
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await tapSel(page, cdp, '#tf-book-chip').catch(() => undefined);
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await page.waitForTimeout(400);
  await tapSel(page, cdp, '[data-bk="item"][data-id="gear"]');
  await expect(page.locator('#tf-book')).toContainText('Снаряжение');
  await page.screenshot({ path: 'docs/shots/items-iq4b-gear-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});

test('IQ4c: Want to buy — a request fills from a matching lot, a resting one cancels with a refund, ★ watch (956x440)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => localStorage.setItem('tf.uiTier', 'full'));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    for (let i = 0; i < 70; i++) tf.game.tick(1);
    const hubId: string = Object.keys(s.market?.book?.car ?? {})[0] ?? s.villages[0].id;
    const v = s.villages.find((x: { id: string }) => x.id === hubId);
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    s.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    s.coins = 400;
    s.slices.kid = { ...(s.slices.kid ?? {}), coins: 0, inventory: [] };
    s.market.book.lots = [{ id: 'L9101', pid: 'kid', v: hubId, row: { id: 'pick', qty: 1, g: 3, dur: 60, uid: 'U-e2e-p3', by: 'kid' }, price: 80, t: s.simTime, exp: s.simTime + 7200 }];
  });
  await page.waitForSelector('#tf-book-chip', { state: 'visible', timeout: 30_000 });
  await tapSel(page, cdp, '#tf-book-chip');
  await tapSel(page, cdp, '[data-bk="item"][data-id="gear"]');
  // any Superior+ pickaxe up to 120 → fills from the 80 lot at once (80 + 1 fee)
  await page.selectOption('select[data-gear-want="item"]', 'pick');
  await page.selectOption('select[data-gear-want="g"]', '2');
  await page.fill('input[data-gear-want="price"]', '120');
  await tapSel(page, cdp, '[data-bk="gearreq"]');
  await expect.poll(async () => (await st(page)).coins).toBe(400 - 81);
  await expect(page.locator('[data-gear="box"]')).toContainText('Pickaxe');
  // a Legendary axe up to 50: nobody sells one → the request rests (50 + 1 held), Cancel gives it back
  await page.selectOption('select[data-gear-want="item"]', 'axe');
  await page.selectOption('select[data-gear-want="g"]', '4');
  await page.fill('input[data-gear-want="price"]', '50');
  await tapSel(page, cdp, '[data-bk="gearreq"]');
  await expect.poll(async () => (await st(page)).coins).toBe(400 - 81 - 51);
  await expect(page.locator('[data-gear="reqs"] [data-bk="gearreqcancel"]')).toHaveCount(1);
  // ★ the axe
  await tapSel(page, cdp, '[data-bk="gearwatch"]');
  await expect.poll(async () => (await st(page)).market.book.watch?.[(await st(page)).activeId] ?? []).toEqual(['axe']);
  await expect(page.locator('[data-bk="gearwatch"]')).toHaveText('★');
  await page.evaluate(() => (document.querySelector('[data-gear="reqs"]') as HTMLElement).scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/items-iq4c-want-956x440.png' });
  await tapSel(page, cdp, '[data-gear="reqs"] [data-bk="gearreqcancel"]');
  await expect.poll(async () => (await st(page)).coins).toBe(400 - 81);
  expect(errs).toEqual([]);
  await browser.close();
});
