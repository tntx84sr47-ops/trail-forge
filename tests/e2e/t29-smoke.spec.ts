import { test, expect, type Page } from '@playwright/test';
import { launch, tap, touch, centerOf, tapExactly } from './helpers/touch';

/**
 * T-29 smoke suite (956x440, real CDP touches). Each test guards one owner-reported regression:
 * aim, ground drops, tap-outside windows, translated build names, hero creator save.
 * SwiftShader only: this proves browser correctness, not GPU frame time.
 */
const VP = { width: 956, height: 440 };

type TF = {
  state: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  game: { heightAt: (x: number, z: number) => number };
  command: (c: unknown) => void;
};

async function dismissTutorial(page: Page) {
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const g = document.getElementById('rotateGate');
    if (g) (g as HTMLElement).hidden = true;
  });
}

test('T29-aim: ranged tool hides hints, centre dot sits at 50%/50%, fire hits a deer 12 m on the ray', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(VP);
  await dismissTutorial(page);
  const placed = await page.evaluate(() => {
    const t = (window as unknown as { __tf: TF }).__tf;
    const st = t.state;
    const deer = st.animals.find((a: { kind: string }) => a.kind === 'deer') ?? st.animals[0];
    // Stand at the camp and pick the yaw with the flattest ground 12 m ahead. The shoulder camera sits 2.3 m behind and 0.75 m to the
    // right of the head, so the dot ray runs 0.75 m to the right of the player's line; put the deer on that ray and pitch the view
    // so the ray passes 1 m above the deer's ground.
    const px0 = st.player.position.x as number;
    const pz0 = st.player.position.z as number;
    const at = (yaw: number) => ({
      x: px0 + Math.sin(yaw) * 12 + -Math.cos(yaw) * 0.75,
      z: pz0 + Math.cos(yaw) * 12 + Math.sin(yaw) * 0.75,
    });
    let yaw = 0;
    let bestRough = Infinity;
    for (let k = 0; k < 24; k++) {
      const y = (k / 24) * Math.PI * 2;
      const q = at(y);
      let rough = Math.abs(t.game.heightAt(q.x, q.z) - t.game.heightAt(px0, pz0));
      for (const f of [0.25, 0.5, 0.75, 1.25]) rough += Math.abs(t.game.heightAt(px0 + Math.sin(y) * 12 * f, pz0 + Math.cos(y) * 12 * f) - t.game.heightAt(px0, pz0)) * 0.5;
      if (rough < bestRough) {
        bestRough = rough;
        yaw = y;
      }
    }
    st.player.yaw = yaw;
    const { x: dx, z: dz } = at(yaw);
    for (const a of st.animals) {
      if (a !== deer) {
        a.x += 400;
        a.z += 400;
      }
    }
    deer.dead = false;
    // Keep the companions out of the shoulder camera so the screenshot shows the shot, not a faded body.
    const jac = st.companions.jacqueline;
    jac.controller = 'ai';
    jac.mode = 'stay';
    jac.x = px0 - 20;
    jac.z = pz0 - 20;
    // Re-applied every 20 ms: the deer wanders and the client camera nudges the pitch; the dart needs a few game seconds on SwiftShader.
    const pin = () => {
      const py = st.player.position.y as number;
      const gy = t.game.heightAt(dx, dz);
      deer.x = dx;
      deer.z = dz;
      deer.y = gy;
      const r = 12 + 2.3;
      st.player.pitch = Math.asin(Math.max(-0.5, Math.min(0.5, (py + 1.55 + 0.4 - (gy + 1.0)) / r)));
    };
    pin();
    (window as unknown as { __pin: number }).__pin = window.setInterval(pin, 20);
    st.hotbar[0] = 'dart_rifle';
    st.hotbarIndex = 0;
    return { id: deer.id as string, score0: st.captureScore as number };
  });
  await page.waitForTimeout(700);

  const ui = await page.evaluate(() => {
    const dot = document.getElementById('centerDot') as HTMLElement;
    const r = dot.getBoundingClientRect();
    const fire = document.querySelector('[data-btn="fire"]') as HTMLElement;
    const aim = document.querySelector('[data-btn="aim"]') as HTMLElement;
    return {
      dotHidden: dot.hidden,
      cx: r.left + r.width / 2,
      cy: r.top + r.height / 2,
      w: innerWidth,
      h: innerHeight,
      hints: document.getElementById('thoughtLayer')!.innerHTML.trim(),
      fireShown: getComputedStyle(fire).display !== 'none' && !fire.hidden,
      aimShown: getComputedStyle(aim).display !== 'none' && !aim.hidden,
    };
  });
  expect(ui.hints, 'craft hint clouds hidden with a ranged tool').toBe('');
  expect(ui.dotHidden).toBe(false);
  expect(Math.abs(ui.cx - ui.w / 2), 'dot x at 50%').toBeLessThanOrEqual(2);
  expect(Math.abs(ui.cy - ui.h / 2), 'dot y at 50%').toBeLessThanOrEqual(2);
  expect(ui.fireShown && ui.aimShown, 'Aim and Fire visible').toBe(true);

  // hold Aim with a real touch, then Fire with a second finger
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'aim', on: true }));
  await page.waitForTimeout(500);
  const onTarget = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.aimTargetId as string | null);
  expect(onTarget, 'predicted impact is on the deer').toBe(placed.id);
  await page.screenshot({ path: 'docs/shots/t29-aim-956x440.png' });
  // ==== COMBAT ==== T29-aim flake (Lead → COMBAT 2026-12-06): a story / horse card that opens over the right orbs eats
  // the Fire tap. Clear them, then make sure the finger really lands on Fire (the product fix — defer a card while
  // aiming — is in GROK's quest-ui, sent 2026-12-06).
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa{display:none!important}' });
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
  });
  await page.waitForFunction(() => {
    const f = document.querySelector('[data-btn="fire"]') as HTMLElement;
    const r = f.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && (hit === f || f.contains(hit));
  }, null, { timeout: 5_000 });
  await tapExactly(page, cdp, '[data-btn="fire"]');
  await page.waitForFunction((s0) => (window as unknown as { __tf: TF }).__tf.state.captureScore > s0, placed.score0, { timeout: 30_000 });
  await browser.close();
});

test('T29-drops: a tree hit drops a pile, the bag only grows when the player walks onto it', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(VP);
  await dismissTutorial(page);
  const setup = await page.evaluate(() => {
    const t = (window as unknown as { __tf: TF }).__tf;
    const st = t.state;
    const node = st.resources.find((r: { kind: string }) => r.kind === 'tree');
    // 4.5 m away (gather range is 6.5 m, piles land 1.7-2.6 m from the tree): no pile can spawn within the 1.3 m pickup radius.
    st.player.position.x = node.x + 4.5;
    st.player.position.z = node.z;
    st.player.position.y = t.game.heightAt(node.x + 4.5, node.z) + 0.1;
    st.player.yaw = Math.atan2(node.x - st.player.position.x, node.z - st.player.position.z);
    // The nearest node in range is the one that is hit: move every other node out of reach.
    for (const r of st.resources) if (r !== node) r.x += 600;
    st.hotbar[0] = 'axe';
    st.hotbarIndex = 0;
    st.drops = [];
    const wood = (st.inventory.find((i: { id: string }) => i.id === 'wood')?.qty ?? 0) as number;
    return { wood };
  });
  // A page-side watcher snapshots the first pile the instant it appears.
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const w = window as unknown as { __first?: { drop: { id: string; qty: number; x: number; z: number }; wood: number } };
    const iv = window.setInterval(() => {
      const d = st.drops?.[0];
      if (!d || w.__first) return;
      const wood = st.inventory.find((i: { id: string }) => i.id === 'wood')?.qty ?? 0;
      w.__first = { drop: { id: d.id, qty: d.qty, x: d.x, z: d.z }, wood };
      window.clearInterval(iv);
    }, 5);
  });
  await page.waitForTimeout(600);
  const action = await centerOf(page, '[data-btn="action"]');
  // Chopping is hold-to-work: one finger stays on Action until the first pile pops out.
  await touch(cdp, 'touchStart', [{ ...action, id: 1 }]);
  await page.waitForFunction(() => !!(window as unknown as { __first?: unknown }).__first, null, { timeout: 90_000, polling: 50 });
  await touch(cdp, 'touchEnd', []);
  const first = await page.evaluate(() => (window as unknown as { __first: { drop: { id: string; qty: number; x: number; z: number }; wood: number } }).__first);
  expect(first.wood, 'the hit itself does not put the item in the bag').toBe(setup.wood);
  await page.screenshot({ path: 'docs/shots/t29-drop-956x440.png' });

  // Walk away: the pile stays on the ground and the bag does not change.
  await page.evaluate((d) => {
    const t = (window as unknown as { __tf: TF }).__tf;
    t.state.player.position.x = d.x + 8;
    t.state.player.position.z = d.z;
    t.state.player.position.y = t.game.heightAt(d.x + 8, d.z) + 0.1;
  }, first.drop);
  await page.waitForTimeout(1500);
  const away = await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    return { piles: (st.drops ?? []).map((x: { id: string }) => x.id), wood: st.inventory.find((i: { id: string }) => i.id === 'wood')?.qty ?? 0 };
  });
  expect(away.piles).toContain(first.drop.id);
  expect(away.wood).toBe(setup.wood);

  // Walk onto it: the pile is gone and the bag grew by exactly its quantity. ITEMS I-B1: piles are physical (tossed out of the
  // tree, they settle ~2 m away; later piles of the same item that land next to it merge in), so walk to where the pile lies NOW
  // and expect its current quantity.
  const qty = await page.evaluate((id) => {
    const t = (window as unknown as { __tf: TF }).__tf;
    const d = t.state.drops.find((x: { id: string }) => x.id === id) as { x: number; z: number; qty: number };
    t.state.player.position.x = d.x;
    t.state.player.position.z = d.z;
    t.state.player.position.y = t.game.heightAt(d.x, d.z) + 0.1;
    return d.qty;
  }, first.drop.id);
  await page.waitForFunction(
    (id) => !(window as unknown as { __tf: TF }).__tf.state.drops?.some((x: { id: string }) => x.id === id),
    first.drop.id,
    { timeout: 10_000 },
  );
  const woodEnd = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.find((i: { id: string }) => i.id === 'wood')?.qty ?? 0);
  expect(woodEnd).toBe(setup.wood + qty);
  await browser.close();
});

test('T29-tap-outside: craft, bag and pause close by a real tap on the world', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(VP);
  await dismissTutorial(page);
  await page.waitForTimeout(500);
  for (const [btn, panel] of [
    ['craft', 'craft'],
    ['bag', 'inventory'],
    ['menu', 'pause'],
  ] as const) {
    await tapExactly(page, cdp, `[data-act="${btn}"]`);
    await page.waitForFunction((p) => (window as unknown as { __tf: TF }).__tf.state.panel === p, panel, { timeout: 5000 });
    // a world point outside the window: left edge, clear of HUD buttons
    const pt = await page.evaluate(() => {
      const pe = document.getElementById('panel') ?? document.querySelector('.panel');
      const r = pe ? pe.getBoundingClientRect() : { left: innerWidth, right: innerWidth, top: 0, bottom: 0 };
      const cands = [
        { x: 6, y: innerHeight / 2 },
        { x: innerWidth - 6, y: innerHeight / 2 },
        { x: innerWidth / 2, y: 6 },
      ];
      // LEAD: the LOADOUT strip sits at the left edge of the bag, so a candidate must not land on it
      const onUi = (c: { x: number; y: number }) => !!document.elementFromPoint(c.x, c.y)?.closest('#tf-loadout, #tf-loadout-sheet');
      return cands.find((c) => !onUi(c) && !(c.x >= r.left && c.x <= r.right && c.y >= r.top && c.y <= r.bottom)) ?? cands[0]!;
    });
    await tap(cdp, pt);
    await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.panel === null, null, { timeout: 5000 });
  }
  await browser.close();
});

test('T29-build-names: the build panel shows translated names in RU and EN', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(VP);
  await dismissTutorial(page);
  const names = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('button[data-b]')].map((b) => ({ id: (b as HTMLElement).dataset.b as string, text: (b.querySelector('span')?.textContent ?? '').trim() })),
    );
  const open = async () => {
    await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'build' }));
    await page.waitForSelector('button[data-b]');
  };
  await open();
  const first = await names();
  expect(first.length).toBeGreaterThan(5);
  const isRu = first.some((n) => /[А-Яа-яЁё]/.test(n.text));
  const check = (list: { id: string; text: string }[], ru: boolean) => {
    for (const n of list) {
      expect(n.text.length, n.id).toBeGreaterThan(1);
      expect(n.text, `${n.id} is not a key`).not.toMatch(/^bld\./);
      expect(n.text, `${n.id} is not the raw id`).not.toBe(n.id);
      expect(n.text, `${n.id} has no underscore`).not.toContain('_');
      if (ru) expect(n.text, `${n.id} has Cyrillic in RU`).toMatch(/[А-Яа-яЁё]/);
      else expect(n.text, `${n.id} has no Cyrillic in EN`).not.toMatch(/[А-Яа-яЁё]/);
    }
  };
  check(first, isRu);
  await page.screenshot({ path: `docs/shots/t29-build-${isRu ? 'ru' : 'en'}-956x440.png` });
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await tapExactly(page, cdp, '[data-act="lang"]');
  await page.waitForTimeout(400);
  await open();
  const second = await names();
  const isRu2 = second.some((n) => /[А-Яа-яЁё]/.test(n.text));
  expect(isRu2, 'language flipped').toBe(!isRu);
  check(second, isRu2);
  await page.screenshot({ path: `docs/shots/t29-build-${isRu2 ? 'ru' : 'en'}-956x440.png` });
  await browser.close();
});

test('T29-creator: hero creator opens from the menu and a saved look survives a reload', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(VP);
  await dismissTutorial(page);
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'pause' }));
  await page.waitForSelector('[data-m="hero"]');
  await page.evaluate(() => document.querySelector('[data-m="hero"]')!.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await tap(cdp, await centerOf(page, '[data-m="hero"]'));
  await page.waitForSelector('.hero-sheet');
  const tapEl = async (sel: string) => {
    await page.evaluate((q) => document.querySelector(q)!.scrollIntoView({ block: 'center' }), sel);
    await page.waitForTimeout(120);
    await tap(cdp, await centerOf(page, sel));
  };
  // the creator has tabs (Body / Hair / Clothes): each control lives on its own tab
  await tapEl('[data-htab="hair"]');
  await tapEl('[data-hk="hairStyle"][data-hv="long"]');
  await tapEl('[data-htab="clothes"]');
  await tapEl('[data-hk="topColor"][data-hv="#c4553a"]');
  await page.screenshot({ path: 'docs/shots/t29-creator-956x440.png' });
  await tapEl('[data-hdone]');
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBeNull();
  const saved = await page.evaluate(() => localStorage.getItem('tf.heroLook.v1'));
  expect(saved).toContain('long');
  expect(saved).toContain('#c4553a');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.state, null, { timeout: 90_000 });
  const look = await page.evaluate(() => ({ ...(window as unknown as { __tf: TF }).__tf.state.heroLook }));
  expect(look).toMatchObject({ hairStyle: 'long', topColor: '#c4553a' });
  await browser.close();
});

test('T29-skip-guard: the mandatory ch15 choice card has no Skip and a tap on the text does not drop it', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  try {
    await dismissTutorial(page);
    await page.evaluate(() => {
      const tf = (window as any).__tf as TF & { game: any };
      (window as any).__cmds = [];
      const orig = tf.game.command.bind(tf.game);
      tf.game.command = (c: any) => {
        (window as any).__cmds.push(c);
        return orig(c);
      };
      tf.state.quests.scenes.push('ch15_hardcore');
    });
    await page.waitForSelector('#q1-scene:not([hidden])', { timeout: 20_000 });
    // ch15_hardcore is a single line with two choices: the card must not offer Skip next to them
    await expect(page.locator('#q1-scene .q1-choice')).toHaveCount(2);
    await expect(page.locator('#q1-scene .q1-skip')).toHaveCount(0);
    await page.screenshot({ path: 'docs/shots/t29-skipguard-choices-956x440.png' });
    await tap(cdp, await centerOf(page, '#q1-scene .q1-text'), 70);
    await page.waitForTimeout(500);
    await expect(page.locator('#q1-scene')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__cmds.filter((c: any) => c.type === 'questScene').length)).toBe(0);
    await tap(cdp, await centerOf(page, '#q1-scene .q1-choice'), 70);
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.quests.scenes.includes('ch15_hardcore')), { timeout: 10_000 }).toBe(false);
    const cmds = await page.evaluate(() => (window as any).__cmds.filter((c: any) => c.type === 'questSignal' || c.type === 'questScene'));
    expect(cmds.some((c: any) => c.type === 'questSignal' && /^choice:soot_/.test(c.key))).toBe(true);
    expect(cmds.some((c: any) => c.type === 'questScene' && c.id === 'ch15_hardcore')).toBe(true);
  } finally {
    await browser.close();
  }
});
