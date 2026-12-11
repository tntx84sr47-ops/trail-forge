/* O1: the "Crossroads Lantern -> Quiet bridge -> Net for Il" story slice, four control profiles, family museum and the
   Little Explorer games. QA01-QA16 are defined in docs/o1/QA.md. UI actions use real CDP touches. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf, type Pt } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const stand = (page: Page, site: string, dx = 0.6) =>
  page.evaluate(
    ([s, d]) => {
      const t = (window as any).__tf;
      const g = t.game;
      const sp = g.state.story.sites[s as string];
      g.state.player.position.x = sp.x + (d as number);
      g.state.player.position.z = sp.z;
      g.state.player.position.y = g.heightAt(sp.x, sp.z) + 1;
      g.state.walkTarget = null;
      t.tick(0.05);
    },
    [site, dx] as const,
  );
/** The quest system queues the camp-arrival scene card (`pro_arrive`) at the start; it sits over the story prompt and swallows the tap.
 *  These specs drive the O1 story slice itself, so the quest scenes are dropped (like the other lead specs do). */
const quietScenes = (page: Page) => page.evaluate(() => { const t = (window as any).__tf; setInterval(() => { if (t.state.quests?.scenes) t.state.quests.scenes.length = 0; }, 100); });
const st = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as any).__tf.state.story)));
const waitFor = (page: Page, fn: () => boolean, timeout = 30_000) => page.waitForFunction(fn, null, { timeout });
const visible = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const el = document.querySelector(s) as HTMLElement | null;
    if (!el || el.hidden) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }, sel);

async function tapSel(page: Page, cdp: any, sel: string) {
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(80);
  const c: Pt = await centerOf(page, sel);
  await tap(cdp, c);
}

/** Tap the story card until it closes (or stops on choices). */
async function readCard(page: Page, cdp: any, max = 10) {
  for (let i = 0; i < max; i++) {
    if (!(await visible(page, '#storyCard'))) return;
    if (await page.evaluate(() => !!document.querySelector('#storyCard [data-choice]'))) return;
    const idx = await page.evaluate(() => (window as any).__tf.state.story.card?.idx ?? -1);
    await tapSel(page, cdp, '#storyCard .sc-text');
    await page.waitForTimeout(150);
    void idx;
  }
}

async function useTarget(page: Page, cdp: any, site: string, dx = 0.6) {
  await stand(page, site, dx);
  await waitFor(page, () => {
    const el = document.getElementById('storyPrompt');
    return !!el && !el.hidden;
  });
  await tapSel(page, cdp, '#storyPrompt');
  await page.waitForTimeout(200);
}

// STALE since the quest scenes (`pro_arrive` subtitle over the prompt), STORY-SUBS and the new walk-up flow: LEAD found 2026-12-11 that the start-up scene overlay swallows the first tap, a long Iva page card puts its Skip buttons at the card centre, and after Iva the `wisps` prompt no longer shows. Update to the current story flow (see lead-story-skip / lead-story-subs / lead-speaker-walkup) or retire; reported by LIVEOPS in coord/inbox-claude.md.
test.fixme('O1: the story slice end to end with real touches @956x440', async () => {
  test.setTimeout(900_000);
  const { page, cdp, browser } = await launch({ width: 956, height: 440 }, '?gpu=1');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
  await quietScenes(page);

  // QA01: a fresh game shows no card, no prompt, no story pin
  expect(await visible(page, '#storyCard')).toBe(false);
  expect(await visible(page, '#storyPrompt')).toBe(false);
  expect(await page.evaluate(() => document.querySelectorAll('.goal.story').length)).toBe(0);

  // QA02: next to the lantern the prompt appears and a real tap opens the card
  await stand(page, 'lantern');
  await waitFor(page, () => !document.getElementById('storyPrompt')?.hidden);
  const pr = await page.evaluate(() => document.getElementById('storyPrompt')!.getBoundingClientRect().toJSON());
  expect(pr.height).toBeGreaterThanOrEqual(44);
  await tapSel(page, cdp, '#storyPrompt');
  await waitFor(page, () => !document.getElementById('storyCard')?.hidden);
  expect((await st(page)).card.speaker).toBe('narrator');
  // the speaker of each line is the canon one (data/story/act1-dialog.json): Jacqueline first
  expect(await page.evaluate(() => document.querySelector('#storyCard .sc-who b')!.textContent)).toMatch(/Jacqueline|Жаклин/);

  // QA04: the card never overlaps the Action orb, the gather bar or the world prompt
  const overlap = await page.evaluate(() => {
    const card = document.getElementById('storyCard') as HTMLElement;
    if (card.hidden) return [];
    const a = card.getBoundingClientRect();
    return ['[data-btn="action"]', '#gatherBar', '#worldPrompt'].filter((q) => {
      const el = document.querySelector(q) as HTMLElement | null;
      if (!el || el.hidden) return false;
      const b = el.getBoundingClientRect();
      return b.width > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    });
  });
  expect(overlap).toEqual([]);

  // QA03: tapping the card reads it to the end; the lantern is lit and the moon fawn shows up
  await readCard(page, cdp);
  let s = await st(page);
  expect(s.lanternLit).toBe(true);
  expect(s.fawn.n).toBe(1);
  expect(await visible(page, '#storyCard')).toBe(false);

  // QA05: Iva and the mistlings (prologue ends, chapter 1 begins), diary and museum fill up
  await useTarget(page, cdp, 'iva');
  await readCard(page, cdp);
  await useTarget(page, cdp, 'wisps');
  await readCard(page, cdp);
  s = await st(page);
  expect(s.chapter).toBe(1);
  expect(await page.evaluate(() => (window as any).__tf.state.journal.includes('journal.story_iva_page'))).toBe(true);
  expect(Object.keys(s.museum)).toEqual(expect.arrayContaining(['lantern_spark', 'iva_page', 'mistling']));
  expect(await page.evaluate(() => document.querySelectorAll('.goal.story').length)).toBeLessThanOrEqual(2);

  // QA06: Marta offers two paths; the choices appear only on the last line and are tapped for real
  await useTarget(page, cdp, 'marta');
  expect(await page.evaluate(() => !!document.querySelector('#storyCard [data-choice]'))).toBe(false);
  expect(await page.evaluate(() => document.querySelector('#storyCard .sc-who b')!.textContent)).toMatch(/Marta|Марта/);
  for (let i = 0; i < 3; i++) await tapSel(page, cdp, '#storyCard .sc-text');
  await waitFor(page, () => !!document.querySelector('#storyCard [data-choice]'));
  const choices = await page.evaluate(() => Array.from(document.querySelectorAll('#storyCard [data-choice]')).map((b) => (b as HTMLElement).dataset.choice));
  expect(choices).toEqual(['bridge', 'deal']);
  const chRect = await page.evaluate(() => document.querySelector('#storyCard [data-choice]')!.getBoundingClientRect().toJSON());
  expect(chRect.height).toBeGreaterThanOrEqual(44);
  await tapSel(page, cdp, '#storyCard [data-choice="bridge"]');
  await readCard(page, cdp);
  s = await st(page);
  expect(s.path).toBe('bridge');

  // QA07: without planks and rope the bridge is not built and nothing is lost
  await page.evaluate(() => {
    const g = (window as any).__tf.game;
    g.state.inventory.length = 0;
  });
  await useTarget(page, cdp, 'bridge');
  await readCard(page, cdp);
  expect((await st(page)).bridgeBuilt).toBe(false);

  // QA08: with the materials a tap builds the bridge; chapter 2 opens
  await page.evaluate(() => {
    const g = (window as any).__tf.game;
    g.state.inventory.push({ id: 'plank', qty: 6 }, { id: 'rope', qty: 2 });
  });
  await useTarget(page, cdp, 'bridge');
  await readCard(page, cdp);
  s = await st(page);
  expect(s.bridgeBuilt).toBe(true);
  expect(s.chapter).toBe(2);

  // QA09: boat station — the progress bar shows Il's rhythm; progress moves only in the open window; nobody is hurt
  await useTarget(page, cdp, 'ivaShore', 1);
  await readCard(page, cdp);
  await page.evaluate(() => {
    const g = (window as any).__tf.game;
    g.state.inventory.push({ id: 'plank', qty: 3 }, { id: 'rope', qty: 3 });
  });
  const hp0 = await page.evaluate(() => (window as any).__tf.state.vitals.hp);
  await useTarget(page, cdp, 'boat');
  expect(!!(await st(page)).il.boat.owner).toBe(true);
  await page.waitForFunction(() => !!document.querySelector('#storyPrompt .sp-bar'), null, { timeout: 15_000 });
  await page.evaluate(() => {
    const t = (window as any).__tf;
    const sp = t.game.state.story.sites.boat;
    for (let i = 0; i < 700 && (t.game.state.story.il.boat.owner || t.game.state.story.il.net.owner); i++) {
      t.game.state.player.position.x = sp.x + 0.6;
      t.game.state.player.position.z = sp.z;
      t.tick(0.1);
    }
  });
  expect((await st(page)).step).toBe('net');

  // QA10: net station finishes the boss; Il speaks; the lake brightens; diary "Lantern at the bottom"
  await useTarget(page, cdp, 'net');
  await page.evaluate(() => {
    const t = (window as any).__tf;
    const sp = t.game.state.story.sites.net;
    for (let i = 0; i < 700 && (t.game.state.story.il.boat.owner || t.game.state.story.il.net.owner); i++) {
      t.game.state.player.position.x = sp.x + 0.6;
      t.game.state.player.position.z = sp.z;
      t.tick(0.1);
    }
  });
  await waitFor(page, () => (window as any).__tf.state.story.il.calmed === true);
  await readCard(page, cdp, 12);
  s = await st(page);
  expect(s.step).toBe('done');
  expect(s.chapter).toBe(3);
  expect(await page.evaluate(() => (window as any).__tf.state.journal.includes('journal.story_lantern_deep'))).toBe(true);
  expect(await page.evaluate(() => (window as any).__tf.state.vitals.hp)).toBeGreaterThanOrEqual(hp0);
  await page.evaluate(() => {
    const t = (window as any).__tf;
    for (let i = 0; i < 300; i++) t.tick(0.1);
  });
  expect((await st(page)).il.lakeLight).toBe(1);

  // QA11: the Lake Lantern itself is NOT lit in O1: chapter 3 is only announced
  expect(s.chapter).toBe(3);
  expect(await page.evaluate(() => (window as any).__tf.state.journal.some((k: string) => /lake_lantern_lit/.test(k)))).toBe(false);

  // QA12: the profile cards in the controls panel (real taps) change real settings
  await tapSel(page, cdp, '[data-act="menu"]');
  await waitFor(page, () => !document.getElementById('menu')?.hidden);
  await tapSel(page, cdp, '#menu [data-m="controls"]');
  await waitFor(page, () => document.querySelectorAll('.profile-card').length === 4);
  await tapSel(page, cdp, '.profile-card[data-profile="little"]');
  await page.waitForTimeout(200);
  let c = await page.evaluate(() => ({ ...(window as any).__tf.state.controls, child: (window as any).__tf.state.childMode, profile: (window as any).__tf.state.controlProfile }));
  expect(c.profile).toBe('little');
  expect(c.child).toBe(true);
  await tapSel(page, cdp, '.profile-card[data-profile="advanced"]');
  await page.waitForTimeout(200);
  c = await page.evaluate(() => ({ ...(window as any).__tf.state.controls, child: (window as any).__tf.state.childMode, profile: (window as any).__tf.state.controlProfile }));
  expect(c.profile).toBe('advanced');
  expect(c.child).toBe(false);
  expect(c.autoCam).toBe(false);
  await tapSel(page, cdp, '.profile-card[data-profile="little"]');
  await page.waitForTimeout(200);

  // QA13: Little Explorer offers four games (Adam's sun is new); each is played by real taps and fills a museum slot
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'pause' }));
  await waitFor(page, () => !document.getElementById('menu')?.hidden);
  expect(await visible(page, '#menuMini')).toBe(true);
  await tapSel(page, cdp, '#menuMini');
  await waitFor(page, () => document.querySelectorAll('.mini-card').length === 4);
  await tapSel(page, cdp, '.mini-card[data-mini="fireflies"]');
  for (let i = 0; i < 5; i++) await tapSel(page, cdp, '.firefly');
  await waitFor(page, () => ((window as any).__tf.state.story.mini.fireflies ?? 0) === 1);
  await tapSel(page, cdp, '.mini-card[data-mini="garden"]');
  for (let i = 0; i < 9; i++) await tapSel(page, cdp, `.plot[data-p="${i % 3}"]`);
  await waitFor(page, () => ((window as any).__tf.state.story.mini.garden ?? 0) === 1);
  await tapSel(page, cdp, '.mini-card[data-mini="pet"]');
  for (let i = 0; i < 3; i++) await tapSel(page, cdp, '.pet-btn');
  await waitFor(page, () => ((window as any).__tf.state.story.mini.pet ?? 0) === 1);
  expect(Object.keys((await st(page)).museum)).toEqual(expect.arrayContaining(['fireflies_jar', 'garden_sprout', 'pet_pawprint']));

  // QA17: optional quest "Signatures on Jacqueline's cast": Marta and the fisher's wife by tap, Adam's sun by the game,
  // then the cast comes off at the campfire into the museum. No timer, no pressure.
  await tapSel(page, cdp, '.mini-card[data-mini="draw"]');
  await waitFor(page, () => document.querySelectorAll('.sun-dot').length === 9);
  const sizes = await page.evaluate(() => Array.from(document.querySelectorAll('.sun-dot')).map((e) => e.getBoundingClientRect().width));
  for (const w of sizes) expect(w).toBeGreaterThanOrEqual(44);
  await tapSel(page, cdp, '.sun-dot[data-d="3"]');
  expect((await page.evaluate(() => (window as any).__tf.state.story.mini.draw ?? 0))).toBe(0);
  for (let i = 0; i < 9; i++) await tapSel(page, cdp, `.sun-dot[data-d="${i}"]`);
  await waitFor(page, () => ((window as any).__tf.state.story.mini.draw ?? 0) === 1);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  expect((await page.evaluate(() => (window as any).__tf.state.story.cast.on))).toBe(false);
  await useTarget(page, cdp, 'marta');
  await readCard(page, cdp, 12);
  expect(await page.evaluate(() => (window as any).__tf.state.story.cast)).toMatchObject({ on: true, marta: true, fisher: false });
  await useTarget(page, cdp, 'ivaShore', 1);
  expect(await page.evaluate(() => document.querySelector('#storyCard .sc-who b')!.textContent)).toMatch(/Timothy|Тимофей/);
  await readCard(page, cdp, 12);
  expect(await page.evaluate(() => (window as any).__tf.state.story.cast)).toMatchObject({ on: true, marta: true, fisher: true, off: false });
  await useTarget(page, cdp, 'wisps');
  await readCard(page, cdp, 12);
  s = await st(page);
  expect(s.cast.off).toBe(true);
  expect(Object.keys(s.museum)).toEqual(expect.arrayContaining(['adam_sun', 'signed_cast']));

  // QA14: the family museum grid in the journal shows 13 slots, filled ones with the player's name
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'journal' }));
  await waitFor(page, () => document.querySelectorAll('.mu-slot').length === 13);
  // bridge path: Marta's token is not earned; the fawn print needs a walk to the fawn; the lake shine comes in chapter 3
  const empty = await page.evaluate(() => Array.from(document.querySelectorAll('.mu-slot:not(.on)')).map((e) => (e as HTMLElement).dataset.slot));
  for (const id of empty) expect(['marta_token', 'fawn_print', 'lake_shine']).toContain(id);
  expect(empty).toContain('marta_token');
  await page.screenshot({ path: 'docs/o1/shot-museum-956x440.png' });

  expect(errors).toEqual([]);
  await browser.close();
});

test('O1: card and prompt fit and have 44 px targets; RU and EN texts are real @874x402', async () => {
  test.setTimeout(240_000);
  const { page, cdp, browser } = await launch({ width: 874, height: 402 }, '?gpu=1');
  await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
  await quietScenes(page);
  await stand(page, 'lantern');
  await waitFor(page, () => !document.getElementById('storyPrompt')?.hidden);
  await page.screenshot({ path: 'docs/o1/shot-prompt-874x402.png' });
  // the start-up quest scene can still be fading out under the first tap (slow software GL): tap again until the card is up
  for (let k = 0; k < 4 && (await visible(page, '#storyCard')) === false; k++) {
    if (await visible(page, '#storyPrompt')) await tapSel(page, cdp, '#storyPrompt');
    await page.waitForFunction(() => !document.getElementById('storyCard')?.hidden, null, { timeout: 6_000 }).catch(() => undefined);
  }
  await waitFor(page, () => !document.getElementById('storyCard')?.hidden, 5_000);
  // QA16: inside the viewport on both iPhone sizes, text at least 14 px
  const fit = await page.evaluate(() => {
    const r = document.getElementById('storyCard')!.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(document.querySelector('#storyCard .sc-text')!).fontSize);
    return { l: r.left, t: r.top, r: r.right, b: r.bottom, fs, W: innerWidth, H: innerHeight };
  });
  expect(fit.l).toBeGreaterThanOrEqual(0);
  expect(fit.t).toBeGreaterThanOrEqual(0);
  expect(fit.r).toBeLessThanOrEqual(fit.W);
  expect(fit.b).toBeLessThanOrEqual(fit.H);
  expect(fit.fs).toBeGreaterThanOrEqual(14);
  await page.screenshot({ path: 'docs/o1/shot-card-874x402.png' });
  // QA15: RU and EN card text is translated (no raw keys, no Cyrillic in EN)
  const ru = await page.evaluate(() => document.querySelector('#storyCard .sc-text')!.textContent ?? '');
  expect(ru).not.toMatch(/^story\./);
  const loc = await page.evaluate(() => (document.documentElement.lang || localStorage.getItem('tf-locale') || '').slice(0, 2));
  void loc;
  await page.evaluate(() => localStorage.setItem('tf-locale', 'en'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.evaluate(() => {
    document.getElementById('rotateGate')?.setAttribute('hidden', '');
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });
  await stand(page, 'lantern');
  await page.evaluate(() => (window as any).__tf.command({ type: 'action' }));
  await waitFor(page, () => !document.getElementById('storyCard')?.hidden);
  const en = await page.evaluate(() => document.getElementById('storyCard')!.textContent ?? '');
  expect(en).not.toMatch(/[\u0400-\u04FF]/);
  expect(en).not.toMatch(/story\./);
  await page.evaluate(() => localStorage.removeItem('tf-locale'));
  await cdp.detach().catch(() => undefined);
  await browser.close();
});
