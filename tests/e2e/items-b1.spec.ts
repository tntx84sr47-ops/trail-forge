import { test, expect, type Page } from '@playwright/test';
import { launch, tap, touch, centerOf } from './helpers/touch';

/**
 * ITEMS B1 (T-18) at 956x440 with real CDP touches: craft an axe in the craft window → it wears while chopping → it breaks
 * (kept, not deleted) → repair at the workbench → same uid and grade. SwiftShader: browser correctness only, no GPU claim.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { heightAt: (x: number, z: number) => number }; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function dismiss(page: Page) {
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const g = document.getElementById('rotateGate');
    if (g) (g as HTMLElement).hidden = true;
  });
}

test('ITEMS-B1: craft axe → wear by chopping → broken but kept → workshop repair keeps uid and grade', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await dismiss(page);
  await page.evaluate(() => {
    const t = (window as unknown as { __tf: TF }).__tf;
    const st = t.state;
    const p = st.player.position;
    st.builds.push({ uid: 'e2e_wb', id: 'workbench', mat: 'wood', x: p.x + 1.5, y: t.game.heightAt(p.x + 1.5, p.z), z: p.z, rot: 0 });
    for (const [id, n] of [['wood', 30], ['scrap', 30]] as const) {
      const row = st.inventory.find((r: { id: string; uid?: string }) => r.id === id && !r.uid);
      if (row) row.qty = n;
      else st.inventory.push({ id, qty: n });
    }
  });
  // Real taps: Craft → Tools tab → Axe → Make.
  await tap(cdp, await centerOf(page, '[data-act="craft"]'));
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.panel === 'craft', null, { timeout: 5000 });
  await tap(cdp, await centerOf(page, '[data-ctab="tools"]'));
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('[data-rid="craft_axe"]')?.scrollIntoView({ block: 'center' }));
  await tap(cdp, await centerOf(page, '[data-rid="craft_axe"]'));
  await page.waitForTimeout(200);
  await tap(cdp, await centerOf(page, '[data-make]'));
  const axe = await page.waitForFunction(
    () => (window as unknown as { __tf: TF }).__tf.state.inventory.find((r: { id: string; uid?: string }) => r.id === 'axe' && r.uid),
    null,
    { timeout: 20_000 },
  );
  const made = (await axe.jsonValue()) as { uid: string; g: number; dur: number; by?: string };
  expect(made.uid).toMatch(/^i\d+$/);
  expect(made.g).toBeGreaterThanOrEqual(0);
  await page.screenshot({ path: 'docs/shots/items-b1-crafted-956x440.png' });

  // Take the axe in hand, go to a tree; leave 3 points so the test sees it break quickly.
  await page.evaluate((uid) => {
    const t = (window as unknown as { __tf: TF }).__tf;
    t.command({ type: 'openPanel', panel: null });
    t.command({ type: 'equipTool', uid });
    const st = t.state;
    const row = st.inventory.find((r: { uid?: string }) => r.uid === uid);
    row.dur = 3;
    const node = st.resources.find((r: { kind: string; hp: number }) => r.kind === 'tree' && r.hp > 0);
    node.hp = node.maxHp = 500;
    st.player.position.x = node.x + 4.5;
    st.player.position.z = node.z;
    st.player.position.y = t.game.heightAt(node.x + 4.5, node.z) + 0.1;
    st.player.yaw = Math.atan2(node.x - st.player.position.x, node.z - st.player.position.z);
    for (const r of st.resources) if (r !== node) r.x += 600;
  }, made.uid);
  await page.waitForTimeout(400);
  const action = await centerOf(page, '[data-btn="action"]');
  await touch(cdp, 'touchStart', [{ ...action, id: 1 }]);
  await page.waitForFunction(
    (uid) => (window as unknown as { __tf: TF }).__tf.state.inventory.find((r: { uid?: string }) => r.uid === uid)?.dur === 0,
    made.uid,
    { timeout: 60_000, polling: 50 },
  );
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/shots/items-b1-broken-956x440.png' });
  await touch(cdp, 'touchEnd', []);
  const broken = await page.evaluate((uid) => (window as unknown as { __tf: TF }).__tf.state.inventory.find((r: { uid?: string }) => r.uid === uid), made.uid);
  expect(broken, 'a broken axe is never deleted').toBeTruthy();
  expect(broken.g).toBe(made.g);
  expect(broken.by).toBe(made.by);

  // Repair at the workbench (UI panel arrives in B4; the command is the same one the panel sends).
  const after = await page.evaluate((uid) => {
    const t = (window as unknown as { __tf: TF }).__tf;
    const st = t.state;
    const p = st.player.position;
    const wb = st.builds.find((b: { uid: string }) => b.uid === 'e2e_wb');
    wb.x = p.x + 1;
    wb.z = p.z;
    t.command({ type: 'repairItem', uid, txId: 'e2e-r1' });
    t.command({ type: 'repairItem', uid, txId: 'e2e-r1' });
    return st.inventory.find((r: { uid?: string }) => r.uid === uid);
  }, made.uid);
  expect(after.uid).toBe(made.uid);
  expect(after.g).toBe(made.g);
  expect(after.dur).toBe(made.dur);
  await browser.close();
});
