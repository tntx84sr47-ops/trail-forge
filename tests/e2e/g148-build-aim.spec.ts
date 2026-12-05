import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G148: craft tent → drag/pin ghost → Place; Cancel refunds. */
test('G148: Rust-like craft place via ground pin', async () => {
  test.setTimeout(150_000);
  mkdirSync('docs/shots/g148', { recursive: true });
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

  const craft = await page.evaluate(() => {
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
    for (const id of ['plank', 'cloth', 'wood', 'stone']) {
      const row = st.inventory.find((x: { id: string }) => x.id === id);
      if (row) row.qty = Math.max(row.qty, 40);
      else st.inventory.push({ id, qty: 40 });
    }
    const before = {
      plank: st.inventory.find((x: { id: string }) => x.id === 'plank').qty,
      tents: st.builds.filter((b: { id: string }) => b.id === 'tent').length,
    };
    tf.command({ type: 'craft', recipeId: 'craft_tent' });
    return {
      selected: st.build.selected,
      refund: !!st.build.craftRefund,
      tents: st.builds.filter((b: { id: string }) => b.id === 'tent').length,
      panel: st.panel,
      before,
      plankNow: st.inventory.find((x: { id: string }) => x.id === 'plank').qty,
    };
  });
  rec('craft arms tent aim', craft.selected === 'tent' && craft.refund && craft.tents === craft.before.tents, JSON.stringify(craft));

  await page.waitForTimeout(400);
  const barShown = await page.evaluate(() => {
    const bar = document.getElementById('tf-piece-bar') as HTMLElement | null;
    const hint = document.getElementById('tf-build-aim-hint') as HTMLElement | null;
    return {
      bar: !!bar && !bar.hidden,
      hint: !!hint && !hint.hidden,
      text: bar?.innerText ?? '',
    };
  });
  rec('piece bar visible', barShown.bar, JSON.stringify(barShown));

  const pin = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    let ok = false;
    for (let i = 0; i < 20; i++) {
      tf.command({ type: 'buildGhost', x: p.x + 5 + i, z: p.z + 3 + (i % 3) });
      if (st.build.canPlace) {
        ok = true;
        break;
      }
    }
    return { pin: st.build.pin, canPlace: st.build.canPlace, ok, gx: st.build.ghostX, gz: st.build.ghostZ };
  });
  rec('ghost pinned placeable', pin.pin && pin.canPlace, JSON.stringify(pin));

  await page.screenshot({ path: 'docs/shots/g148/956x440-aim-ru.png', fullPage: false });
  rec('aim screenshot', true, 'docs/shots/g148/956x440-aim-ru.png');

  const placed = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const n0 = st.builds.filter((b: { id: string }) => b.id === 'tent').length;
    tf.command({ type: 'buildPlace' });
    return {
      n: st.builds.filter((b: { id: string }) => b.id === 'tent').length,
      n0,
      selected: st.build.selected,
      refund: st.build.craftRefund,
    };
  });
  rec('Place lands tent', placed.n === placed.n0 + 1 && !placed.selected && !placed.refund, JSON.stringify(placed));

  const cancel = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    for (const id of ['plank', 'cloth']) {
      const row = st.inventory.find((x: { id: string }) => x.id === id);
      if (row) row.qty = 40;
      else st.inventory.push({ id, qty: 40 });
    }
    const plank0 = st.inventory.find((x: { id: string }) => x.id === 'plank').qty;
    tf.command({ type: 'craft', recipeId: 'craft_tent' });
    const mid = st.inventory.find((x: { id: string }) => x.id === 'plank').qty;
    tf.command({ type: 'buildCancel' });
    return {
      mid,
      plank0,
      after: st.inventory.find((x: { id: string }) => x.id === 'plank').qty,
      selected: st.build.selected,
    };
  });
  rec('Cancel refunds', cancel.after === cancel.plank0 && !cancel.selected && cancel.mid < cancel.plank0, JSON.stringify(cancel));

  writeFileSync(
    'docs/qa/G148-LIVE-HUD-MATRIX.md',
    ['# G148 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );
  await browser.close();
  expect(rows.every((r) => r.status === 'PASS')).toBe(true);
});
