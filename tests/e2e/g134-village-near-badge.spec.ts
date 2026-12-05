import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G134: when within 40 m of a village, show a chip under the minimap (WORLD ask).
 * Emulation 956x440 RU — browser evidence, not a physical phone.
 */
test('G134: village-near badge under minimap within 40 m', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g134', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tf.locale', 'ru');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1000);

  const near = await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const v = st.villages[0];
    if (!v) return { ok: false };
    st.player.position.x = v.center.x + 5;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.selectedVillageId = v.id;
    return { ok: true, id: v.id, name: v.name.ru };
  });
  rec('stood near village', !!near.ok, JSON.stringify(near));
  await page.waitForTimeout(900);

  const badge = await page
    .waitForFunction(
      () => {
        const el = document.getElementById('tf-village-near');
        if (!el || el.hidden) return null;
        return { text: el.textContent ?? '', id: el.dataset.village };
      },
      null,
      { timeout: 20_000 },
    )
    .then((h) => h.jsonValue())
    .catch(() => null);

  rec('badge visible', !!badge, JSON.stringify(badge));
  rec('village id', badge?.id === near.id, JSON.stringify({ badge, near }));
  rec('RU hint', /нажми карту/i.test(badge?.text ?? ''), badge?.text);
  await page.screenshot({ path: 'docs/shots/g134/956x440-ru-village-near.png' });

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.state.player.position.x = 0;
    tf.state.player.position.z = 0;
    tf.goCamp();
  });
  await page.waitForTimeout(900);
  const hidden = await page.evaluate(() => {
    const el = document.getElementById('tf-village-near');
    return !el || el.hidden;
  });
  rec('hidden away from village', hidden);

  writeFileSync('docs/qa/g134-village-near-badge.json', JSON.stringify({ rows, badge, near }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
