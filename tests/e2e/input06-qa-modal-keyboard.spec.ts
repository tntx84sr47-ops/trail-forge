import { test, expect, type Page } from '@playwright/test';
import { launch, tapExactly, settled } from './helpers/touch';

// P0 #167: the QA overlay is not a normal game.state.panel. Check actual game state
// after real browser keyboard events. No server uploads and no synthetic game commands
// to perform the tested actions. Test setup uses the existing __tf fixture only.
const read = (page: Page) => page.evaluate(() => {
  const s = (window as any).__tf.state;
  return {
    slot: s.hotbarIndex as number,
    panel: s.panel as string | null,
    camera: s.cameraMode as string,
    x: s.player.position.x as number,
    z: s.player.position.z as number,
    overlay: !document.getElementById('qaOverlay')!.hidden,
  };
});

for (const viewport of [{ width: 844, height: 390 }, { width: 956, height: 440 }]) {
  test(`INPUT-06: QA overlay blocks global gameplay shortcuts and restores them on close @${viewport.width}x${viewport.height}`, async () => {
    test.setTimeout(150_000);
    const { browser, page, cdp } = await launch(viewport);
    try {
      await page.evaluate(() => {
        document.getElementById('tutSkip')?.click();
        const tf = (window as any).__tf;
        if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
        if (tf.state.story) tf.state.story.card = null;
        tf.command({ type: 'openPanel', panel: null });
      });
      // Positive control before opening QA: ensure global keyboard routing really works.
      await page.keyboard.press('Digit1');
      await expect.poll(async () => (await read(page)).slot).toBe(0);
      await page.keyboard.press('Digit3');
      await expect.poll(async () => (await read(page)).slot).toBe(2);
      await settled(page, '#qaBtn');
      await tapExactly(page, cdp, '#qaBtn');
      await expect(page.locator('#qaOverlay')).toBeVisible();

      // Reproduce a keyboard event with focus outside the note field. Typing into
      // textarea alone would exercise the existing typing() guard and miss the bug.
      await page.evaluate(() => {
        (document.activeElement as HTMLElement | null)?.blur();
      });
      const before = await read(page);
      expect(before.overlay).toBe(true);
      await page.keyboard.press('Digit1');
      await page.waitForTimeout(250);
      expect.soft((await read(page)).slot, 'hotbar behind QA').toBe(before.slot);
      await page.keyboard.press('KeyV');
      await page.waitForTimeout(250);
      expect.soft((await read(page)).camera, 'camera behind QA').toBe(before.camera);

      await page.keyboard.down('KeyW');
      try {
        await page.waitForTimeout(1300);
      } finally {
        await page.keyboard.up('KeyW');
      }
      const walked = await read(page);
      expect.soft(Math.hypot(walked.x - before.x, walked.z - before.z), 'movement behind QA').toBeLessThan(.3);
      await page.keyboard.press('KeyI');
      await page.waitForTimeout(250);
      expect.soft((await read(page)).panel, 'inventory opened behind QA').toBe(before.panel);
      expect.soft((await read(page)).overlay, 'QA stays open').toBe(true);

      // Input remains usable inside the note without affecting game state.
      const note = page.locator('#qaNote');
      await note.fill('');
      const typingBefore = await read(page);
      await note.pressSequentially('wiv123');
      await expect(note).toHaveValue('wiv123');
      const typingAfter = await read(page);
      expect.soft(typingAfter.slot).toBe(typingBefore.slot);
      expect.soft(typingAfter.panel).toBe(typingBefore.panel);
      expect.soft(typingAfter.camera).toBe(typingBefore.camera);

      await page.locator('[data-qa="close"]').scrollIntoViewIfNeeded();
      await tapExactly(page, cdp, '[data-qa="close"]');
      await expect(page.locator('#qaOverlay')).toBeHidden();
      // Recover the fixture after recording any leak, not before the assertions.
      if ((await read(page)).panel) {
        await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
      }
      await page.keyboard.press('Digit2');
      await expect.poll(async () => (await read(page)).slot).toBe(1);
      await page.keyboard.press('KeyI');
      await expect.poll(async () => (await read(page)).panel).toBe('inventory');
    } finally {
      await browser.close();
    }
  });
}
