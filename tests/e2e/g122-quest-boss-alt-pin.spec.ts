import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G122 (K10 ask): quest pin names the open-world boss as an optional way
 * ("…or calm the Murk Guardian" / «…или успокоить Страж Хмари»).
 * Also checks G26: Fire is not topmost while the bag is open.
 */
test('G122: pin shows Murk Guardian alt; Fire not on top of bag', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g122', { recursive: true });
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
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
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
    // Jump to ch4 night_defense with the K10 Murk Guardian alternative
    st.quests.active = { ch4_thorn: { step: 'night_defense', count: 0, since: st.simTime } };
    st.quests.done = { prologue: 1, ch1_bridge: 1, ch2_net: 1, ch3_shrine: 1 };
    st.familyMode = false;
    st.hotbar = ['sling', null, null, null, null];
    st.hotbarIndex = 0;
    tf.command({ type: 'openPanel', panel: null });
  });
  await page.waitForTimeout(800);

  const pin = await page.waitForFunction(() => {
    const el = document.querySelector('#q1-pin .q1-pin-text') as HTMLElement | null;
    if (!el || (el.closest('#q1-pin') as HTMLElement)?.hidden) return null;
    return el.textContent ?? '';
  }, null, { timeout: 20_000 }).then((h) => h.jsonValue()).catch(() => '');

  rec('pin visible', !!pin && pin.length > 8, pin);
  rec('pin has Murk / Страж Хмари alt', /Страж Хмари|Murk Guardian|успокоить/i.test(pin), pin);
  rec('pin has no raw boss_ id', !/boss_murk|boss murk/i.test(pin), pin);

  // G26 behind-bag: Fire must not be elementFromPoint while inventory is open
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await page.waitForTimeout(500);
  const behind = await page.evaluate(() => {
    const fire = document.querySelector('[data-btn="fire"]') as HTMLElement | null;
    const hud = document.getElementById('hud');
    if (!fire || !hud) return { ok: false, reason: 'no fire' };
    const r = fire.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const top = document.elementFromPoint(x, y) as HTMLElement | null;
    const tag = top ? (top.dataset?.btn ? 'orb:' + top.dataset.btn : top.className || top.tagName) : 'none';
    const vis = getComputedStyle(fire).visibility;
    return { ok: true, tag, vis, panelOpen: hud.classList.contains('panel-open'), panel: (window as any).__tf.state.panel };
  });
  rec('bag open + panel-open', behind.panel === 'inventory' && !!behind.panelOpen, JSON.stringify(behind));
  rec('Fire not topmost / hidden while bag open', behind.vis === 'hidden' || !(behind.tag ?? '').startsWith('orb:'), JSON.stringify(behind));

  await page.screenshot({ path: 'docs/shots/g122/956x440-ru-boss-alt-pin.png' });
  writeFileSync('docs/qa/g122-quest-boss-alt.json', JSON.stringify({ rows, pin, behind }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
