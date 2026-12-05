import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * G133: world map marks the 8 COMBAT dungeon doors (W8 positions).
 * Emulation 956x440 RU — browser evidence, not a physical phone.
 */
test('G133: map-v2 shows 8 dungeon door markers', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g133', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&gpu=1');
  await page.evaluate(() => localStorage.setItem('tf.locale', 'ru'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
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
  });
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
  await page.waitForTimeout(800);

  await tap(cdp, await centerOf(page, '#minimapWrap'));
  await page.waitForTimeout(1500);

  const info = await page
    .waitForFunction(
      () => {
        const layer = document.getElementById('mapV2');
        const canvas = document.getElementById('mapV2Canvas') as HTMLCanvasElement | null;
        if (!layer || layer.hidden || !canvas || canvas.style.display === 'none') return null;
        return {
          doors: canvas.dataset.doors ?? '',
          ids: canvas.dataset.doorIds ?? '',
          worldV: (window as any).__tf?.state?.worldV,
        };
      },
      null,
      { timeout: 30_000 },
    )
    .then((h) => h.jsonValue())
    .catch(() => null);

  rec('map open', !!info, JSON.stringify(info));
  rec('world v2', info?.worldV === 2, String(info?.worldV));
  rec('8 doors', info?.doors === '8', info?.doors);
  const need = ['flooded_shrine', 'root_caves', 'old_mines', 'mangrove_maze', 'sunken_galleon', 'soot_fort', 'the_sink', 'moon_glade'];
  const ids = (info?.ids ?? '').split(',').filter(Boolean);
  rec('all dungeon ids', need.every((id) => ids.includes(id)), info?.ids);

  await page.screenshot({ path: 'docs/shots/g133/956x440-ru-map-doors.png' });
  writeFileSync('docs/qa/g133-map-dungeon-doors.json', JSON.stringify({ rows, info }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
