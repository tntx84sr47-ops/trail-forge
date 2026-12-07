import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-D6 — phone polish pass #2 at 956x440 (SwiftShader: browser layout + hit tests, no phone claim). Every ITEMS sheet
 * added in queue C and its siblings: My storage (list, Family tab, kid list), Workshops, Exchange book. For each: the sheet is
 * inside the viewport, every visible button is the topmost element at its centre (nothing on top of it) and ≥ 40 px tall,
 * nothing scrolls sideways (except the Exchange goods swipe strip, by design). EN + RU.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(350);
}
const openStorage = (page: Page) =>
  page.evaluate(() => {
    const b = document.createElement('button');
    b.dataset.itemsStorage = '1';
    document.body.appendChild(b);
    b.click();
    b.remove();
  });

/** Problems of one open sheet: outside the viewport, covered / small buttons, sideways scroll. */
const audit = (page: Page, sel: string) =>
  page.evaluate(([q, w, h]) => {
    const out: string[] = [];
    const sh = document.querySelector(q as string) as HTMLElement | null;
    if (!sh || sh.hidden) return [`${q} not open`];
    const r = sh.getBoundingClientRect();
    if (r.x < -0.5 || r.y < -0.5 || r.right > (w as number) + 0.5 || r.bottom > (h as number) + 0.5) out.push(`${q} outside viewport ${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.right)},${Math.round(r.bottom)}`);
    for (const b of sh.querySelectorAll('button')) {
      const e = b as HTMLElement;
      const br = e.getBoundingClientRect();
      if (!br.width || !br.height || getComputedStyle(e).visibility === 'hidden') continue;
      // only what the sheet shows without scrolling (a scrolled-away row is not a defect)
      const sc = e.closest('.tf-site-scroll, .tf-book-scroll, [data-st-fam]') as HTMLElement | null;
      if (sc) {
        const cr = sc.getBoundingClientRect();
        if (br.bottom > cr.bottom || br.top < cr.top) continue;
      }
      // a chip in a sideways swipe strip (the Exchange goods row, Cursor's design) may sit outside the strip: reachable by swipe
      const strip = e.closest('.tf-book-goods') as HTMLElement | null;
      if (strip) {
        const cr = strip.getBoundingClientRect();
        if (br.right > cr.right + 0.5 || br.left < cr.left - 0.5) continue;
      }
      const name = `${q} button "${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)}"`;
      if (br.height < 39.5) out.push(`${name} ${Math.round(br.height)} px tall`);
      const at = document.elementFromPoint(br.x + br.width / 2, br.y + br.height / 2);
      if (!at || !(at === e || e.contains(at))) out.push(`${name} covered by ${at ? `${at.tagName}#${at.id}.${String(at.className).slice(0, 30)}` : 'nothing'}`);
    }
    for (const s of sh.querySelectorAll('*')) {
      const e = s as HTMLElement;
      const cs = getComputedStyle(e);
      if (e.classList.contains('tf-book-goods')) continue; // intentional swipe strip
      if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 1) out.push(`${q} ${e.className} scrolls sideways ${e.scrollWidth}>${e.clientWidth}`);
    }
    return out;
  }, [sel, VP.width, VP.height]);

test('I-D6: ITEMS sheets at 956x440 — inside, topmost, ≥ 40 px, no sideways scroll (EN + RU)', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    const v = s.villages.find((x: { id: string }) => x.id === 'forest') ?? s.villages[0];
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    s.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    s.coins = 300;
    s.inventory.push({ id: 'hide', qty: 12 }, { id: 'wood', qty: 40 });
    tf.command({ type: 'jobStart', site: `tannery:${v.id}`, units: 2, txId: 'id6a' });
    const other = s.villages.find((x: { id: string }) => x.id !== v.id);
    tf.command({ type: 'orderClaim', villageId: other.id, txId: 'warm' });
    const book = (s.market.book ??= { box: {} });
    ((book.box ??= {})[s.activeId] ??= {})[other.id] = { plank: 24, stone: 5 };
  });
  const found: string[] = [];
  for (const lang of ['en', 'ru']) {
    if (lang === 'ru') {
      await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
      await page.waitForTimeout(400);
    }
    await openStorage(page);
    found.push(...(await audit(page, '#tf-storage')).map((x) => `${lang} storage: ${x}`));
    await tapSel(page, cdp, '#tf-storage [data-st="fam"]');
    found.push(...(await audit(page, '#tf-storage')).map((x) => `${lang} family: ${x}`));
    await tapSel(page, cdp, '#tf-storage [data-st="fam"]');
    await tapSel(page, cdp, '#tf-storage [data-st="x"]');
    await tapSel(page, cdp, '#tf-shop-chip');
    found.push(...(await audit(page, '#tf-workshop')).map((x) => `${lang} workshop: ${x}`));
    if (lang === 'en') await page.screenshot({ path: 'docs/shots/items-id6-workshop-en-956x440.png' });
    await page.evaluate(() => (document.querySelector('#tf-workshop [data-ws="x"], #tf-workshop .tf-site-x:not([data-items-storage])') as HTMLElement | null)?.click());
    await page.waitForTimeout(300);
    // the Exchange book opens at a hub: walk to the first hub village, then back
    const home = await page.evaluate(() => {
      const p = (window as unknown as { __tf: TF }).__tf.state.player.position;
      return { x: p.x as number, z: p.z as number };
    });
    for (const v of await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.villages.map((x: { id: string }) => x.id) as string[])) {
      if (await page.locator('#tf-book-chip').isVisible()) break;
      await page.evaluate((id) => {
        const tf = (window as unknown as { __tf: TF }).__tf;
        const c = tf.state.villages.find((x: { id: string }) => x.id === id).center;
        tf.state.player.position.x = c.x;
        tf.state.player.position.z = c.z;
        tf.state.player.position.y = tf.game.heightAt(c.x, c.z) + 1;
      }, v);
      await page.waitForTimeout(900);
    }
    if (await page.locator('#tf-book-chip').isVisible()) {
      await tapSel(page, cdp, '#tf-book-chip');
      found.push(...(await audit(page, '#tf-book')).map((x) => `${lang} book: ${x}`));
      if (lang === 'en') await page.screenshot({ path: 'docs/shots/items-id6-book-en-956x440.png' });
      await page.evaluate(() => (document.querySelector('#tf-book [data-bk="x"], #tf-book .tf-book-x:not([data-items-storage])') as HTMLElement | null)?.click());
      await page.waitForTimeout(300);
    } else found.push(`${lang}: book chip not shown in any village`);
    await page.evaluate((h) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      tf.state.player.position.x = h.x;
      tf.state.player.position.z = h.z;
      tf.state.player.position.y = tf.game.heightAt(h.x, h.z) + 1;
    }, home);
    await page.waitForTimeout(600);
  }
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.childMode = true; });
  await openStorage(page);
  found.push(...(await audit(page, '#tf-storage')).map((x) => `kid storage: ${x}`));
  console.log('I-D6 audit:\n' + found.join('\n'));
  expect(found).toEqual([]);
  expect(errs).toEqual([]);
  await browser.close();
});
