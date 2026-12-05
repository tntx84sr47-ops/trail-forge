import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G132: Florida season chip under the minimap (ITEMS I9 ask).
 * Wet = good harvest; dry = weaker. Hidden on Moontrail.
 * Emulation 956x440 RU — browser evidence, not a physical phone.
 */
test('G132: Florida season badge on HUD (wet + dry)', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g132', { recursive: true });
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

  const wet = await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.command({ type: 'newGame', mapId: 'florida', character: 'hero' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.simTime = 0;
    st.season = 'wet';
    return { mapId: st.mapId, season: st.season };
  });
  rec('florida wet seeded', wet.mapId === 'florida' && wet.season === 'wet', JSON.stringify(wet));
  await page.waitForTimeout(900);

  const wetBadge = await page
    .waitForFunction(
      () => {
        const el = document.getElementById('tf-season');
        if (!el || el.hidden) return null;
        return { text: el.textContent ?? '', season: el.dataset.season };
      },
      null,
      { timeout: 20_000 },
    )
    .then((h) => h.jsonValue())
    .catch(() => null);

  rec('wet badge visible', !!wetBadge, JSON.stringify(wetBadge));
  rec('wet dataset', wetBadge?.season === 'wet', JSON.stringify(wetBadge));
  rec('wet RU copy', /Сезон дождей|урожай/i.test(wetBadge?.text ?? ''), wetBadge?.text);
  await page.screenshot({ path: 'docs/shots/g132/956x440-ru-season-wet.png' });

  const dry = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    // SEASON_DAYS=6, DAY_SEC=120 → first dry span starts at day 6
    st.simTime = 120 * 6 + 1;
    st.season = 'dry';
    return { season: st.season, simTime: st.simTime };
  });
  rec('dry seeded', dry.season === 'dry', JSON.stringify(dry));
  await page.waitForTimeout(900);

  const dryBadge = await page
    .waitForFunction(
      () => {
        const el = document.getElementById('tf-season');
        if (!el || el.hidden) return null;
        return { text: el.textContent ?? '', season: el.dataset.season };
      },
      null,
      { timeout: 20_000 },
    )
    .then((h) => h.jsonValue())
    .catch(() => null);

  rec('dry badge visible', !!dryBadge && dryBadge.season === 'dry', JSON.stringify(dryBadge));
  rec('dry RU copy', /Сухой сезон|слабее/i.test(dryBadge?.text ?? ''), dryBadge?.text);
  await page.screenshot({ path: 'docs/shots/g132/956x440-ru-season-dry.png' });

  const moon = await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'newGame', mapId: 'moontrail', character: 'hero' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    return st.mapId;
  });
  await page.waitForTimeout(900);
  const hidden = await page.evaluate(() => {
    const el = document.getElementById('tf-season');
    return !el || el.hidden;
  });
  rec('hidden on moontrail', moon === 'moontrail' && hidden, JSON.stringify({ moon, hidden }));

  writeFileSync('docs/qa/g132-season-badge.json', JSON.stringify({ rows, wetBadge, dryBadge, wet, dry, moon }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
