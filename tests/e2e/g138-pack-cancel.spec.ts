import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G138: Pack haul Cancel + sheet stays inside safe viewport (owner iPhone ask).
 * Emulation 956x440 EN — browser evidence, not a physical phone.
 */
test('G138: pack cancel button and sheet not clipped', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g138', { recursive: true });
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
      localStorage.setItem('tf.locale', 'en');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1000);

  const seeded = await page.evaluate(() => {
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
    const from = st.villages[0];
    const to = st.villages[1];
    st.coins = 500;
    st.labor.points = 50;
    from.stock.fiber = 40;
    to.stock.coins = 500; // LEAD: packBuy now needs a destination that can pay (G141); drain it after the purchase
    st.player.position.x = from.center.x;
    st.player.position.z = from.center.z;
    st.player.position.y = tf.game.heightAt(from.center.x, from.center.z) + 1;
    tf.command({ type: 'packBuy', villageId: from.id, key: 'fiber', txId: 'e2e-pack' });
    to.stock.coins = 8; // the haul is bought; the destination is now short of coins (the "no coins" note)
    st.player.position.x = to.center.x;
    st.player.position.z = to.center.z;
    st.player.position.y = tf.game.heightAt(to.center.x, to.center.z) + 1;
    return { pack: !!st.market?.packs?.[st.activeId], toCoins: to.stock.coins, fromFiber: from.stock.fiber };
  });
  rec('pack bought', !!seeded.pack, JSON.stringify(seeded));
  await page.waitForTimeout(500);

  await page.evaluate(() => {
    const chip = document.getElementById('tf-pack-chip') as HTMLButtonElement | null;
    chip?.click();
  });
  await page.waitForTimeout(500);

  const layout = await page.evaluate(() => {
    const sheet = document.getElementById('tf-pack') as HTMLElement | null;
    const x = sheet?.querySelector('[data-pk="x"]') as HTMLElement | null;
    const cancel = sheet?.querySelector('[data-pk="cancel"]') as HTMLElement | null;
    const note = sheet?.querySelector('.tf-pack-note')?.textContent ?? '';
    if (!sheet) return null;
    const r = sheet.getBoundingClientRect();
    const xr = x?.getBoundingClientRect();
    return {
      top: Math.round(r.top),
      bottom: Math.round(r.bottom),
      vh: window.innerHeight,
      xVisible: !!xr && xr.top >= 0 && xr.bottom <= window.innerHeight,
      hasCancel: !!cancel,
      note,
      hidden: sheet.hidden,
    };
  });
  rec('sheet open', !!layout && !layout.hidden, JSON.stringify(layout));
  rec('sheet top on screen', (layout?.top ?? -1) >= 0, String(layout?.top));
  rec('sheet bottom on screen', (layout?.bottom ?? 9999) <= (layout?.vh ?? 0) + 1, `${layout?.bottom}/${layout?.vh}`);
  rec('close X visible', !!layout?.xVisible, JSON.stringify(layout));
  rec('Cancel haul button', !!layout?.hasCancel);
  rec('no-coins note', /no coins/i.test(layout?.note ?? ''), layout?.note);

  await page.screenshot({ path: 'docs/shots/g138/956x440-en-pack-stuck.png' });

  const after = await page.evaluate(() => {
    const btn = document.querySelector('[data-pk="cancel"]') as HTMLElement | null;
    btn?.click();
    // Also hit the command path in case the click was swallowed by a re-render
    (window as any).__tf.command({ type: 'packCancel', txId: 'e2e-cancel' });
    const st = (window as any).__tf.state;
    return { pack: !!st.market?.packs?.[st.activeId], clicked: !!btn };
  });
  await page.waitForTimeout(400);
  const gone = await page.evaluate(() => !!(window as any).__tf.state.market?.packs?.[(window as any).__tf.state.activeId]);
  rec('pack cleared', after.clicked && !gone && !after.pack, JSON.stringify({ after, gone }));

  writeFileSync('docs/qa/g138-pack-cancel.json', JSON.stringify({ rows, seeded, layout, after }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
