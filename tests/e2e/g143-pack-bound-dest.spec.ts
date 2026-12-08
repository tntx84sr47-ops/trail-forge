import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G143: Buy with data-to binds the pack; Deliver at the wrong village is refused. */
test('G143: pack Buy binds destination; wrong village cannot Deliver', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g143', { recursive: true });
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
    st.coins = 5000;
    st.labor.points = 80;
    const from = st.villages[0];
    // S-f07b50e: 80 was clamped to the stock cap and the village project's unmet wood need is a sell reserve,
    // so the source often had < reserve + 10 and no route existed at all. Seed at the cap, project wood met.
    from.stock.wood = 40;
    if (from.project?.need?.wood) from.project.delivered = { ...(from.project.delivered ?? {}), wood: from.project.need.wood };
    for (const v of st.villages) {
      if (v.id !== from.id) {
        v.stock.coins = 50_000;
        v.stock.wood = 0;
      }
    }
    st.player.position.x = from.center.x;
    st.player.position.z = from.center.z;
    st.player.position.y = tf.game.heightAt(from.center.x, from.center.z) + 1;
    tf.command({ type: 'openPanel', panel: 'market' });
    return { from: from.id };
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    (document.querySelector('[data-mt="packs"], [data-mt="pack"]') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(300);

  const buy = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const btn = document.querySelector('.mk-b.buy[data-pb][data-to]:not([disabled])') as HTMLButtonElement | null;
    if (!btn) return { ok: false, reason: 'no funded buy button' };
    const key = btn.dataset.pb!;
    const to = btn.dataset.to!;
    btn.click();
    const pack = tf.state.market?.packs?.[tf.state.activeId];
    return { ok: !!pack && pack.to === to && pack.key === key, key, to, packTo: pack?.to ?? null, packKey: pack?.key ?? null };
  });
  rec('Buy binds chosen dest', !!buy.ok, JSON.stringify(buy));

  const wrong = await page.evaluate((boundTo: string) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const other = st.villages.find((v: { id: string }) => v.id !== boundTo && v.id !== st.market.packs[st.activeId].from);
    if (!other) return { ok: false, reason: 'no other village' };
    st.player.position.x = other.center.x;
    st.player.position.z = other.center.z;
    st.player.position.y = tf.game.heightAt(other.center.x, other.center.z) + 1;
    const before = !!st.market.packs[st.activeId];
    tf.command({ type: 'packDeliver', txId: 'g143-wrong' });
    const after = !!st.market.packs[st.activeId];
    const note = document.body.innerText.includes('только для') || document.body.innerText.includes('only for');
    return { ok: before && after, other: other.id, note };
  }, buy.to as string);
  rec('Deliver refused at wrong village', !!wrong.ok, JSON.stringify(wrong));

  const right = await page.evaluate((boundTo: string) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const dest = st.villages.find((v: { id: string }) => v.id === boundTo);
    if (!dest) return { ok: false };
    st.player.position.x = dest.center.x;
    st.player.position.z = dest.center.z;
    st.player.position.y = tf.game.heightAt(dest.center.x, dest.center.z) + 1;
    tf.command({ type: 'openPanel', panel: 'market' });
    const before = !!st.market.packs[st.activeId];
    tf.command({ type: 'packDeliver', txId: 'g143-ok' });
    const after = !!st.market.packs[st.activeId];
    return { ok: before && !after, boundTo };
  }, buy.to as string);
  rec('Deliver ok at bound village', !!right.ok, JSON.stringify(right));

  await page.screenshot({ path: 'docs/shots/g143/956x440-ru.png', fullPage: false });
  rec('screenshot', true, 'docs/shots/g143/956x440-ru.png');

  const md = ['# G143 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n');
  writeFileSync('docs/qa/G143-LIVE-HUD-MATRIX.md', md);
  await browser.close();
  expect(rows.every((r) => r.status === 'PASS')).toBe(true);
  expect(seeded.from).toBeTruthy();
});
