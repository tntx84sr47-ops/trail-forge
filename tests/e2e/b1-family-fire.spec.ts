import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { launch, touch, centerOf, type Finger } from './helpers/touch';

/**
 * COMBAT part of the owner's G25–G32 ask ("COMBAT verifies real projectile / capture and Family safety"), 956x440, real
 * multi-touch only: finger 1 holds Aim, finger 2 taps Fire (no __tf.command for the action under test).
 *  1. Family + blowpipe: a real dart flies, the deer is alerted / calmed (capture hint), nobody loses health.
 *  2–3. Family + sling / axe: no Aim / Fire buttons at all; a fire command is refused with the Family-safe toast.
 *  4. Classic + sling: Aim / Fire appear (hud COMBAT hook), a real stone flies (projectile flag `sling`), the deer is
 *     scared and never captured (#111).
 * SwiftShader: browser correctness only, not an iPhone run.
 */
const VP = { width: 956, height: 440 };
const SAFE = [JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8'))['toast.family_safe'], JSON.parse(readFileSync('client/src/i18n/ru.json', 'utf8'))['toast.family_safe']] as string[];

/* eslint-disable @typescript-eslint/no-explicit-any */
type W = Window & { __tf: any; __tfB1: any; __toasts: string[]; __shots: { id: string; sling: boolean }[] };

async function setup(page: Page) {
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' }); // the prologue card would cover the shot
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const g = document.getElementById('rotateGate');
    if (g) (g as HTMLElement).hidden = true;
    const w = window as unknown as W;
    const t = w.__tf;
    const st = t.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const deer = st.animals.find((a: { kind: string }) => a.kind === 'deer') ?? st.animals[0];
    const px0 = st.player.position.x as number;
    const pz0 = st.player.position.z as number;
    const at = (yaw: number) => ({ x: px0 + Math.sin(yaw) * 12 + -Math.cos(yaw) * 0.75, z: pz0 + Math.cos(yaw) * 12 + Math.sin(yaw) * 0.75 });
    let yaw = 0;
    let best = Infinity;
    for (let k = 0; k < 24; k++) {
      const y = (k / 24) * Math.PI * 2;
      const q = at(y);
      let rough = Math.abs(t.game.heightAt(q.x, q.z) - t.game.heightAt(px0, pz0));
      for (const f of [0.25, 0.5, 0.75, 1.25]) rough += Math.abs(t.game.heightAt(px0 + Math.sin(y) * 12 * f, pz0 + Math.cos(y) * 12 * f) - t.game.heightAt(px0, pz0)) * 0.5;
      if (rough < best) {
        best = rough;
        yaw = y;
      }
    }
    st.player.yaw = yaw;
    const { x: dx, z: dz } = at(yaw);
    for (const a of st.animals) if (a !== deer) { a.x += 400; a.z += 400; }
    deer.dead = false;
    const jac = st.companions.jacqueline;
    jac.controller = 'ai';
    jac.mode = 'stay';
    jac.x = px0 - 20;
    jac.z = pz0 - 20;
    (w as any).__deer = deer.id;
    window.setInterval(() => {
      const py = st.player.position.y as number;
      const gy = t.game.heightAt(dx, dz);
      deer.x = dx;
      deer.z = dz;
      deer.y = gy;
      st.player.pitch = Math.asin(Math.max(-0.5, Math.min(0.5, (py + 1.55 + 0.4 - (gy + 1.0)) / 14.3)));
    }, 20);
    // record what the player sees and what flies (projectiles live < 3 s)
    w.__toasts = [];
    const grab = (el: Element | null) => el && new MutationObserver(() => w.__toasts.push((el.textContent ?? '').trim())).observe(el, { childList: true, subtree: true, characterData: true, attributes: true });
    grab(document.getElementById('toast'));
    grab(document.getElementById('toastStack'));
    w.__shots = [];
    const seen = new Set<string>();
    window.setInterval(() => {
      for (const p of st.projectiles) if (!seen.has(p.id)) { seen.add(p.id); w.__shots.push({ id: p.id, sling: !!p.sling }); }
    }, 10);
  });
  await page.waitForTimeout(700);
}

const state = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as W;
    const st = w.__tf.state;
    const deer = st.animals.find((a: { id: string }) => a.id === (w as any).__deer);
    const rec = st.combat?.capture?.[deer.id] ?? st.combat?.cap?.[deer.id] ?? null;
    return {
      hp: st.vitals.hp as number,
      shots: w.__shots.slice(),
      toasts: w.__toasts.slice(),
      aiming: st.player.aiming as boolean,
      fear: deer.fear as number,
      dead: !!deer.dead,
      album: st.album.includes('deer') as boolean,
      hint: w.__tfB1?.capture?.last as string,
      rec: rec ? String(rec.stage) : '',
      deadAnimals: st.animals.filter((a: { dead?: boolean }) => a.dead).length as number,
    };
  });

/** S-a62305d: wait `sec` of GAME time (state.simTime). SwiftShader frames run ~5x slower than real time, so fixed
 *  real-time waits left the sling's 0.4 s draw unfinished and the game (rightly) refused the throw. */
async function waitGame(page: Page, sec: number) {
  const t0 = await page.evaluate(() => ((window as unknown as W).__tf.state.simTime ?? 0) as number);
  await page.waitForFunction((t) => ((window as unknown as W).__tf.state.simTime ?? 0) >= t, t0 + sec, { timeout: 30_000, polling: 50 });
}

/** Finger 1 holds Aim, finger 2 taps Fire `n` times, then both lift. */
async function aimAndFire(page: Page, cdp: Parameters<typeof touch>[0], n: number) {
  const aim: Finger = { ...(await centerOf(page, '[data-btn="aim"]')), id: 1 };
  const fire: Finger = { ...(await centerOf(page, '[data-btn="fire"]')), id: 2 };
  await touch(cdp, 'touchStart', [aim]);
  await page.waitForTimeout(350);
  const aimingHeld = await page.evaluate(() => (window as unknown as W).__tf.state.player.aiming as boolean);
  for (let k = 0; k < n; k++) {
    // P0-4: a sling must be drawn (data/ranged.json draw 0.35 s) before Fire, so finger 1 holds Aim again before each tap
    if (k > 0) {
      await touch(cdp, 'touchStart', [aim]);
      await page.waitForTimeout(700);
    } else await page.waitForTimeout(400);
    await waitGame(page, 0.6); // the draw (sling 0.4 s) is done in game time, and the last shot's reload too
    await touch(cdp, 'touchStart', [aim, fire]);
    await page.waitForTimeout(70);
    await touch(cdp, 'touchEnd', [aim]);
    await page.waitForTimeout(1600);
    await waitGame(page, 1.1); // sling reload 1.0 s of game time before the next throw
  }
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(300);
  return aimingHeld;
}
const select = (page: Page, tool: string, family: boolean) =>
  page.evaluate(
    ([tool, family]) => {
      const st = (window as unknown as W).__tf.state;
      st.familyMode = family;
      st.parental.hardcoreUnlocked = false;
      if (!st.inventory.some((r: { id: string }) => r.id === tool)) st.inventory.push({ id: tool, qty: 1 });
      st.hotbar[0] = tool;
      st.hotbarIndex = 0;
      (window as unknown as W).__shots.length = 0;
      (window as unknown as W).__toasts.length = 0;
    },
    [tool, family] as const,
  );

test('B1 Family safety with real Aim + Fire touches (blowpipe, sling, axe) and a Classic sling stone', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch(VP);
  await setup(page);
  const hp0 = (await state(page)).hp;

  // 1. Family + blowpipe: real darts fly and the deer reacts (alert / calm), nobody loses health.
  await select(page, 'dart_rifle', true);
  const held1 = await aimAndFire(page, cdp, 3);
  const s1 = await state(page);
  expect(held1, 'Aim engages while finger 1 holds it').toBe(true);
  expect(s1.shots.length, 'darts launched by real Fire taps').toBeGreaterThanOrEqual(1);
  expect(s1.shots.every((p) => !p.sling)).toBe(true);
  expect(s1.hint.startsWith('capture:') || s1.album, `the deer reacted (hint ${s1.hint})`).toBe(true);
  await page.screenshot({ path: 'docs/shots/b1-family-fire-956x440.png' });

  // 2. Family + sling (RANGED-1, owner directive 2026-12-06): Aim / Fire are offered, a stone flies (stones are free in
  //    Family), it never captures, kills or hurts anyone.
  await select(page, 'sling', true);
  await page.waitForFunction(() => !(document.querySelector('[data-btn="fire"]') as HTMLElement).hidden, null, { timeout: 5_000 });
  const held2 = await aimAndFire(page, cdp, 2);
  const s2 = await state(page);
  expect(held2, 'the sling aims in Family').toBe(true);
  expect(s2.shots.length, 'Family sling: a stone flies').toBeGreaterThanOrEqual(1);
  expect(s2.shots.every((p) => p.sling), 'every Family sling shot is a stone').toBe(true);
  expect(s2.deadAnimals).toBe(0);
  expect(s2.hp).toBeGreaterThanOrEqual(hp0 - 1e-6);
  await page.waitForTimeout(3200); // let the stones land before the next check counts shots

  // 3. Family + axe: the HUD offers no Aim / Fire at all (nothing can be thrown), and the game refuses a fire
  //    command with the Family-safe toast (guard for keyboard / old layouts).
  for (const tool of ['axe']) {
    await select(page, tool, true);
    await page.waitForTimeout(400);
    const hidden = await page.evaluate(() => ['aim', 'fire'].map((k) => (document.querySelector(`[data-btn="${k}"]`) as HTMLElement).hidden));
    expect(hidden, `${tool}: Aim and Fire hidden in Family`).toEqual([true, true]);
    await page.evaluate(() => (window as unknown as W).__tf.command({ type: 'fire' }));
    await page.waitForTimeout(600);
    const s = await state(page);
    expect(s.shots.length, `${tool}: nothing launched`).toBe(0);
    expect(s.toasts.some((t) => SAFE.some((x) => t.includes(x))), `${tool}: Family-safe toast (${s.toasts.join(' | ')})`).toBe(true);
    expect(s.deadAnimals).toBe(0);
    expect(s.hp).toBeGreaterThanOrEqual(hp0 - 1e-6);
  }

  // 4. Classic + sling: a stone flies; the deer is scared, never captured or killed.
  const albumBefore = (await state(page)).album;
  await select(page, 'sling', false);
  await page.evaluate(() => {
    const w = window as unknown as W;
    const st = w.__tf.state;
    st.inventory.push({ id: 'stone', qty: 10 }); // RANGED-1: Classic spends stones
    const id = (w as any).__deer;
    if (st.combat?.capture) delete st.combat.capture[id];
    st.album = st.album.filter((k: string) => k !== 'deer');
  });
  await page.waitForFunction(() => !(document.querySelector('[data-btn="fire"]') as HTMLElement).hidden, null, { timeout: 5_000 }); // the HUD shows Aim / Fire on its next render
  const held4 = await aimAndFire(page, cdp, 3);
  const s4 = await state(page);
  expect(held4, 'the sling aims in Classic').toBe(true);
  expect(s4.shots.length).toBeGreaterThanOrEqual(1);
  expect(s4.shots.every((p) => p.sling), 'every Classic sling shot is a stone').toBe(true);
  expect(s4.album, 'a stone never captures').toBe(false);
  expect(s4.dead).toBe(false);
  void albumBefore;
  await page.screenshot({ path: 'docs/shots/b1-classic-sling-956x440.png' });
  await browser.close();
});
