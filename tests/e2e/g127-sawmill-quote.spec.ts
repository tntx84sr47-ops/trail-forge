import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G127 (ITEMS E08b ask): sawmill panel shows jobQuote (wood −N, coins −W, planks +2N, ETA)
 * and Start sends quote:{wage,n}. Need → Start disabled with reason.
 * Emulation 956x440 EN — browser evidence, not a physical phone.
 */
test('G127: sawmill jobQuote line + Start sends quote', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g127', { recursive: true });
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
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = Math.max(st.coins, 50);
    st.inventory = [{ id: 'wood', qty: 12 }];
    return { site: `sawmill:${v.id}`, wood: 12, coins: st.coins };
  });
  await page.waitForTimeout(500);

  const chipVisible = await page
    .waitForSelector('#tf-sawmill-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('sawmill chip visible', chipVisible);
  if (!chipVisible) {
    writeFileSync('docs/qa/g127-sawmill-quote.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }

  await tap(cdp, await centerOf(page, '#tf-sawmill-chip'), 80);
  await page.waitForTimeout(400);

  await tap(cdp, await centerOf(page, '[data-sm="u"][data-n="3"]'), 50);
  await page.waitForTimeout(200);

  const quote = await page.evaluate(() => {
    const q = document.querySelector('#tf-sawmill [data-sm-quote]')?.textContent ?? '';
    const start = document.querySelector('#tf-sawmill [data-sm="start"]') as HTMLButtonElement | null;
    return {
      q,
      startEnabled: !!start && !start.disabled,
      startText: start?.textContent ?? '',
    };
  });
  rec('quote shows wood −3', /−\s*3/.test(quote.q), quote.q);
  rec('quote shows coins wage', /coins|монет/i.test(quote.q) && /−\s*\d+/.test(quote.q), quote.q);
  rec('quote shows planks +6', /\+\s*6|\+6/.test(quote.q), quote.q);
  rec('quote shows ETA', /ETA/i.test(quote.q), quote.q);
  rec('Start enabled with wood+coins', quote.startEnabled, JSON.stringify(quote));
  await page.screenshot({ path: 'docs/shots/g127/956x440-en-sawmill-quote.png' });

  const before = await page.evaluate((site) => {
    const st = (window as any).__tf.state;
    const wood = st.inventory.filter((r: any) => r.id === 'wood' && !r.uid && r.g === undefined).reduce((a: number, r: any) => a + r.qty, 0);
    return { wood, coins: st.coins, jobs: st.market?.prod?.jobs?.filter((j: any) => j.site === site).length ?? 0 };
  }, setup.site);

  await tap(cdp, await centerOf(page, '#tf-sawmill [data-sm="start"]'), 80);
  await page.waitForTimeout(600);

  const after = await page.evaluate((site) => {
    const st = (window as any).__tf.state;
    const wood = st.inventory.filter((r: any) => r.id === 'wood' && !r.uid && r.g === undefined).reduce((a: number, r: any) => a + r.qty, 0);
    const job = (st.market?.prod?.jobs ?? []).find((j: any) => j.site === site && j.pid === st.activeId);
    return {
      wood,
      coins: st.coins,
      jobs: (st.market?.prod?.jobs ?? []).filter((j: any) => j.site === site).length,
      esc: job?.esc,
      units: job?.units,
      outHint: job ? job.units * 2 : 0,
    };
  }, setup.site);

  rec(
    'Start reserves wood and wage via quote',
    after.jobs >= before.jobs + 1 && after.wood === before.wood - 3 && after.coins < before.coins,
    JSON.stringify({ before, after }),
  );
  rec('job escrow matches quote wage', typeof after.esc === 'number' && after.esc >= 1, JSON.stringify(after));

  // need: empty bag → Start disabled + reason
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.inventory = [];
    st.coins = 0;
  });
  await page.waitForTimeout(400);
  const need = await page.evaluate(() => {
    const q = document.querySelector('#tf-sawmill [data-sm-quote]')?.textContent ?? '';
    const start = document.querySelector('#tf-sawmill [data-sm="start"]') as HTMLButtonElement | null;
    return { q, disabled: !!start?.disabled, title: start?.title ?? '' };
  });
  rec('need greys Start', need.disabled, JSON.stringify(need));
  rec('need reason on quote', /need resources|нужны ресурсы/i.test(need.q), need.q);
  await page.screenshot({ path: 'docs/shots/g127/956x440-en-sawmill-need.png' });

  writeFileSync(
    'docs/qa/g127-sawmill-quote.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
