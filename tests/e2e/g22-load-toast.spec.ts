import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * G22: load toast when bag crosses into heavy / over (playerLoad).
 * Emulation 956x440 EN.
 */
test('G22: heavy then over load toasts appear', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g22', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
  });
  await page.waitForTimeout(400);

  // Force a known capacity path: level 1, no bag → cap 150; heavy at >80% (>120), over at >100% (>150).
  // stone = 1 kg/unit.
  const step1 = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.vitals.level = 1;
    st.equipment = { ...(st.equipment || {}), bag: null };
    st.inventory = [{ id: 'stone', qty: 130 }]; // 130/150 → heavy
    return { kg: 130 };
  });
  await page.waitForTimeout(800);
  const heavyToast = await page.evaluate(() => {
    const t = document.getElementById('pn-toast');
    return { shown: !!t && !t.hidden, text: t?.textContent ?? '' };
  });
  rec('heavy toast after 130 kg stone', /Heavy|Тяжело/i.test(heavyToast.text), JSON.stringify({ step1, heavyToast }));
  await page.screenshot({ path: 'docs/shots/g22/956x440-en-heavy.png' });

  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.inventory = [{ id: 'stone', qty: 180 }]; // over
  });
  await page.waitForTimeout(800);
  const overToast = await page.evaluate(() => {
    const t = document.getElementById('pn-toast');
    return { shown: !!t && !t.hidden, text: t?.textContent ?? '' };
  });
  rec('over toast after 180 kg stone', /Over|Перегруз|slower|медлен/i.test(overToast.text), JSON.stringify(overToast));
  await page.screenshot({ path: 'docs/shots/g22/956x440-en-over.png' });

  const bar = await page.evaluate(() => {
    const b = document.getElementById('wtBar');
    return { exists: !!b, over: b?.classList.contains('over'), heavy: b?.classList.contains('heavy'), text: b?.querySelector('em')?.textContent ?? '' };
  });
  rec('weight bar shows over class', !!bar.exists && bar.over, JSON.stringify(bar));

  writeFileSync(
    'docs/qa/g22-load-toast.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
