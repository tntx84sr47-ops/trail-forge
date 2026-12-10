import { expect, test, type Page } from '@playwright/test';
import { launch, tapExactly, settled } from './helpers/touch';

// Existing G43 covers ordinary HUD/portrait; this checks the independent QA reporter.
// Headless env(safe-area-inset-*) can be zero. We record actual reported insets,
// never claim physical notch coverage or override app CSS to manufacture a pass.
async function geometry(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) throw new Error('Missing ' + sel);
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.append(probe);
    const cs = getComputedStyle(probe);
    const [t,r,b,l] = [cs.paddingTop,cs.paddingRight,cs.paddingBottom,cs.paddingLeft].map(v => parseFloat(v) || 0);
    probe.remove();
    const rect = el.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return {
      selector: sel, width: rect.width, height: rect.height, insets: { t,r,b,l },
      inside: rect.left >= l - 1 && rect.right <= innerWidth - r + 1 &&
              rect.top >= t - 1 && rect.bottom <= innerHeight - b + 1,
      hit: !!hit && (hit === el || el.contains(hit)),
      hitElement: hit ? hit.id || hit.tagName : 'none',
    };
  }, selector);
}

for (const viewport of [{ width: 844, height: 390 }, { width: 874, height: 402 }, { width: 956, height: 440 }]) {
  test(`INPUT-06: QA controls reachable before and after rotation @${viewport.width}x${viewport.height}`, async () => {
    test.setTimeout(150_000);
    const { browser, page, cdp } = await launch(viewport);
    const observations: Awaited<ReturnType<typeof geometry>>[] = [];
    try {
      await page.evaluate(() => {
        document.getElementById('tutSkip')?.click();
        const tf = (window as any).__tf;
        if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
        if (tf.state.story) tf.state.story.card = null;
        tf.command({ type: 'openPanel', panel: null });
      });
      const check = async (selector: string) => {
        await page.locator(selector).scrollIntoViewIfNeeded();
        await settled(page, selector);
        const g = await geometry(page, selector);
        observations.push(g);
        expect.soft(g.inside, selector + ' within reported safe area').toBe(true);
        expect.soft(g.hit, selector + ' topmost at center: ' + g.hitElement).toBe(true);
        // Proposed QA extension of LEAD's 44 CSS-px main-window target.
        expect.soft(Math.min(g.width, g.height), selector + ' 44 CSS-px target').toBeGreaterThanOrEqual(43.5);
      };
      await check('#qaBtn');
      await tapExactly(page, cdp, '#qaBtn');
      await expect(page.locator('#qaOverlay')).toBeVisible();
      for (const selector of ['[data-qc="ctrl"]', '[data-qa="copy"]', '[data-qa="shot"]', '[data-qa="close"]']) {
        await check(selector);
      }
      // No forced gate visibility: actual resize handler must restore landscape.
      await page.setViewportSize({ width: viewport.height, height: viewport.width });
      await expect(page.locator('#rotateGate')).toBeVisible();
      await page.setViewportSize(viewport);
      await expect(page.locator('#rotateGate')).toBeHidden();
      if (await page.locator('#qaOverlay').isVisible()) {
        await check('[data-qa="close"]');
        await tapExactly(page, cdp, '[data-qa="close"]');
      }
      await expect(page.locator('#qaOverlay')).toBeHidden();
      await check('#qaBtn');
      await tapExactly(page, cdp, '#qaBtn');
      await expect(page.locator('#qaOverlay')).toBeVisible();
      await check('[data-qa="close"]');
      await tapExactly(page, cdp, '[data-qa="close"]');
      await expect(page.locator('#qaOverlay')).toBeHidden();
    } finally {
      await test.info().attach('qa-geometry.json', { body: JSON.stringify({ physicalDevice: false, viewport, observations }, null, 2), contentType: 'application/json' });
      await browser.close();
    }
  });
}
