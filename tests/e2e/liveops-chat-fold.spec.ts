/* ==== LIVEOPS ==== S-31860ac: the chat panel (social shell) at 956x440 — the phrase row used to sit at the fold (a real
   tap hit the panel) and the emoji row was cut off. Now both are one sideways row above the log, a real finger tap on a
   phrase sends it, and the log still has room. RU + EN. Shots: docs/shots/liveops-chat-fold-{ru,en}-956x440.png. */
import { test, expect } from '@playwright/test';
import { launch, tap, hitCheck } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
for (const lang of ['ru', 'en'] as const) {
  test(`S-31860ac: chat phrases and emoji above the log, tappable (${lang}) @956x440`, async () => {
    test.setTimeout(150_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?gpu=1');
    await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
    await page.reload();
    await page.waitForFunction(() => !!(window as any).__tf?.state, null, { timeout: 60_000 });
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'chat' }));
    await page.waitForSelector('#panel .phrases button', { timeout: 20_000 });
    await page.waitForTimeout(400);
    const lay = await page.evaluate(() => {
      const p = document.getElementById('panel')!;
      const pr = p.getBoundingClientRect();
      const box = (s: string) => { const r = p.querySelector(s)!.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height }; };
      return { shell: p.dataset.shell, panelBottom: pr.bottom, ph: box('.phrases'), em: box('.emoji'), log: box('.chat-log'), phRows: new Set([...p.querySelectorAll('.phrases button')].map((b) => Math.round(b.getBoundingClientRect().top))).size };
    });
    expect(lay.shell).toBe('social');
    expect(lay.ph.bottom).toBeLessThanOrEqual(lay.log.top + 1); // phrases above the log
    expect(lay.em.bottom).toBeLessThanOrEqual(lay.log.top + 1); // emoji too, fully inside the panel
    expect(lay.em.bottom).toBeLessThanOrEqual(lay.panelBottom);
    expect(lay.phRows).toBe(1); // one sideways row
    expect(lay.log.h).toBeGreaterThanOrEqual(48);
    expect(lay.log.bottom).toBeLessThanOrEqual(lay.panelBottom + 1);
    for (const sel of ['#panel .phrases button', '#panel .emoji button']) expect((await hitCheck(page, sel)).ok, sel).toBe(true);

    // a real finger tap on the first phrase sends it into the log
    const before = (await page.evaluate(() => (window as any).__tf.state.chatLog.length)) as number;
    const ph = await page.evaluate(() => (document.querySelector('#panel .phrases button') as HTMLElement).dataset.ph);
    const c = await page.evaluate(() => { const r = document.querySelector('#panel .phrases button')!.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await tap(cdp, c);
    await page.waitForFunction((n) => (window as any).__tf.state.chatLog.length > n, before, { timeout: 10_000 });
    expect(await page.evaluate(() => { const l = (window as any).__tf.state.chatLog; return l[l.length - 1].text; })).toBe(ph);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `docs/shots/liveops-chat-fold-${lang}-956x440.png` });
    await browser.close();
  });
}

// S-6526541: the phrase row fades on the right while there is more; scrolled to the end the fade is gone.
test('S-6526541: the phrase row shows a fade while it scrolls on @956x440', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1');
  await page.waitForFunction(() => !!(window as any).__tf?.state, null, { timeout: 60_000 });
  await page.evaluate(() => { document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'chat' }));
  await page.waitForSelector('#panel .phrases button', { timeout: 20_000 });
  const row = page.locator('#panel .phrases');
  const longer = await row.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  expect(longer).toBe(true); // at 956x440 the phrases do not fit: the row scrolls
  await expect.poll(() => row.evaluate((el) => el.hasAttribute('data-more'))).toBe(true);
  expect(await row.evaluate((el) => getComputedStyle(el).maskImage || (getComputedStyle(el) as any).webkitMaskImage)).toContain('linear-gradient');
  await page.screenshot({ path: 'docs/shots/liveops-chat-fold-more-956x440.png' });
  await row.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
  await expect.poll(() => row.evaluate((el) => el.hasAttribute('data-more'))).toBe(false);
  expect(await row.evaluate((el) => getComputedStyle(el).maskImage)).toBe('none');
  await browser.close();
});
