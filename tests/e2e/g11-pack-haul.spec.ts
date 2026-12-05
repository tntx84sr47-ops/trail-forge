import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G11: pack haul panel — Buy at village A, Deliver at village B via real CDP taps.
 * Uses live packRoutes / packBuy / packDeliver (no mock lab). Emulation 956x440 EN.
 */
test('G11: pack haul buy → deliver between villages', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g11', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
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
    const vs = st.villages;
    // Pick a pair ≥ 40 m apart (PACK_MIN_DIST).
    let from = vs[0];
    let to = vs[1];
    let best = 0;
    for (const a of vs) {
      for (const b of vs) {
        if (a.id === b.id) continue;
        const d = Math.hypot(a.center.x - b.center.x, a.center.z - b.center.z);
        if (d > best) {
          best = d;
          from = a;
          to = b;
        }
      }
    }
    st.player.position.x = from.center.x;
    st.player.position.z = from.center.z;
    st.player.position.y = tf.game.heightAt(from.center.x, from.center.z) + 1;
    st.coins = 5000;
    st.labor.points = Math.max(st.labor.points, 50);
    // Ensure source has surplus wood and dest can pay a generous payout.
    from.stock.wood = Math.max(from.stock.wood ?? 0, Math.floor(from.stockCap * 0.9));
    to.stock.coins = Math.max(to.stock.coins ?? 0, 20000);
    to.stock.wood = Math.min(to.stock.wood ?? 0, Math.floor(to.stockCap * 0.2));
    return { from: from.id, to: to.id, dist: Math.round(best), coins: st.coins, woodFrom: from.stock.wood };
  });
  rec('two villages far enough for a pack route', setup.dist >= 40, JSON.stringify(setup));
  await page.waitForTimeout(600);

  const chipVisible = await page
    .waitForSelector('#tf-pack-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('haul chip visible at market', chipVisible);
  if (!chipVisible) {
    writeFileSync('docs/qa/g11-pack-haul.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-pack-chip'), 80);
  await page.waitForTimeout(400);
  const open = await page.evaluate(() => !document.getElementById('tf-pack')?.hidden);
  rec('chip opens pack sheet', open);
  await page.screenshot({ path: 'docs/shots/g11/956x440-en-pack-routes.png' });

  const buySel = await page.evaluate(() => {
    const btn = document.querySelector('[data-pk="buy"][data-key="wood"]') as HTMLButtonElement | null;
    if (btn && !btn.disabled) return '[data-pk="buy"][data-key="wood"]';
    const any = document.querySelector('[data-pk="buy"]:not([disabled])');
    return any ? `[data-pk="buy"][data-key="${(any as HTMLElement).dataset.key}"]` : null;
  });
  rec('Buy control available', !!buySel, buySel || 'none');
  if (buySel) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), buySel);
    await tap(cdp, await centerOf(page, buySel), 80);
    await page.waitForTimeout(500);
  }
  const bought = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const p = st.market?.packs?.[st.activeId];
    // Close sheet so the haul chip is visible with destination hint.
    document.querySelector('[data-pk="x"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return { has: !!p, key: p?.key, from: p?.from, coins: st.coins };
  });
  await page.waitForTimeout(400);
  const chipHint = await page.evaluate(() => {
    const c = document.getElementById('tf-pack-chip');
    return { text: c?.textContent ?? '', hidden: !!c?.hidden, title: c?.title ?? '' };
  });
  rec('Buy loads a pack on the player', bought.has && bought.from === setup.from, JSON.stringify(bought));
  rec('haul chip shows destination hint', !chipHint.hidden && chipHint.text.includes('→'), JSON.stringify(chipHint));
  const pin = await page.evaluate(() => {
    const el = document.getElementById('tf-pack-pin');
    return {
      visible: !!el && !el.hidden,
      to: el?.dataset.to ?? null,
      text: el?.querySelector('.tf-pack-pin-text')?.textContent ?? '',
      dist: el?.querySelector('.tf-pack-pin-dist')?.textContent ?? '',
    };
  });
  rec('haul goal pin visible toward dest', pin.visible && pin.to === setup.to && /Deliver|Сдать/.test(pin.text), JSON.stringify(pin));
  await page.screenshot({ path: 'docs/shots/g11/956x440-en-pack-hauling.png' });

  // Walk to destination market
  await page.evaluate((toId) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const to = st.villages.find((v: any) => v.id === toId);
    st.player.position.x = to.center.x;
    st.player.position.z = to.center.z;
    st.player.position.y = tf.game.heightAt(to.center.x, to.center.z) + 1;
    // Force pack panel refresh
    const sheet = document.getElementById('tf-pack');
    if (sheet && !sheet.hidden) {
      // close+reopen via chip after a tick of update
    }
  }, setup.to);
  await page.waitForTimeout(700);
  // Reopen if closed when chip toggles
  const needOpen = await page.evaluate(() => document.getElementById('tf-pack')?.hidden !== false);
  if (needOpen) {
    const vis = await page.waitForSelector('#tf-pack-chip', { state: 'visible', timeout: 10_000 }).then(() => true).catch(() => false);
    if (vis) {
      await tap(cdp, await centerOf(page, '#tf-pack-chip'), 70);
      await page.waitForTimeout(400);
    }
  } else {
    // nudge redraw: close and open
    await tap(cdp, await centerOf(page, '[data-pk="x"]'), 50).catch(() => {});
    await page.waitForTimeout(200);
    await tap(cdp, await centerOf(page, '#tf-pack-chip'), 70);
    await page.waitForTimeout(400);
  }

  const deliverReady = await page.evaluate(() => {
    const b = document.querySelector('[data-pk="deliver"]') as HTMLButtonElement | null;
    return { present: !!b, disabled: !!b?.disabled, note: document.querySelector('.tf-pack-note')?.textContent };
  });
  rec('Deliver control ready at dest', deliverReady.present && !deliverReady.disabled, JSON.stringify(deliverReady));
  if (deliverReady.present && !deliverReady.disabled) {
    await tap(cdp, await centerOf(page, '[data-pk="deliver"]'), 80);
    await page.waitForTimeout(500);
  }
  const done = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    return { pack: st.market?.packs?.[st.activeId] ?? null, coins: st.coins };
  });
  rec('Deliver clears pack and pays coins', !done.pack && done.coins > bought.coins, JSON.stringify({ bought, done }));
  await page.screenshot({ path: 'docs/shots/g11/956x440-en-pack-delivered.png' });

  writeFileSync(
    'docs/qa/g11-pack-haul.json',
    JSON.stringify({ rows, setup, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
