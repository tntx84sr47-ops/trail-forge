import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G141: market Pack tab — Buy disabled when destination villages have no coins. */
test('G141: unfunded pack Buy disabled in market', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g141', { recursive: true });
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
  await page.waitForTimeout(700);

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
    st.coins = 500;
    st.labor.points = 50;
    const from = st.villages[0];
    // S-f07b50e: 80 was clamped to the stock cap and the village project's unmet wood need is a sell reserve,
    // so the source often had < reserve + 10 and no route existed at all. Seed at the cap, project wood met.
    from.stock.wood = 40;
    if (from.project?.need?.wood) from.project.delivered = { ...(from.project.delivered ?? {}), wood: from.project.need.wood };
    for (const v of st.villages) if (v.id !== from.id) v.stock.coins = 0;
    st.player.position.x = from.center.x;
    st.player.position.z = from.center.z;
    st.player.position.y = tf.game.heightAt(from.center.x, from.center.z) + 1;
    tf.command({ type: 'openPanel', panel: 'market' });
    return { from: from.id, coins: st.villages.filter((v: { id: string }) => v.id !== from.id).map((v: { stock: { coins: number } }) => v.stock.coins) };
  });
  await page.waitForTimeout(400);

  // open Packs tab if present
  await page.evaluate(() => {
    const packTab = document.querySelector('[data-mt="packs"], [data-mt="pack"]') as HTMLElement | null;
    packTab?.click();
  });
  await page.waitForTimeout(300);

  const ui = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.mk-b.buy[data-pb], [data-pk="buy"]')) as HTMLButtonElement[];
    const disabled = btns.filter((b) => b.disabled);
    const labels = btns.map((b) => b.textContent?.trim() ?? '');
    const unfundedNote = document.body.innerText.includes('нечем') || document.body.innerText.includes('нет монет');
    // also try command — must refuse
    const tf = (window as any).__tf;
    const from = tf.state.villages[0];
    const before = tf.state.market?.packs?.[tf.state.activeId];
    tf.command({ type: 'packBuy', villageId: from.id, key: 'wood', txId: 'g141-refuse' });
    const after = tf.state.market?.packs?.[tf.state.activeId];
    return {
      btnN: btns.length,
      disabledN: disabled.length,
      labels,
      unfundedNote,
      refused: !before && !after,
    };
  });
  rec('buy buttons disabled or none', ui.btnN === 0 || ui.disabledN === ui.btnN, JSON.stringify(ui.labels));
  rec('packBuy command refused', ui.refused, JSON.stringify({ seeded, refused: ui.refused }));
  rec('unfunded copy visible', ui.unfundedNote || ui.labels.some((l) => /нет монет|нечем/i.test(l)), ui.labels.join('|'));

  const shot = 'docs/shots/g141/956x440-ru.png';
  await page.screenshot({ path: shot, fullPage: false });
  rec('screenshot', true, shot);

  writeFileSync(
    'docs/qa/G141-LIVE-HUD-MATRIX.md',
    ['# G141 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );

  await browser.close();
  expect(rows.filter((r) => r.status === 'FAIL')).toEqual([]);
});
