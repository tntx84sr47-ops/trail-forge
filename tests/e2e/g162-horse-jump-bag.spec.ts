import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G162: mounted jump + horse bag sheet + HP meter on AA bar. */
test('G162: horse jump, bag sheet, HP', async () => {
  test.setTimeout(150_000);
  mkdirSync('docs/shots/g162', { recursive: true });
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
  await page.waitForTimeout(500);

  const info = await page.evaluate(() => {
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
    st.panel = null;
    const h = st.horses.find((x: any) => x.tamed) ?? st.horses[0];
    if (h) {
      h.tamed = true;
      h.summoned = true;
      h.x = st.player.position.x + 1.5;
      h.z = st.player.position.z + 1.5;
      h.y = st.player.position.y;
      h.hp = 72;
      h.maxHp = 100;
      h.bag = [];
      h.bagWeight = 0;
    }
    st.player.mounted = true;
    if (h) h.mounted = true;
    tf.command({ type: 'jump' });
    tf.tick(1 / 30);
    const vy = st.player.velocity.y;
    // Open bag sheet via button after a frame of HUD update
    return { vy, horseId: h?.id, hp: h?.hp };
  });
  await page.waitForTimeout(400);

  const bagBtn = page.locator('#tf-horse-aa [data-ha="bag"]');
  const barVisible = await page.locator('#tf-horse-aa').isVisible().catch(() => false);
  rec('horse AA bar visible', barVisible);
  if (barVisible) {
    await bagBtn.click();
    await page.waitForTimeout(200);
  }
  const sheetVisible = await page.locator('#tf-horse-bag').isVisible().catch(() => false);
  const hpLabel = await page.locator('#tf-horse-aa [data-ha="hp-label"]').textContent().catch(() => '');
  rec('mounted jump impulse', info.vy > 6.5, String(info.vy));
  rec('bag sheet opens', sheetVisible);
  rec('HP meter label', !!hpLabel && /72|HP/.test(hpLabel), hpLabel || '');

  await page.screenshot({ path: 'docs/shots/g162/horse-bag-956x440.png', fullPage: false });
  rec('screenshot', true, 'docs/shots/g162/horse-bag-956x440.png');

  writeFileSync(
    'docs/qa/G162-LIVE-HORSE-MATRIX.md',
    ['# G162 LIVE HORSE MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );
  await browser.close();
  expect(rows.filter((r) => r.status === 'FAIL')).toEqual([]);
});
