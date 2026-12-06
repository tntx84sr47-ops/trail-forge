/* B1 K11 (COMBAT) — boss encounter in the real client (956x440, real CDP taps): Family, RU by a real tap on the language
   chip, audio unlocked by a real tap. Tinnik comes back for a rematch: the first meeting shows his RU name card, the first
   approach plays the entrance roar, and his phase-1 music (existing A3 track boss_tinnik_music_1, through a3-music
   BossMusic) reaches the audio engine; walking 60 m away stops it.
   Shot: docs/shots/b1-boss-encounter-<TF_TAG>-956x440.png (TF_TAG=before|after; before = main without K11). */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const T = { x: 255, z: -195 }; // Tinnik's arena (data/arenas.json)
const TAG = process.env.TF_TAG ?? 'after';

test('K11: meeting Tinnik shows his name card, he roars, and his boss music plays until we walk away', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    st.familyMode = true;
    st.parental.hardcoreUnlocked = false;
    st.timeOfDay = 0.5;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
  });
  // RU by a real tap on the language chip; the same real tap unlocks audio (pointerdown)
  if ((await page.locator('[data-act="lang"]').textContent())?.trim() === 'EN') await tap(cdp, await centerOf(page, '[data-act="lang"]'));
  await page.waitForTimeout(300);
  // the hero 60 m west of the arena (out of reach), then the rematch spawn and a walk-in to 18 m
  await page.evaluate(([x, z]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    (st.combat.arenas ??= {}).boss_tinnik = { wins: 1, doneAt: -1e9 };
    const p = st.player.position;
    p.x = x - 12;
    p.z = z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
  }, [T.x, T.z]);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 30_000 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const p = st.player.position;
    const d = Math.PI / 2 + 0.6; // side-on, as in the OD-2b shots
    p.x = b.x - Math.sin(d) * 16;
    p.z = b.z - Math.cos(d) * 16;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.3 });
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `docs/shots/b1-boss-encounter-${TAG}-956x440.png` });
  if (TAG === 'before') {
    await browser.close();
    return;
  }
  const card = await page.evaluate(() => ({ ...(window as any).__tfB1.encounter, banner: document.getElementById('b1DungeonBanner')?.textContent ?? '' }));
  console.log('K11 card', JSON.stringify(card));
  expect(card.banner).toContain('Тинник');
  expect(card.banner).toContain('успокой');
  // entrance roar on his first approach
  await page.waitForFunction(() => (window as any).__tfB1.encounter.roars >= 1, null, { timeout: 20_000 });
  // boss music: the decision, then the real track in the audio engine (prepared in a worker, may take a few seconds)
  await page.waitForFunction(() => (window as any).__tfB1.encounter.music === 'boss_tinnik:1', null, { timeout: 10_000 });
  const played = await page
    .waitForFunction(
      async () => {
        const { audioEngine } = await import('/src/audio/engine.ts');
        return (audioEngine as any).log.includes('boss_tinnik_music_1');
      },
      null,
      { timeout: 30_000, polling: 250 },
    )
    .then(() => true, () => false);
  console.log('K11 boss music in the engine log:', played);
  expect(played).toBe(true);
  // walk 60 m away: the music stops
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const p = st.player.position;
    p.x = b.x - 60;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  await page.waitForFunction(() => (window as any).__tfB1.encounter.music === '', null, { timeout: 10_000 });
  await browser.close();
});
