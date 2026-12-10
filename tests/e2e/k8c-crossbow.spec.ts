/* COMBAT K8c — the crossbow fires in the real client (956x440, touch). Hardcore: with a crossbow in hand the Aim and
   Fire buttons show; finger 1 holds Aim, finger 2 taps Fire → a bolt flies at once (no draw) and a second tap during
   the 2.6 s reload shoots nothing. Family: the same crossbow shows no Aim / Fire (it harms; Hardcore only).
   Shot: docs/shots/k8c-crossbow-956x440.png (the bolt in flight toward a boar). */
import { test, expect, type Page } from '@playwright/test';
import { launch, touch, centerOf, type Finger } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

async function setup(page: Page, hardcore: boolean) {
  await page.evaluate((hc) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = !hc;
    st.parental.hardcoreUnlocked = hc;
    st.hotbar[0] = 'crossbow';
    st.inventory.push({ id: 'crossbow_bolt', qty: 10 }); // bolts once ITEMS ships crossbow_bolt (I-E9)
    st.hotbarIndex = 0;
    st.activeSlot = 0;
  }, hardcore);
  await page.waitForTimeout(400);
}
const buttons = (page: Page) =>
  page.evaluate(() => ({
    aim: !(document.querySelector('[data-btn="aim"]') as HTMLElement | null)?.hidden,
    fire: !(document.querySelector('[data-btn="fire"]') as HTMLElement | null)?.hidden,
  }));

test('K8c: Hardcore crossbow — Aim + Fire shoots a bolt at once, the reload holds the next; Family shows no Aim/Fire', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item,.thought-cloud,.hint-line{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.timeOfDay = 0.5;
    st.combat.mobs.length = 0;
    const p = st.player.position;
    p.x = 207; // the open sand west of Tinnik's arena (b1-motion): no trees between the camera and the boar
    p.z = -195;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
    st.pet.task = 'idle';
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: 0.12 }); // facing +x, the dot on the ground ahead
    // a boar 12 m ahead on the camera line, held still (big bar: it only shows where the bolt goes)
    const w = window as any;
    w.__k8c = { shots: [] as string[], seen: new Set<string>() };
    let at = { x: p.x + 12, z: p.z };
    const hold = () => {
      // while Aim is held the boar stands where the shot will land (the end of the predicted path under the dot)
      const end = st.player.aiming && st.aimPath?.length ? st.aimPath[st.aimPath.length - 1] : null;
      if (end && Math.hypot(end.x - p.x, end.z - p.z) > 4) at = { x: end.x, z: end.z };
      const { x, z } = at;
      let m = st.combat.mobs.find((mm: any) => mm.uid === 'k8c_boar');
      if (!m) st.combat.mobs.push((m = { uid: 'k8c_boar', id: 'touched_boar', x, y: 0, z, yaw: Math.PI, mode: 'idle', t: 0, bar: 4000, barMax: 4000, home: { x, z }, target: null }));
      Object.assign(m, { x, z, y: tf.heightAt(x, z), mode: 'idle' });
      for (const pr of st.projectiles) if (!w.__k8c.seen.has(pr.id)) { w.__k8c.seen.add(pr.id); w.__k8c.shots.push(String(pr.tool)); }
      requestAnimationFrame(hold);
    };
    hold();
  });

  // Family first: the crossbow is in hand, but no Aim / Fire
  await setup(page, false);
  const fam = await buttons(page);
  console.log('K8c Family buttons', JSON.stringify(fam));
  expect(fam.aim || fam.fire, 'Family: no Aim / Fire for the crossbow').toBe(false);

  // Hardcore: Aim + Fire show; hold Aim, tap Fire → one bolt at once
  await setup(page, true);
  const hc = await buttons(page);
  expect(hc.aim && hc.fire, 'Hardcore: Aim + Fire for the crossbow').toBe(true);
  const aim: Finger = { ...(await centerOf(page, '[data-btn="aim"]')), id: 1 };
  const fire: Finger = { ...(await centerOf(page, '[data-btn="fire"]')), id: 2 };
  await touch(cdp, 'touchStart', [aim]);
  await page.waitForTimeout(250);
  await touch(cdp, 'touchStart', [aim, fire]);
  await page.waitForTimeout(60);
  await touch(cdp, 'touchEnd', [aim]);
  await page.waitForFunction(() => (window as any).__k8c.shots.includes('crossbow'), null, { timeout: 5_000 });
  await page.waitForTimeout(60); // the bolt a few metres out
  await page.screenshot({ path: 'docs/shots/k8c-crossbow-956x440.png' });
  // a second Aim + Fire right away: still spanning (2.6 s reload) → nothing
  await touch(cdp, 'touchStart', [aim]);
  await page.waitForTimeout(150);
  await touch(cdp, 'touchStart', [aim, fire]);
  await page.waitForTimeout(60);
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const w = window as any;
    const m = w.__tf.state.combat.mobs.find((mm: any) => mm.uid === 'k8c_boar');
    return { shots: w.__k8c.shots as string[], bar: m?.bar as number };
  });
  console.log('K8c Hardcore', JSON.stringify(r));
  expect(r.shots.filter((s) => s === 'crossbow').length, 'one bolt; the reload holds the second').toBe(1);
  expect(r.bar, 'Hardcore: the bolt harms the boar').toBeLessThan(4000);
  await browser.close();
});
