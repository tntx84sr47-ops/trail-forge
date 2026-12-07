/**
 * LEAD (owner P0, iPhone 17 Pro Max landscape): the action chips (Post / Board / Sawmill / Trade, Haul) were 48 px tall
 * and covered the vitals, coins strip, minimap tag and each other. At a short landscape viewport they are now one
 * compact column that overlaps none of the stat blocks. The chips are forced visible (the game shows them only near a
 * parcel, board, sawmill, exchange).
 */
import { expect, test } from '@playwright/test';
import { launch } from './helpers/touch';

const CHIPS = ['tf-parcel-chip', 'tf-board-chip', 'tf-sawmill-chip', 'tf-exch-chip', 'tf-pack-chip'];

for (const vp of [{ width: 956, height: 440 }, { width: 874, height: 402 }]) {
  test(`HUD chips are compact and overlap nothing at ${vp.width}x${vp.height}`, async () => {
    const { browser, page } = await launch(vp);
    await page.waitForTimeout(2000);
    await page.evaluate((ids) => {
      const show = () => {
        for (const i of ids) {
          const c = document.getElementById(i);
          if (c) {
            c.hidden = false;
            c.style.setProperty('display', 'inline-flex', 'important');
          }
        }
      };
      show();
      setInterval(show, 50);
    }, CHIPS);
    // the near dock adopts the chips on a game tick: wait for it (a loaded machine needs more than a fixed pause)
    await page.waitForFunction(() => document.getElementById('tf-parcel-chip')?.parentElement?.id === 'tf-near-dock', null, { timeout: 30_000 });
    await page.waitForTimeout(800);
    const res = await page.evaluate((ids) => {
      const box = (el: Element) => {
        const r = el.getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
      };
      const chips = ids
        .map((i) => document.getElementById(i))
        .filter((e): e is HTMLElement => !!e && e.offsetWidth > 0)
        .map((e) => ({ id: e.id, ...box(e), font: parseFloat(getComputedStyle(e).fontSize) }));
      // #tf-chat-dock is not a blocker here: the chat peek steps aside while the dock shows real chips (panels.css; h3-overlap 'talk near villager' covers it with a real village). This spec forces chips with inline styles, which fights the game's own hidden flag.
      const blockers = ['#vitals, .vitals', '.tf-coins', '.minimap-wrap', '#gatherBar', '.tf-woodcutter, #tf-skill-chip']
        .map((s) => ({ s, el: document.querySelector(s) }))
        .filter((x) => x.el && (x.el as HTMLElement).offsetWidth > 0)
        .map((x) => ({ s: x.s, ...box(x.el!) }));
      return { chips, blockers };
    }, CHIPS);
    expect(res.chips.length).toBeGreaterThanOrEqual(4);
    for (const c of res.chips) {
      expect(c.h, c.id + ' height').toBeLessThanOrEqual(34);
      expect(c.font, c.id + ' font').toBeLessThanOrEqual(13);
    }
    const hit = (a: { l: number; t: number; r: number; b: number }, b: { l: number; t: number; r: number; b: number }) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    for (const c of res.chips) {
      for (const b of res.blockers) expect(hit(c, b), `${c.id} overlaps ${b.s}`).toBe(false);
      for (const o of res.chips) if (o.id !== c.id) expect(hit(c, o), `${c.id} overlaps ${o.id}`).toBe(false);
    }
    if (vp.width === 956) await page.screenshot({ path: 'docs/shots/lead-hud-chips-after-956x440.png' });
    await browser.close();
  });
}

test('two stacked toasts sit above the quest bar and never overlap each other', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.waitForFunction(() => Array.from(document.querySelectorAll('body *')).some((e) => /Prologue|Пролог/i.test(e.textContent ?? '') && (e as HTMLElement).offsetWidth > 100 && e.getBoundingClientRect().top > 250), null, { timeout: 30_000 });
  const res = await page.evaluate(() => {
    const stack = document.getElementById('toastStack')!;
    for (const txt of ['Лесная достроила: склад', 'Лесная стала: хутор']) {
      const d = document.createElement('div');
      d.className = 'toast-item';
      d.textContent = txt;
      stack.appendChild(d);
    }
    const items = Array.from(stack.querySelectorAll('.toast-item')).map((e) => e.getBoundingClientRect());
    // the quest bar: the smallest visible element near the bottom centre that mentions the prologue / chapter
    const leaf = Array.from(document.querySelectorAll('body *'))
      .filter((e) => /Prologue|Пролог/i.test(e.textContent ?? '') && (e as HTMLElement).offsetWidth > 0 && e.getBoundingClientRect().top > 250)
      .sort((x, y) => x.getBoundingClientRect().width * x.getBoundingClientRect().height - y.getBoundingClientRect().width * y.getBoundingClientRect().height)[0];
    let q: Element | undefined = leaf;
    while (q && q.parentElement && q.parentElement.getBoundingClientRect().height < 60 && q.parentElement.getBoundingClientRect().width < 520) q = q.parentElement;
    return { items: items.map((r) => ({ t: r.top, b: r.bottom, l: r.left, r: r.right })), quest: q ? (() => { const r = q.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right }; })() : null };
  });
  expect(res.items).toHaveLength(2);
  expect(res.items[0]!.b).toBeLessThanOrEqual(res.items[1]!.t + 0.5);
  expect(res.quest, 'quest bar found').not.toBeNull();
  for (const it of res.items) expect(it.b, 'toast above quest bar').toBeLessThanOrEqual(res.quest!.t);
  await page.screenshot({ path: 'docs/shots/lead-toasts-after-956x440.png' });
  await browser.close();
});
