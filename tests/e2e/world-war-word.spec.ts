import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * Owner decision (Viktor, 2026-12-05): the relation "war" reads «война» in Russian, never «вражда».
 * A real village is put at war, the dialog with one of its adults opens in RU: the stance line says «война».
 * 956x440, emulated touch (not an iPhone).
 */
test('RU dialog: a village at war shows «война», not «вражда» or "war"', async () => {
  test.setTimeout(180_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => localStorage.setItem('tf.locale', 'ru'));
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  const r = await page.evaluate(async () => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    const n = tf.state.npcs.find((x: any) => x.villageId && x.role !== 'child' && x.profession !== 'child' && !x.hostile);
    if (!n) return { err: 'no npc' };
    const v = tf.state.villages.find((x: any) => x.id === n.villageId);
    if (!v) return { err: 'no village' };
    v.atWar = true;
    tf.state.player.position.x = n.x;
    tf.state.player.position.z = n.z + 1.5;
    tf.command({ type: 'openPanel', panel: null });
    tf.command({ type: 'dialogOpen', npcId: n.id });
    await new Promise((res) => setTimeout(res, 1200));
    return { panel: tf.state.panel, txt: (document.getElementById('panel') as HTMLElement).innerText };
  });
  expect(r.err).toBeUndefined();
  expect(r.panel).toBe('dialog');
  expect(r.txt).toContain('война');
  expect(r.txt).not.toMatch(/вражд[аеуыо]|\bwar\b/i);
  await page.screenshot({ path: 'docs/shots/world-war-word-ru-956x440.png' });
  await browser.close();
});
