import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G119: while near a gather node, show profession rank badge (ITEMS I8 ask).
 * Emulation 956x440 RU — browser evidence, not a physical phone.
 */
test('G119: gather profession rank badge next to action hint', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g119', { recursive: true });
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

  const setup = await page.evaluate(() => {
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
    st.skills.hero.xp = { ...(st.skills.hero.xp || {}), woodcutter: 95 };
    const tree = st.resources.find((r: any) => r.kind === 'tree' && r.hp > 0);
    if (!tree) return { ok: false, reason: 'no tree' };
    st.player.position.x = tree.x + 1.2;
    st.player.position.z = tree.z;
    st.player.position.y = tf.game.heightAt(tree.x, tree.z) + 1;
    st.hotbar = ['axe', null, null, null, null];
    st.hotbarIndex = 0;
    st.nearResourceId = tree.id;
    return { ok: true, kind: tree.kind, id: tree.id };
  });
  rec('near tree seeded', !!setup.ok, JSON.stringify(setup));
  await page.waitForTimeout(800);

  const badge = await page.waitForFunction(
    () => {
      const el = document.getElementById('tf-gather-prof');
      if (!el || el.hidden) return null;
      return { text: el.textContent ?? '', prof: el.dataset.prof, rank: el.dataset.rank };
    },
    null,
    { timeout: 20_000 },
  ).then((h) => h.jsonValue()).catch(() => null);

  rec('badge visible', !!badge, JSON.stringify(badge));
  rec('woodcutter rank 3', badge?.prof === 'woodcutter' && badge?.rank === '3', JSON.stringify(badge));
  rec('RU label', /Лесоруб|ранг|Woodcutter/i.test(badge?.text ?? ''), badge?.text);

  await page.screenshot({ path: 'docs/shots/g119/956x440-ru-gather-prof.png' });
  writeFileSync('docs/qa/g119-gather-prof-ru.json', JSON.stringify({ rows, badge, setup }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
