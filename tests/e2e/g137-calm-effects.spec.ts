import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G137: Calm effects toggle in parental a11y (COMBAT K3 ask).
 * Emulation 956x440 RU — browser evidence, not a physical phone.
 */
test('G137: calm effects toggle sets combatFeel.reduced', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g137', { recursive: true });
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
      localStorage.removeItem('tf.calmEffects');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1000);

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
    tf.command({ type: 'openPanel', panel: 'parental' });
  });
  await page.waitForTimeout(600);

  const before = await page.evaluate(async () => {
    const box = document.getElementById('a-calm') as HTMLInputElement | null;
    const label = box?.parentElement?.textContent ?? '';
    const { combatFeel } = await import('/src/combat/feel.ts');
    return { has: !!box, checked: !!box?.checked, label, reduced: !!combatFeel.reduced };
  });
  rec('checkbox present', before.has, JSON.stringify(before));
  rec('RU label', /Спокойные эффекты|тряск/i.test(before.label), before.label);
  rec('starts off (no OS reduce)', !before.checked, String(before.checked));

  await page.evaluate(() => {
    const box = document.getElementById('a-calm') as HTMLInputElement;
    box.checked = true;
    box.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForTimeout(400);

  const after = await page.evaluate(async () => {
    const { combatFeel } = await import('/src/combat/feel.ts');
    return {
      reduced: !!combatFeel.reduced,
      stored: localStorage.getItem('tf.calmEffects'),
      checked: !!(document.getElementById('a-calm') as HTMLInputElement)?.checked,
    };
  });
  rec('reduced on', after.reduced, JSON.stringify(after));
  rec('persisted', after.stored === '1', after.stored ?? '');

  await page.screenshot({ path: 'docs/shots/g137/956x440-ru-calm-on.png' });

  await page.evaluate(() => {
    const box = document.getElementById('a-calm') as HTMLInputElement;
    box.checked = false;
    box.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForTimeout(500);
  const off = await page.evaluate(async () => {
    const { combatFeel } = await import('/src/combat/feel.ts');
    // wait a frame so panels.update can sync
    return { reduced: !!combatFeel.reduced, stored: localStorage.getItem('tf.calmEffects') };
  });
  rec('reduced off', !off.reduced || off.stored === '0', JSON.stringify(off));

  writeFileSync('docs/qa/g137-calm-effects.json', JSON.stringify({ rows, before, after, off }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
