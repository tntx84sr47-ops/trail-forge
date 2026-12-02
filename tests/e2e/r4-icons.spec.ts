import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const EMOJI = /\p{Extended_Pictographic}/u;

for (const loc of ['en', 'ru'] as const) {
  test(`R4 [${loc}]: action button, hold label, target line, toasts, bag and craft sheet use SVG icons`, async () => {
    test.setTimeout(180_000);
    const { page, browser } = await launch(undefined, '?gpu=1');
    await page.evaluate((l) => localStorage.setItem('tf.locale', l), loc);
    await page.reload();
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
    await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
    // stand next to a tree with the axe out
    await page.evaluate(() => {
      const t = (window as any).__tf;
      const g = t.game;
      const tree = g.state.resources.filter((r: any) => r.kind === 'tree').sort((a: any, b: any) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
      g.state.player.position.x = tree.x + 1;
      g.state.player.position.z = tree.z;
      t.command({ type: 'hotbar', slot: 0 });
      for (let i = 0; i < 10; i++) t.tick(0.1);
    });
    await page.waitForFunction(() => !document.getElementById('gatherBar')?.hidden || !!document.querySelector('.gather-card'), null, { timeout: 30_000 });

    const act = page.locator('[data-btn="action"] .orb-ico');
    await expect(act.locator('img.gi')).toHaveCount(1);
    expect(await act.innerText()).not.toMatch(EMOJI);
    expect(await act.locator('img.gi').getAttribute('data-gi')).toBe('axe');

    const card = page.locator('.gather-card b');
    await expect(card).toBeVisible();
    expect(await card.innerText()).not.toMatch(EMOJI);
    await expect(card.locator('img.gi')).toHaveCount(1);
    const line = await card.innerText();
    if (loc === 'ru') {
      expect(line).toContain('Действие');
      expect(line).not.toContain('Action');
    } else expect(line).toContain('Action');

    const wp = page.locator('#worldPrompt, .world-prompt').first();
    if (await wp.isVisible().catch(() => false)) {
      expect(await wp.innerText()).not.toMatch(EMOJI);
      await expect(wp.locator('img.gi').first()).toHaveCount(1);
    }

    // item toast: icon is an <img>, no emoji glyph in the toast text. Toasts live 3 s and software GL ticks are slow,
    // so an observer records them while the chopping loop runs instead of polling afterwards.
    await page.evaluate(() => {
      const seen: { text: string; imgs: number }[] = [];
      (window as any).__toasts = seen;
      const stack = document.getElementById('toastStack')!;
      new MutationObserver((muts) => {
        for (const m of muts) m.addedNodes.forEach((n) => {
          const el = n as HTMLElement;
          if (el.classList?.contains('toast-item')) seen.push({ text: el.innerText, imgs: el.querySelectorAll('img.gi').length });
        });
      }).observe(stack, { childList: true });
      const t = (window as any).__tf;
      for (let i = 0; i < 80; i++) {
        t.command({ type: 'action' });
        t.tick(0.05);
      }
      // gathering reports its "+N" toast when the hold ends (K3), so let go and let the work finish
      for (let i = 0; i < 40; i++) t.tick(0.05);
    });
    await page.waitForFunction(() => (window as any).__toasts.length > 0, null, { timeout: 30_000 });
    await page.waitForTimeout(500);
    const toasts: { text: string; imgs: number }[] = await page.evaluate(() => (window as any).__toasts);
    expect(toasts.length, 'at least one item toast appeared').toBeGreaterThan(0);
    for (const tt of toasts) expect(tt.text).not.toMatch(EMOJI);
    expect(toasts.some((tt) => tt.imgs > 0), 'an item toast carries an SVG/PNG icon').toBe(true);

    // hotbar, backpack, craft sheet
    expect(await page.locator('.hotbar').innerText()).not.toMatch(EMOJI);
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
    await page.waitForSelector('#panel .cell');
    await page.waitForTimeout(800);
    const cells = await page.locator('#panel .cell').evaluateAll((els) => els.map((e) => (e as HTMLElement).innerText));
    for (const c of cells) expect(c).not.toMatch(EMOJI);
    expect(await page.locator('#panel .cell img.gi').count()).toBeGreaterThan(2);
    if (loc === 'en') await page.screenshot({ path: 'docs/shots/R4-backpack-icons-land.png' });

    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    await page.waitForTimeout(800);
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'craft' }));
    await page.waitForSelector('.craft-sheet .cs-tile');
    await page.waitForTimeout(800);
    expect(await page.locator('.craft-sheet .cs-tile img.gi').count()).toBeGreaterThan(2);
    if (loc === 'en') await page.screenshot({ path: 'docs/shots/R4-craft-icons-land.png' });
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    await page.waitForTimeout(800);
    await page.screenshot({ path: `docs/shots/R4-action-${loc}-land.png` });
    await browser.close();
  });
}
