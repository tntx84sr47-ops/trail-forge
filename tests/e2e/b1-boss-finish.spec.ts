/* LEAD P0-1 (COMBAT) — a finished boss never just vanishes (real client, 956x440, a real CDP tap on "Strike").
   Hardcore: the last blow on Tinnik → the banner "Defeated: Tinnik…", he tips over, then sinks away with dust before the
   shared rules remove him (BOSS_FINISH_SEC); Family: a calmed boss gets "Успокоили: …" (RU) and stars, never "defeated".
   Shot: docs/shots/p0-boss-finish-<TF_TAG>-956x440.png (TF_TAG=before|after; before = main without the finish). */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const TAG = process.env.TF_TAG ?? 'after';
const view = (page: Page) =>
  page.evaluate(() => {
    const root = ((window as any).__tfB1.layers() as any[]).find((l) => l.name === 'b1-bosses');
    const g = root?.children?.find((c: any) => c.type === 'Group' && c.name === 'boss_tinnik');
    const b = (window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    return { has: !!g, vis: !!g?.visible, roll: g ? Math.abs(g.rotation.z as number) : 0, s: g ? (g.scale.y as number) : 0, mode: b?.mode ?? '', t: b?.t ?? -1, banner: document.getElementById('b1DungeonBanner')?.textContent ?? '' };
  });

async function spawnTinnik(page: Page, family: boolean): Promise<void> {
  await page.evaluate((family) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = family;
    st.parental.hardcoreUnlocked = !family;
    st.timeOfDay = 0.5;
    st.combat.bosses.length = 0;
    (st.combat.arenas ??= {}).boss_tinnik = { wins: 0, doneAt: -1e9 };
    const p = st.player.position;
    p.x = 255 - 12;
    p.z = -195;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
  }, family);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik' && b.mode !== 'calmed' && b.mode !== 'defeated'), null, { timeout: 30_000 });
}

test('P0-1: the last blow → "Defeated" banner, Tinnik tips over and sinks away before removal; Family says "calmed"', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
  });
  await spawnTinnik(page, false);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    b.bar = 1;
    b.mode = 'recover';
    b.t = -60;
    b.cur = null;
    const p = tf.state.player.position;
    p.x = b.x - 2.5;
    p.z = b.z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.15 });
  });
  await page.waitForFunction(() => !(document.getElementById('b1Strike') as HTMLButtonElement).hidden, null, { timeout: 10_000 });
  await tap(cdp, await centerOf(page, '#b1Strike'));
  await page.waitForFunction(() => (window as any).__tf.state.combat.bosses.some((b: any) => b.id === 'boss_tinnik' && b.mode === 'defeated'), null, { timeout: 5_000 });
  // step back, side-on, to see the fall
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const p = tf.state.player.position;
    const d = Math.PI / 2 + 0.6;
    p.x = b.x - Math.sin(d) * 11;
    p.z = b.z - Math.cos(d) * 11;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.3 });
  });
  await page.waitForFunction(() => (window as any).__tf.state.combat.bosses.find((b: any) => b.id === 'boss_tinnik')?.t > 1.6, null, { timeout: 10_000 });
  const fallen = await view(page);
  console.log('P0-1 after the blow', JSON.stringify(fallen));
  await page.screenshot({ path: `docs/shots/p0-boss-finish-${TAG}-956x440.png` });
  if (TAG === 'before') {
    await browser.close();
    return;
  }
  expect(fallen.banner).toContain('Defeated');
  expect(fallen.banner).toContain('Tinnik');
  expect(fallen.vis).toBe(true);
  expect(fallen.roll).toBeGreaterThan(0.8); // tipped over (motion.ts 'defeated')
  // jump the finish clock to the sink-away: the body shrinks and sinks, then hides before the removal
  await page.evaluate(() => {
    (window as any).__tf.state.combat.bosses.find((b: any) => b.id === 'boss_tinnik').t = 9.9;
  });
  await page.waitForFunction(() => (window as any).__tf.state.combat.bosses.find((b: any) => b.id === 'boss_tinnik')?.t > 10.4, null, { timeout: 10_000 });
  const sinking = await view(page);
  console.log('P0-1 sinking', JSON.stringify(sinking));
  expect(sinking.vis).toBe(true);
  expect(sinking.s).toBeLessThan(0.9);
  await page.screenshot({ path: 'docs/shots/p0-boss-finish-sink-956x440.png' });
  await page.waitForFunction(() => (window as any).__tf.state.combat.bosses.find((b: any) => b.id === 'boss_tinnik')?.t > 11.7, null, { timeout: 10_000 });
  expect((await view(page)).vis).toBe(false); // hidden before the removal: no pop
  await page.waitForFunction(() => !(window as any).__tf.state.combat.bosses.some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 10_000 });
  const stats = await page.evaluate(() => ({ ...(window as any).__tfB1.finish }));
  console.log('P0-1 finish stats', JSON.stringify(stats));
  expect(stats.bursts).toBeGreaterThanOrEqual(3);

  // Family, RU: the calmed finish (set by hand, the view only reads the mode) says "Успокоили", never "Победа"
  // the player's own language button (a dynamic import of /src/i18n/index.ts can load a second module copy: no effect)
  if (((await page.textContent('[data-act="lang"]')) ?? '').trim() === 'EN') await tap(cdp, await centerOf(page, '[data-act="lang"]'));
  await page.waitForFunction(() => document.querySelector('[data-act="lang"]')?.textContent?.trim() === 'RU', null, { timeout: 5_000 });
  await spawnTinnik(page, true);
  await page.evaluate(() => {
    const b = (window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const p = (window as any).__tf.state.player.position;
    p.x = b.x - 10;
    p.z = b.z;
    b.mode = 'calmed';
    b.t = 0;
  });
  await page.waitForFunction(() => (document.getElementById('b1DungeonBanner')?.textContent ?? '').includes('Успокоили'), null, { timeout: 5_000 });
  expect(await page.evaluate(() => document.getElementById('b1DungeonBanner')?.textContent ?? '')).not.toContain('Победа');
  await browser.close();
});
