import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * G126: Classic/Hardcore sling shows the same centre reticle ring as blowpipe/net (COMBAT ask).
 */
test('G126: sling shows reticle in Classic', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g126', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.familyMode = false;
    st.hotbar = ['sling', null, null, null, null];
    st.hotbarIndex = 0;
    tf.command({ type: 'openPanel', panel: null });
  });
  await page.waitForTimeout(700);

  const classic = await page.evaluate(() => {
    const r = document.getElementById('reticle') as HTMLElement | null;
    const fire = document.querySelector('[data-btn="fire"]') as HTMLElement | null;
    return {
      reticleHidden: !!r?.hidden,
      fireHidden: !!fire?.hidden,
      tool: (window as any).__tf.state.hotbar[0],
      family: (window as any).__tf.state.familyMode,
    };
  });
  rec('Classic sling Fire visible', !classic.fireHidden, JSON.stringify(classic));
  rec('Classic sling reticle visible', !classic.reticleHidden, JSON.stringify(classic));

  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.familyMode = true;
    (window as any).__tf.command({ type: 'openPanel', panel: null });
  });
  await page.waitForTimeout(500);
  const family = await page.evaluate(() => {
    const r = document.getElementById('reticle') as HTMLElement | null;
    const fire = document.querySelector('[data-btn="fire"]') as HTMLElement | null;
    return { reticleHidden: !!r?.hidden, fireHidden: !!fire?.hidden };
  });
  rec('Family sling Fire visible (COMBAT RANGED-1: the sling spins in Family, stagger + calm only)', !family.fireHidden, JSON.stringify(family));
  rec('Family sling no reticle', family.reticleHidden, JSON.stringify(family));

  await page.evaluate(() => {
    (window as any).__tf.state.familyMode = false;
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/g126/956x440-sling-reticle.png' });
  writeFileSync('docs/qa/g126-sling-reticle.json', JSON.stringify({ rows, classic, family }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
