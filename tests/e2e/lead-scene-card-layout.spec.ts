/* LEAD (h3 audit): the Q1 scene card lives between the left Fire orb and the right button cluster; the horse bar lets a swipe through. */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

for (const size of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`scene card clears every HUD button @${size.width}x${size.height}`, async () => {
    test.setTimeout(180_000);
    const { browser, page } = await launch(size);
    await page.evaluate(() => {
      const st = (window as any).__tf.state;
      (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
      st.hotbar[0] = 'sling'; st.hotbarIndex = 0;
      st.quests.scenes.length = 0; st.quests.scenes.unshift('cast_sign_start');
    });
    await page.waitForFunction(() => !(document.getElementById('q1-scene') as HTMLElement).hidden, null, { timeout: 90_000 });
    await page.waitForTimeout(600);
    const hits = await page.evaluate(() => {
      const card = document.getElementById('q1-scene')!.getBoundingClientRect();
      const out: string[] = [];
      document.querySelectorAll('#hud button, #hud [data-btn]').forEach((e) => {
        const el = e as HTMLElement;
        if (el.closest('[hidden]') || el.closest('#q1-scene')) return;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || getComputedStyle(el).display === 'none') return;
        if (r.left < card.right && r.right > card.left && r.top < card.bottom && r.bottom > card.top) out.push(`${el.dataset.btn || el.id || el.className} ${Math.round(r.left)},${Math.round(r.top)}`);
      });
      return out;
    });
    expect(hits, 'HUD buttons under the scene card').toEqual([]);
    await page.screenshot({ path: `docs/shots/lead-scene-card-${size.width}x${size.height}.png` });
    await browser.close();
  });
}
