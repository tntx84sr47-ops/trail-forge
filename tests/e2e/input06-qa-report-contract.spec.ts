import { test, expect } from '@playwright/test';
import { launch, tapExactly, settled } from './helpers/touch';

// P0 #167: existing L11 checks opening the live QA panel but only logs the copied text.
// CDP touch emulation; clipboard write intercepted locally, no real OS clipboard or studio upload.
type Report = {
  v: number; sha: string; ver: string; q: string; scr: string; note: string;
  state: { mapId?: string; quality: string; player: { x: number; z: number } };
};
type Capture = { text: string; sha: string; quality: string; mapId?: string; x: number; z: number; screen: string };
declare global {
  interface Window {
    __input06Capture?: Capture;
  }
}

for (const viewport of [{ width: 844, height: 390 }, { width: 874, height: 402 }, { width: 956, height: 440 }]) {
  test(`INPUT-06: copied QA report has current build/scene and panel can reopen @${viewport.width}x${viewport.height}`, async () => {
    test.setTimeout(180_000);
    const { browser, page, cdp } = await launch(viewport);
    try {
      // Fixture setup only: existing tutorial and panels must not intercept the QA button.
      await page.evaluate(() => {
        document.getElementById('tutSkip')?.click();
        const tf = (window as any).__tf;
        if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
        if (tf.state.story) tf.state.story.card = null;
        tf.command({ type: 'openPanel', panel: null });
        Object.defineProperty(navigator.clipboard, 'writeText', {
          configurable: true,
          value: async (text: string) => {
            const s = tf.state;
            window.__input06Capture = {
              text, sha: tf.buildSha(), quality: s.quality, mapId: s.mapId,
              x: Math.round(s.player.position.x * 10) / 10,
              z: Math.round(s.player.position.z * 10) / 10,
              screen: `${innerWidth}x${innerHeight}@${devicePixelRatio || 1}`,
            };
          },
        });
      });
      await settled(page, '#qaBtn');
      await tapExactly(page, cdp, '#qaBtn');
      await expect(page.locator('#qaOverlay')).toBeVisible();
      await tapExactly(page, cdp, '[data-qc="ctrl"]');
      const note = 'INPUT-06: проверка касания';
      // Text entry is simulated; opening, category selection, copy and close are CDP touches.
      await page.locator('#qaNote').fill(note);
      const copy = page.locator('[data-qa="copy"]');
      await copy.scrollIntoViewIfNeeded();
      await settled(page, '[data-qa="copy"]');
      await tapExactly(page, cdp, '[data-qa="copy"]');
      await expect.poll(() => page.evaluate(() => !!window.__input06Capture)).toBe(true);
      const capture = (await page.evaluate(() => window.__input06Capture))!;
      expect(capture.text).toContain('TF QA REPORT ');
      expect(capture.text).toContain(`build ${capture.sha} v`);
      expect(capture.text).toContain('categories: Controls / buttons');
      expect(capture.text).toContain(`note: ${note}`);
      const encoded = capture.text.match(/^TFREPORT TFREPORT1\.([A-Za-z0-9+/=]+)$/m)?.[1];
      expect(encoded, 'exactly formatted embedded TFREPORT1').toBeTruthy();
      const report = JSON.parse(Buffer.from(encoded!, 'base64').toString('utf8')) as Report;
      expect(report.v).toBe(1);
      expect(report.sha).toBe(capture.sha.slice(0, 12));
      expect(report.ver).not.toBe('');
      expect(report.q).toBe(capture.quality);
      expect(report.scr).toBe(capture.screen);
      expect(report.note).toBe(note);
      expect(report.state.mapId).toBe(capture.mapId);
      expect(report.state.quality).toBe(capture.quality);
      expect(report.state.player.x).toBe(capture.x);
      expect(report.state.player.z).toBe(capture.z);
      const close = page.locator('[data-qa="close"]');
      await close.scrollIntoViewIfNeeded();
      await tapExactly(page, cdp, '[data-qa="close"]');
      await expect(page.locator('#qaOverlay')).toBeHidden();
      await tapExactly(page, cdp, '#qaBtn');
      await expect(page.locator('#qaOverlay')).toBeVisible();
      // Current live reporter starts a fresh report; stale notes/categories must not leak.
      await expect(page.locator('#qaNote')).toHaveValue('');
      await page.evaluate(() => { delete window.__input06Capture; });
      await page.locator('[data-qa="copy"]').scrollIntoViewIfNeeded();
      await tapExactly(page, cdp, '[data-qa="copy"]');
      await expect.poll(() => page.evaluate(() => !!window.__input06Capture)).toBe(true);
      const fresh = await page.evaluate(() => window.__input06Capture!.text);
      expect(fresh).toContain('categories: -');
      expect(fresh).toContain('note: -');
      await page.locator('[data-qa="close"]').scrollIntoViewIfNeeded();
      await tapExactly(page, cdp, '[data-qa="close"]');
      await expect(page.locator('#qaOverlay')).toBeHidden();
    } finally {
      await browser.close();
    }
  });
}
