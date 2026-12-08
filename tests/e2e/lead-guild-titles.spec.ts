import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** G-1: the Skills window names every profession rank (Novice … Grandmaster) and shows the headline title; RU and EN. */
for (const loc of ['en', 'ru'] as const) {
  test(`guild titles in the Skills window (${loc})`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 });
    await page.evaluate((loc) => { localStorage.setItem('tf.locale', loc); }, loc);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
    await page.evaluate(() => {
      const t = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (t.state.quests?.scenes) t.state.quests.scenes.length = 0;
      if (t.state.story) t.state.story.card = null;
      t.command({ type: 'setQuality', q: 'low' });
      (t.state.skills[t.state.player.id] as any).xp = { smith: 90, miner: 35, forager: 10 };
      t.command({ type: 'openPanel', panel: 'skills' });
    });
    await page.waitForSelector('[data-items-profs] .prof-card', { timeout: 20_000 });
    const got = await page.evaluate(() => ({
      titles: Object.fromEntries([...document.querySelectorAll('.prof-card')].map((c) => [(c as HTMLElement).dataset.prof, (c.querySelector('.prof-ttl') as HTMLElement)?.dataset.title])),
      head: (document.querySelector('.prof-head') as HTMLElement)?.dataset.headline,
      headText: document.querySelector('.prof-head')?.textContent ?? '',
    }));
    expect(got.titles).toMatchObject({ smith: 'expert', miner: 'journeyman', forager: 'apprentice', tailor: 'novice', woodcutter: 'novice' });
    expect(got.head).toBe('expert');
    expect(got.headText).toContain(loc === 'ru' ? 'Умелец' : 'Expert');
    await page.evaluate(() => document.querySelector('[data-items-profs]')?.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(400);
    await page.screenshot({ path: `docs/shots/lead-guild-titles-${loc}-956x440.png` });
    await browser.close();
  });
}
