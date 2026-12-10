import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G15: village-order badge on the live exchange book — depth levels from npc:<hub> show «деревня»/village,
 * and the plan note appears after E07 wakes. Emulation 956x440 EN.
 */
test('G15: NPC village badge on exchange depth', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g15', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => localStorage.setItem('tf.uiTier', 'full')); // ITEMS I-A2: this spec checks the FULL exchange (touch emulation is LITE by default)
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
  });
  await page.waitForTimeout(400);

  const setup = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const hub = st.villages[0].id;
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 500;
    st.inventory = [{ id: 'wood', qty: 40 }, { id: 'stone', qty: 10 }];
    v.stock.wood = Math.floor(v.stockCap * 0.2);
    v.stock.coins = Math.max(v.stock.coins ?? 0, 5000);
    tf.command({ type: 'orderPlace', villageId: hub, side: 'buy', item: 'wood', qty: 1, price: 1, txId: 'g15-wake' });
    for (let i = 0; i < 70; i++) tf.game.tick(1);
    const bids = (st.market?.book?.orders ?? []).filter(
      (o: any) => o.side === 'buy' && o.item === 'wood' && String(o.pid).startsWith('npc:'),
    );
    return { hub, npcBids: bids.length, bidQty: bids.reduce((a: number, o: any) => a + o.qty, 0) };
  });
  rec('E07 NPC bids present after wake', setup.npcBids > 0, JSON.stringify(setup));

  // HUD declutter (panels.css): in a village the pack-trader chip hides the exchange chip on purpose; this spec is about the book, so show it
  await page.evaluate(() => { const c = document.getElementById('tf-book-chip') as HTMLElement; c.style.setProperty('display', 'block', 'important'); c.style.setProperty('z-index', '50', 'important'); });
  const chipVisible = await page.waitForSelector('#tf-book-chip', { state: 'visible', timeout: 30_000 }).then(() => true).catch(() => false);
  rec('exchange chip visible at hub', chipVisible);
  if (!chipVisible) {
    writeFileSync('docs/qa/g15-npc-badge.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
    return;
  }
  await page.evaluate(() => (document.getElementById('tf-book-chip') as HTMLElement).click());
  await page.waitForTimeout(500);

  const ui = await page.evaluate(() => {
    const sheet = document.getElementById('tf-book');
    const badges = Array.from(sheet?.querySelectorAll('.tf-book-npc') ?? []).map((el) => el.textContent?.trim());
    const plan = (sheet?.querySelector('[data-npc-plan]') as HTMLElement | null)?.dataset.npcPlan ?? null;
    const npcRows = sheet?.querySelectorAll('.tf-book-depth li.npc').length ?? 0;
    return { open: !!sheet && !sheet.hidden, badges, plan, npcRows, html: sheet?.innerHTML.slice(0, 400) };
  });
  rec('sheet open with village plan note', ui.open && (ui.plan === 'buy' || ui.plan === 'sell' || ui.plan === 'flat'), JSON.stringify(ui));
  rec('depth shows village badge', ui.npcRows > 0 && ui.badges.some((b) => /village|деревн/i.test(b || '')), JSON.stringify(ui.badges));

  await page.screenshot({ path: 'docs/shots/g15/956x440-en-npc-badge.png' });
  writeFileSync(
    'docs/qa/g15-npc-badge.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
