import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

type Npc = { id: string; x: number; z: number; tx: number; tz: number; hostile?: boolean; role?: string; profession?: string };

test('H2: Action becomes Talk within 2.5 m of adult villager; tap opens dialog; Fire/Aim hidden with axe', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch();
  const placed = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { game: { state: { npcs: Npc[]; player: { position: { x: number; y: number; z: number }; yaw: number } }; heightAt: (x: number, z: number) => number } } }).__tf;
    const st = tf.game.state;
    const n = st.npcs.find((x) => !x.hostile && x.role !== 'child' && x.profession !== 'child');
    if (!n) return null;
    st.player.position.x = n.x + 30;
    st.player.position.z = n.z + 30;
    st.player.position.y = tf.game.heightAt(st.player.position.x, st.player.position.z) + 1;
    (window as unknown as { __npcId: string }).__npcId = n.id;
    return n.id;
  });
  expect(placed).toBeTruthy();
  const capState = () =>
    page.evaluate(() => {
      const cap = document.getElementById('actionCap') as HTMLElement;
      const fire = document.querySelector('[data-btn="fire"]') as HTMLElement;
      const aim = document.querySelector('[data-btn="aim"]') as HTMLElement;
      return {
        capHidden: cap.hidden,
        text: cap.textContent,
        fireShown: getComputedStyle(fire).display !== 'none',
        aimShown: getComputedStyle(aim).display !== 'none',
      };
    });
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: { game: { state: { hotbar: (string | null)[]; hotbarIndex: number } } } }).__tf.game.state;
    st.hotbar[0] = 'axe';
    st.hotbarIndex = 0;
  });
  await page.waitForTimeout(500);
  const far = await capState();
  expect(far.capHidden).toBe(true);
  expect(far.fireShown, 'Fire hidden without ranged tool').toBe(false);
  expect(far.aimShown, 'Aim hidden without ranged tool').toBe(false);

  const near = (d: number) =>
    page.evaluate((dist) => {
      const tf = (window as unknown as { __tf: { game: { state: { npcs: Npc[]; player: { position: { x: number; y: number; z: number }; yaw: number } }; heightAt: (x: number, z: number) => number } } }).__tf;
      const st = tf.game.state;
      const n = st.npcs.find((x) => x.id === (window as unknown as { __npcId: string }).__npcId)!;
      st.player.position.x = n.x + dist;
      st.player.position.z = n.z;
      st.player.position.y = tf.game.heightAt(n.x, n.z) + 1;
      st.player.yaw = Math.atan2(n.x - st.player.position.x, n.z - st.player.position.z) + Math.PI; // facing away on purpose
      n.tx = n.x;
      n.tz = n.z;
    }, d);
  await near(4);
  await page.waitForTimeout(500);
  expect((await capState()).capHidden, 'no Talk at 4 m').toBe(true);

  let s = await capState();
  for (let i = 0; i < 10 && s.capHidden; i++) {
    await near(1.8);
    await page.waitForTimeout(250);
    s = await capState();
  }
  expect(s.capHidden, 'Talk visible at 1.8 m').toBe(false);
  expect(s.text).toMatch(/Talk|Говорить/);
  await near(1.8);
  const btn = await centerOf(page, '[data-btn="action"]');
  await tap(cdp, btn, 80);
  await page.waitForTimeout(500);
  const panel = await page.evaluate(() => (window as unknown as { __tf: { state: { panel: string | null } } }).__tf.state.panel);
  expect(panel).toBe('dialog');
  await browser.close();
});
