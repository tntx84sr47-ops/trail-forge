import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

const W = 844;

test('H10: no goal/emote icons over companions or villagers; name tag, edge arrows with distance, real-player triangles only, tap tooltips, legend', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(undefined, '?gpu=1');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
  });

  const place = (fwd: number, who: 'jacqueline' | 'adam', yawOffset = 0) =>
    page.evaluate(
      ([f, w, yo]) => {
        const tf = (window as any).__tf;
        const s = tf.state;
        const p = s.player.position;
        const yaw = s.player.yaw + (yo as number);
        const c = w === 'jacqueline' ? s.companions.jacqueline : s.companion;
        c.x = p.x + Math.sin(yaw) * (f as number);
        c.z = p.z + Math.cos(yaw) * (f as number);
        c.y = tf.game.heightAt(c.x, c.z);
        c.tx = c.x;
        c.tz = c.z;
      },
      [fwd, who, yawOffset] as const,
    );

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.goVillageCenter('lakeside');
    tf.command({ type: 'look', yaw: 0.6, pitch: -0.1 });
    tf.cameraBasis();
  });
  await page.waitForTimeout(800);

  // villagers: no goal icons, no triangles, no clouds other than the hero's
  const clutter = () =>
    page.evaluate(() => ({
      goalOnly: document.querySelectorAll('.goal-only').length,
      otherClouds: document.querySelectorAll('.thought-cloud.other').length,
      npcTri: document.querySelectorAll('.presence-tri.npc, .presence-tri.adam').length,
      badge: document.querySelectorAll('.presence-badge').length,
    }));
  expect(await clutter()).toEqual({ goalOnly: 0, otherClouds: 0, npcTri: 0, badge: 0 });

  // Jacqueline (AI) ahead, 8 m: name + role badge, nothing else
  await page.evaluate(() => {
    const s = (window as any).__tf.state;
    s.companions.jacqueline.controller = 'ai';
    s.companions.jacqueline.mode = 'wait';
    s.companion.carried = false;
  });
  await place(8, 'jacqueline');
  await place(6, 'adam', 0.15);
  await page.waitForSelector('.wtag[data-who="jacqueline"]', { timeout: 20_000 });
  const label = await page.locator('.wtag[data-who="jacqueline"]').innerText();
  expect(label).toMatch(/Jacqueline · companion/);
  expect(await page.locator('.wtag[data-who="adam"]').innerText()).toMatch(/Adam · toddler/);
  expect(await clutter()).toEqual({ goalOnly: 0, otherClouds: 0, npcTri: 0, badge: 0 });
  await page.screenshot({ path: 'docs/shots/H10-name-tag-land.png' });

  // 29 m still shows the tag when on screen
  await place(29, 'jacqueline');
  await page.waitForSelector('.wtag[data-who="jacqueline"]', { timeout: 20_000 });

  // behind the camera, 24 m: edge arrow with name and distance, at the screen edge
  await place(-24, 'jacqueline');
  await page.waitForSelector('.edge-tag[data-who="jacqueline"]', { timeout: 20_000 });
  const edge = await page.evaluate(() => {
    const el = document.querySelector('.edge-tag[data-who="jacqueline"]') as HTMLElement;
    const r = el.getBoundingClientRect();
    return { text: el.textContent!, left: r.left, right: r.right, top: r.top, bottom: r.bottom, h: innerHeight };
  });
  expect(edge.text).toMatch(/[←→↑↓↖↗↙↘]/);
  expect(edge.text).toMatch(/Jacqueline/);
  const km = Number(edge.text.match(/(\d+) m/)![1]);
  expect(km).toBeGreaterThan(15);
  expect(km).toBeLessThan(30);
  expect(edge.left <= 14 || edge.right >= W - 14, 'edge tag hugs a side of the screen').toBe(true);
  expect(edge.top).toBeGreaterThan(50);
  expect(edge.bottom).toBeLessThan(edge.h);
  expect(await page.locator('.wtag[data-who="jacqueline"]').count(), 'no fixed-point icon').toBe(0);
  await page.screenshot({ path: 'docs/shots/H10-edge-arrow-land.png' });

  // real touch on the arrow shows what it means
  await tap(cdp, await centerOf(page, '.edge-tag[data-who="jacqueline"]'));
  await page.waitForSelector('#iconTip:not([hidden])');
  expect(await page.locator('#iconTip').innerText()).toMatch(/AI companion/);

  // real player: triangle only (green online / grey offline), tap explains it
  await page.evaluate(() => {
    const j = (window as any).__tf.state.companions.jacqueline;
    j.controller = 'player';
    j.online = true;
  });
  await place(8, 'jacqueline');
  await page.waitForSelector('.presence-tri.jac.online[data-who="jacqueline"]', { timeout: 20_000 });
  expect(await page.locator('.wtag[data-who="jacqueline"]').count()).toBe(0);
  const tri = await page.evaluate(() => getComputedStyle(document.querySelector('.presence-tri.jac.online')!).borderBottomColor);
  expect(tri).toBe('rgb(61, 207, 122)');
  await tap(cdp, await centerOf(page, '.presence-tri.jac.online'));
  await page.waitForFunction(() => /real player/i.test(document.getElementById('iconTip')!.textContent || '') && !document.getElementById('iconTip')!.hidden);
  await page.evaluate(() => {
    (window as any).__tf.state.companions.jacqueline.online = false;
  });
  await page.waitForSelector('.presence-tri.jac.offline', { timeout: 20_000 });
  expect(await page.locator('.presence-tri.npc, .presence-tri.adam').count()).toBe(0);

  // "How to play" has the legend (real taps)
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'pause' }));
  await page.waitForSelector('[data-m="help"]');
  await page.evaluate(() => document.querySelector('[data-m="help"]')!.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await tap(cdp, await centerOf(page, '[data-m="help"]'));
  await page.waitForSelector('#helpBox:not([hidden]) .legend');
  expect(await page.locator('#helpBox .lg-row').count()).toBeGreaterThanOrEqual(6);
  await page.evaluate(() => document.querySelector('#helpBox .legend')!.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/H10-legend-land.png' });
  await browser.close();
});

test('H11: world markers only for a real goal (quest village / pinned craft resource), with meters and direction', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(undefined, '?gpu=1');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    tf.state.companions.jacqueline.controller = 'ai';
  });
  const markers = () =>
    page.evaluate(() => ({
      pins: document.querySelectorAll('.goal-marker').length,
      edges: document.querySelectorAll('.edge-tag.goal').length,
      texts: [...document.querySelectorAll('.goal-marker, .edge-tag.goal')].map((e) => (e as HTMLElement).innerText.replace(/\s+/g, ' ')),
    }));

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.goVillageCenter('lakeside');
    tf.state.inventory.length = 0;
  });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => ({ q: (window as any).__tf.state.activeQuest, g: (window as any).__tf.state.craftGoalId }))).toEqual({ q: null, g: null });
  const none = await markers();
  expect(none.pins + none.edges, 'no goal -> no markers').toBe(0);

  // accept a village quest through the dialog UI with real taps
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const adult = tf.state.npcs.find((n: any) => n.role !== 'child' && n.villageId === 'lakeside');
    tf.state.player.position.x = adult.x + 1;
    tf.state.player.position.z = adult.z + 1;
    tf.command({ type: 'dialogOpen', npcId: adult.id });
  });
  await page.waitForSelector('[data-dt="quests"]');
  await tap(cdp, await centerOf(page, '[data-dt="quests"]'));
  await page.waitForSelector('[data-qa="1"]');
  await tap(cdp, await centerOf(page, '[data-qa="1"]'));
  await page.waitForFunction(() => !!(window as any).__tf.state.activeQuest);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  // walk away from the village so the marker is far
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const v = tf.state.villages.find((x: any) => x.id === 'lakeside');
    tf.state.player.position.x = v.center.x + 60;
    tf.state.player.position.z = v.center.z;
    tf.state.player.position.y = tf.game.heightAt(tf.state.player.position.x, tf.state.player.position.z) + 1;
    tf.command({ type: 'look', yaw: Math.atan2(v.center.x - tf.state.player.position.x, 0), pitch: -0.05 });
    tf.cameraBasis();
  });
  await page.waitForSelector('.goal-marker[data-kind="quest"]', { timeout: 20_000 });
  const m1 = await markers();
  expect(m1.texts.join(' ')).toMatch(/\d+ m/);
  expect(m1.texts.join(' ')).toMatch(/[▲▼]/);
  await page.screenshot({ path: 'docs/shots/H11-quest-marker-land.png' });

  // turn away: edge arrow with meters instead of a pin
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'look', yaw: tf.state.player.yaw + Math.PI, pitch: -0.05 });
    tf.cameraBasis();
  });
  await page.waitForSelector('.edge-tag.goal', { timeout: 20_000 });
  const m2 = await markers();
  expect(m2.texts.join(' ')).toMatch(/[←→↑↓↖↗↙↘].*\d+ m|\d+ m [←→↑↓↖↗↙↘]/);
  expect(m2.pins).toBe(0);

  // delivering/abandoning the quest clears the marker
  await page.evaluate(() => {
    (window as any).__tf.state.activeQuest = null;
  });
  await page.waitForTimeout(800);
  const m3 = await markers();
  expect(m3.pins + m3.edges).toBe(0);

  // pinned craft goal -> marker on the nearest node that yields the missing item
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.goCamp();
    tf.state.inventory.length = 0;
  });
  await page.waitForTimeout(800);
  expect((await markers()).pins + (await markers()).edges).toBe(0);
  await page.waitForSelector('[data-cycle-goal]');
  await tap(cdp, await centerOf(page, '[data-cycle-goal]'));
  await page.waitForFunction(() => !!(window as any).__tf.state.craftGoalId);
  await page.waitForSelector('.goal-marker[data-kind="resource"], .edge-tag.goal', { timeout: 20_000 });
  const m4 = await markers();
  expect(m4.texts.join(' ')).toMatch(/\d+ m/);
  await page.screenshot({ path: 'docs/shots/H11-resource-marker-land.png' });
  await browser.close();
});
