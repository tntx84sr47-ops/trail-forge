/**
 * LEAD (GROK queue G1, COMBAT bug note 2026-12-06): a Q1 scene card opened between the finger reaching Fire and the tap,
 * so the tap landed on the card's Skip — the shot was lost and the story skipped at once. A new card now waits while
 * the player aims or holds Fire, and opens HOLD_GRACE_MS (0.7 s) after release. A card already on screen stays.
 */
import { expect, test } from '@playwright/test';
import { launch } from './helpers/touch';

type W = { __tf: { state: { player: { aiming: boolean }; quests: { scenes: string[] } } } };

test('G1: a scene card waits while Fire is held / the player aims, then opens after release', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.waitForFunction(() => !!(window as unknown as W).__tf?.state?.quests, null, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click()); // a card also waits while the first-play tutorial hint is up (own test below)
  const visible = () => page.evaluate(() => !(document.getElementById('q1-scene') as HTMLElement).hidden);
  // any scene the client knows; the first queued one is shown as a card
  const queue = () =>
    page.evaluate(() => {
      const s = (window as unknown as W).__tf.state;
      s.quests.scenes.unshift('cast_sign_start');
    });

  // 1) Fire held (the button carries .on while a finger is down)
  await page.evaluate(() => {
    const f = document.querySelector('[data-btn="fire"]') ?? document.body.appendChild(Object.assign(document.createElement('button'), { hidden: true }));
    f.setAttribute('data-btn', 'fire');
    f.classList.add('on');
  });
  await queue();
  await page.waitForTimeout(1200);
  expect(await visible()).toBe(false);
  await page.evaluate(() => document.querySelector('[data-btn="fire"]')!.classList.remove('on'));
  await page.waitForTimeout(300);
  expect(await visible()).toBe(false); // still inside the release grace
  await expect.poll(visible, { timeout: 4000 }).toBe(true);
  await page.screenshot({ path: 'docs/shots/lead-g1-card-after-release-956x440.png' });

  // 2) a visible card stays when aiming starts; a NEW card waits while aiming
  const keepAim = await page.evaluateHandle(() => setInterval(() => ((window as unknown as W).__tf.state.player.aiming = true), 16));
  await page.waitForTimeout(500);
  expect(await visible()).toBe(true);
  await page.evaluate(() => {
    const s = (window as unknown as W).__tf.state;
    s.quests.scenes.length = 0;
  });
  await page.waitForTimeout(3000); // past SENT_HOLD_MS so the old card is gone
  expect(await visible()).toBe(false);
  await queue();
  await page.waitForTimeout(1200);
  expect(await visible()).toBe(false);
  await page.evaluate((h) => {
    clearInterval(h as unknown as number);
    (window as unknown as W).__tf.state.player.aiming = false;
  }, keepAim);
  await expect.poll(visible, { timeout: 4000 }).toBe(true);
  await browser.close();
});

test('G1: the O1 story card also waits while Fire is held', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.waitForFunction(() => !!(window as unknown as W).__tf?.state?.quests, null, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click()); // cards also wait for the first-play tutorial hint
  const shown = () => page.evaluate(() => !(document.getElementById('storyCard') as HTMLElement).hidden);
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { state: any; command: (c: unknown) => void } }).__tf;
    const s = tf.state;
    s.quests.scenes.length = 0;
    s.story.chapter = Math.max(1, s.story.chapter);
    s.story.card = null;
    const m = s.story.sites.marta;
    s.player.position.x = m.x + 1.2;
    s.player.position.z = m.z + 1.2;
    const f = document.querySelector('[data-btn="fire"]') ?? document.body.appendChild(Object.assign(document.createElement('button'), { hidden: true }));
    f.setAttribute('data-btn', 'fire');
    f.classList.add('on');
  });
  await page.waitForTimeout(800);
  await page.evaluate(() => (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'action' }));
  await expect.poll(() => page.evaluate(() => !!(window as unknown as { __tf: { state: any } }).__tf.state.story.card), { timeout: 4000 }).toBe(true);
  await page.waitForTimeout(1000);
  expect(await shown()).toBe(false);
  await page.evaluate(() => document.querySelector('[data-btn="fire"]')!.classList.remove('on'));
  await expect.poll(shown, { timeout: 4000 }).toBe(true);
  await page.screenshot({ path: 'docs/shots/lead-g1-o1-card-after-release-956x440.png' });
  await browser.close();
});

test('cards: a toast never covers an open story card (956x440)', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.waitForFunction(() => !!(window as unknown as W).__tf?.state?.quests, null, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click()); // cards also wait for the first-play tutorial hint
  await page.evaluate(() => {
    const s = (window as unknown as { __tf: { state: any } }).__tf.state;
    s.quests.scenes.length = 0;
    s.story.chapter = Math.max(1, s.story.chapter);
    s.story.card = null;
    const m = s.story.sites.marta;
    s.player.position.x = m.x + 1.2;
    s.player.position.z = m.z + 1.2;
  });
  await page.waitForTimeout(800);
  await page.evaluate(() => (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'action' }));
  await expect.poll(() => page.evaluate(() => !(document.getElementById('storyCard') as HTMLElement).hidden), { timeout: 4000 }).toBe(true);
  await page.evaluate(() => {
    const st = document.getElementById('toastStack')!;
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = 'Village market: Menu → Market';
    st.appendChild(el);
  });
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const a = document.querySelector('#toastStack .toast-item')!.getBoundingClientRect();
    const text = document.querySelector('#storyCard .sc-text')!.getBoundingClientRect();
    return { toastBottom: a.bottom, toastTop: a.top, textTop: text.top };
  });
  console.log('toast vs card text', JSON.stringify(r));
  expect(r.toastBottom).toBeLessThanOrEqual(r.textTop);
  expect(r.toastTop).toBeGreaterThan(40); // below the top bar / tutorial pill
  await page.screenshot({ path: 'docs/shots/lead-toast-above-card-956x440.png' });
  await browser.close();
});

test('a scene card waits while the first-play tutorial hint is on screen, then opens', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.waitForFunction(() => !!(window as unknown as W).__tf?.state?.quests, null, { timeout: 60_000 });
  await page.waitForTimeout(1000);
  await page.evaluate(() => (window as unknown as W).__tf.state.quests.scenes.unshift('cast_sign_start'));
  await page.waitForTimeout(1500);
  const tut = await page.evaluate(() => { const t = document.getElementById('tutorial') as HTMLElement; return !t.hidden && getComputedStyle(t).display !== 'none'; });
  const card = () => page.evaluate(() => !(document.getElementById('q1-scene') as HTMLElement).hidden);
  expect(tut).toBe(true);
  expect(await card()).toBe(false); // the swipe the tutorial asks for would have hit the card
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
  await expect.poll(card, { timeout: 8000 }).toBe(true);
  await browser.close();
});
