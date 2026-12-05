import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G127 (ITEMS I11 ask): gather-prof badge cache includes locale so a live RU↔EN switch
 * relabels without changing rank/node. Emulation 956x440.
 */
test('G127: gather-prof badge follows live language switch', async () => {
  test.setTimeout(180_000);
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
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.skills.hero.xp = { ...(st.skills.hero.xp || {}), woodcutter: 95 };
    const tree = st.resources.find((r: any) => r.kind === 'tree' && r.hp > 0);
    if (!tree) throw new Error('no tree');
    st.player.position.x = tree.x + 1.2;
    st.player.position.z = tree.z;
    st.player.position.y = tf.game.heightAt(tree.x, tree.z) + 1;
    st.hotbar = ['axe', null, null, null, null];
    st.hotbarIndex = 0;
    st.nearResourceId = tree.id;
  });
  await page.waitForTimeout(800);

  const first = await page
    .waitForFunction(
      () => {
        const el = document.getElementById('tf-gather-prof');
        if (!el || el.hidden) return null;
        return el.textContent ?? '';
      },
      null,
      { timeout: 20_000 },
    )
    .then((h) => h.jsonValue())
    .catch(() => '');
  rec('badge visible', !!first, String(first));
  const firstRu = /[а-яё]/i.test(String(first));
  await page.screenshot({ path: `docs/shots/g127/956x440-${firstRu ? 'ru' : 'en'}-gather-prof.png` });

  await tap(cdp, await centerOf(page, '[data-act="lang"]'), 80);
  await page.waitForTimeout(500);

  const second = await page.evaluate(() => document.getElementById('tf-gather-prof')?.textContent ?? '');
  rec('label changed on lang tap', second !== first && !!second, JSON.stringify({ first, second }));
  rec('switched script', /[а-яё]/i.test(second) === !firstRu, second);
  await page.screenshot({ path: `docs/shots/g127/956x440-${firstRu ? 'en' : 'ru'}-gather-prof.png` });

  writeFileSync(
    'docs/qa/g127-gather-prof-locale.json',
    JSON.stringify({ rows, first, second }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
