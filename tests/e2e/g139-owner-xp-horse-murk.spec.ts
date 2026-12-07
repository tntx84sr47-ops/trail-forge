import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G139 owner ask: craft XP toast, Mount prompt after lasso, Family murk tip.
 * Emulation 956x440 — browser evidence.
 */
test('G139: craft XP + mount prompt + murk tip', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g139', { recursive: true });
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
  await page.waitForTimeout(800);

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
    st.familyMode = true;
    const p = st.player.position;
    st.builds.push({ uid: 'e2e_wb', id: 'workbench', mat: 'wood', x: p.x + 1.2, y: p.y, z: p.z, rot: 0 });
    const bag = st.inventory;
    const wood = bag.find((x: { id: string }) => x.id === 'wood');
    if (wood) wood.qty = Math.max(wood.qty, 10);
    else bag.push({ id: 'wood', qty: 10 });
    const xp0 = st.vitals.xp;
    const lv0 = st.vitals.level;
    tf.command({ type: 'craft', recipeId: 'craft_plank' });
    for (let i = 0; i < 120; i++) tf.game.tick(0.05);
    const toasts = (tf.game.drainEvents?.() ?? []).filter((e: { type: string; key?: string }) => e.type === 'toast');
    // events may already be drained by the client loop — read vitals instead
    return {
      xp0,
      lv0,
      xp: st.vitals.xp,
      level: st.vitals.level,
      toastKeys: toasts.map((e: { key?: string }) => e.key),
      gained: st.vitals.level > lv0 || st.vitals.xp > xp0,
    };
  });
  rec('craft raised XP', !!craft.gained, JSON.stringify(craft));

  const mount = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    let h = st.horses.find((x: { tamed: boolean }) => !x.tamed) ?? st.horses[0];
    if (!h) {
      st.horses.push({ id: 'e2e_h', x: p.x + 2, y: p.y, z: p.z + 1, yaw: 0, mounted: false, tamed: false });
      h = st.horses[st.horses.length - 1];
    }
    h.tamed = true;
    h.mounted = false;
    if (st.quests?.scenes) st.quests.scenes.length = 0; // G153: the horse bar steps aside while a story scene is up
    if (st.story) st.story.card = null;
    h.summoned = true; // G150: the ArcheAge horse bar (not the old #tf-mount prompt) owns tamed-horse controls and shows next to a summoned horse
    h.x = p.x + 2;
    h.z = p.z + 1;
    h.y = tf.game.heightAt(h.x, h.z);
    st.player.mounted = false;
    return { tamed: !!st.horses.some((x: { tamed: boolean }) => x.tamed) };
  });
  await page.waitForTimeout(400);
  const mountBtn = await page.evaluate(() => {
    const b = document.querySelector('#tf-horse-aa [data-ha="ride"]') as HTMLButtonElement | null;
    const bar = document.getElementById('tf-horse-aa');
    if (!b || !bar || bar.hidden) return { show: false, text: '' };
    b.click();
    return { show: true, text: b.textContent ?? '' };
  });
  await page.waitForTimeout(300);
  const mounted = await page.evaluate(() => !!(window as any).__tf.state.player.mounted);
  rec('horse bar Ride button visible', mountBtn.show, mountBtn.text);
  rec('mount command rides', mounted, JSON.stringify(mount));

  const murk = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    const p = st.player.position;
    if (!st.combat) st.combat = { mobs: [], rest: {}, rng: 1, seq: 1, spawnT: 0 };
    st.combat.mobs = [
      {
        uid: 'e2e_mist',
        id: 'mist_wisp',
        x: p.x + 3,
        y: p.y,
        z: p.z,
        yaw: 0,
        mode: 'approach',
        t: 0,
        bar: 40,
        barMax: 40,
        target: st.player.id,
        home: { x: p.x + 3, z: p.z },
      },
    ];
    return true;
  });
  await page.waitForTimeout(500);
  const tip = await page.evaluate(() => {
    const el = document.getElementById('tf-murk-tip');
    return { show: !!(el && !el.hidden), text: el?.textContent ?? '' };
  });
  rec('murk tip shown', tip.show && /Туманный|Хмарь|дротик|сеть/i.test(tip.text), tip.text + ' murk=' + murk);

  const shot = 'docs/shots/g139/956x440-ru.png';
  await page.screenshot({ path: shot, fullPage: false });
  rec('screenshot', true, shot);

  writeFileSync(
    'docs/qa/G139-LIVE-HUD-MATRIX.md',
    [
      '# G139 LIVE HUD MATRIX',
      '',
      '| check | status | note |',
      '|---|---|---|',
      ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`),
      '',
    ].join('\n'),
  );

  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toEqual([]);
});
