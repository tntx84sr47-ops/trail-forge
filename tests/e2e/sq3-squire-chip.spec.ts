/* SQ3 (S-3fd4737) — the child's Hand over chip (real client, Family, 956x440 and 844x390, real touch).
   This phone is the child (combat.kid = 1); the grown-up (a whole member slice, as a room sync makes it) holds a bow with
   1 blunt arrow; the child has 7; Tinnik is up beyond him. The chip reads «Hand over: Blunt arrow ×5», is ≥ 56 px, is what
   the finger lands on, and overlaps neither the top banner, the top buttons, the quest bar nor the hotbar. A real tap
   moves 5 arrows into his bag (the local game runs squireGive), the child sees her line and the chip goes away (he has
   enough). Shots: docs/shots/sq3-chip-<w>x<h>.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch, hitCheck, tapExactly } from './helpers/touch';
import { SLICE_KEYS } from '../../shared/types.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
const rect = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const e = document.querySelector(sel) as HTMLElement | null;
    if (!e || e.hidden || getComputedStyle(e).display === 'none' || getComputedStyle(e).opacity === '0') return null;
    const r = e.getBoundingClientRect();
    return r.width > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
  }, sel);
const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`SQ3: the Hand over chip (${vp.width}x${vp.height})`, async () => {
    test.setTimeout(150_000);
    const { browser, page, cdp } = await launch(vp);
    await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
    await page.evaluate((KEYS) => {
      document.getElementById('tutSkip')?.click();
      const tf = (window as any).__tf;
      const st = tf.state;
      st.familyMode = true;
      st.timeOfDay = 0.5;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      for (const a of st.animals) a.x += 500;
      Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
      st.pet.task = 'idle';
      st.combat.mobs.length = 0;
      st.combat.kid = 1;
      const p = st.player.position;
      const ax = p.x + 1.5, az = p.z + 2;
      const sl: any = { input: { moveX: 0, moveZ: 0, wantJump: false, walkDriven: false } };
      for (const k of KEYS) sl[k] = JSON.parse(JSON.stringify(st[k] ?? null));
      sl.inventory = [{ id: 'blunt_arrow', qty: 1 }];
      sl.hotbar = ['bow', ...sl.hotbar.slice(1)];
      sl.hotbarIndex = 0;
      st.slices.dad = sl;
      Object.assign(sl.player.position, { x: ax, y: tf.heightAt(ax, az), z: az });
      st.players.dad = { id: 'dad', profile: 'adult', char: 'hero', online: true, host: false };
      st.inventory = st.inventory.filter((r: any) => r.id !== 'blunt_arrow');
      st.inventory.push({ id: 'blunt_arrow', qty: 7 });
      const bx = ax, bz = az + 10;
      st.combat.bosses = st.combat.bosses ?? [];
      st.combat.seq = (st.combat.seq ?? 0) + 1;
      st.combat.bosses.push({ uid: `b${st.combat.seq}`, id: 'boss_tinnik', x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 0, cur: null, home: { x: bx, z: bz }, hits: 0 });
      tf.command({ type: 'look', yaw: 0, pitch: 0.3 });
      const hold = () => {
        const b = st.combat.bosses.find((q: any) => q.id === 'boss_tinnik');
        if (b) { b.x = bx; b.z = bz; b.mode = 'idle'; }
        const d = st.slices.dad?.player.position;
        if (d) { d.x = ax; d.z = az; }
        requestAnimationFrame(hold);
      };
      hold();
    }, [...SLICE_KEYS] as string[]);
    await expect.poll(() => page.evaluate(() => (window as any).__tfB1.squireChip.shown), { timeout: 10_000 }).toBe(true);
    const text = await page.locator('#b1SquireChip').textContent();
    console.log('SQ3 chip', vp.width, text);
    expect(text).toMatch(/Hand over: .+×5|Подать: .+×5/);
    // let the one-time banner lines appear, then measure everything together
    await page.waitForTimeout(1500);
    const chip = (await rect(page, '#b1SquireChip'))!;
    expect(chip.h, 'chip height').toBeGreaterThanOrEqual(56);
    const others = ['#b1DungeonBanner', '[data-act="craft"]', '[data-act="bag"]', '[data-act="menu"]', '[data-act="fs"]', '[data-act="lang"]', '.hotbar', '#hotbar', '.quest-bar', '#questBar', '[data-btn="fire"]', '[data-btn="aim"]'];
    for (const sel of others) {
      const r = await rect(page, sel);
      if (r) expect(overlap(chip, r), `chip clears ${sel}`).toBe(false);
    }
    // the chapter / quest bar has no stable id: find the smallest element that holds its text («Ch. 0 · …» / «Гл. 0 · …»)
    const quest = await page.evaluate(() => {
      let best: DOMRect | null = null;
      for (const e of Array.from(document.querySelectorAll('#hud *')) as HTMLElement[]) {
        const t = e.textContent ?? '';
        if (!/^\s*(Ch\.|Гл\.)\s*\d/.test(t) || e.offsetParent === null) continue;
        const r = e.getBoundingClientRect();
        if (r.width > 0 && (!best || r.width * r.height < best.width * best.height)) best = r;
      }
      return best ? { x: best.x, y: best.y, w: best.width, h: best.height } : null;
    });
    console.log('SQ3 quest bar', JSON.stringify(quest), 'chip', JSON.stringify(chip));
    if (quest) expect(overlap(chip, quest), 'chip clears the quest bar').toBe(false);
    expect(await rect(page, '#hotbar'), 'the hotbar is on screen').not.toBeNull();
    const h = await hitCheck(page, '#b1SquireChip');
    expect(h.ok, `chip takes the tap (hit ${h.hit})`).toBe(true);
    await page.screenshot({ path: `docs/shots/sq3-chip-${vp.width}x${vp.height}.png` });
    // a real touch
    await tapExactly(page, cdp, '#b1SquireChip');
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.slices.dad.inventory.find((r: any) => r.id === 'blunt_arrow')?.qty ?? 0), { timeout: 5000 }).toBe(6);
    expect(await page.evaluate(() => (window as any).__tf.state.inventory.find((r: any) => r.id === 'blunt_arrow')?.qty ?? 0)).toBe(2);
    expect(await page.evaluate(() => (window as any).__tf.state.combat.sqHelp?.p1 ?? Object.values((window as any).__tf.state.combat.sqHelp ?? {})[0])).toBe(1);
    await expect.poll(() => page.evaluate(() => (window as any).__tfB1.squireChip.shown), { timeout: 5000 }).toBe(false); // he has enough now
    await browser.close();
  });
}
