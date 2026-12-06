import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * ITEMS I-A3 on a PC (desktop context, real mouse): hover tooltip with full stats on a bag cell; right click on food eats it;
 * in a crate, Shift + click moves the whole stack and dragging a tile to the other column moves the whole stack back.
 */
type TF = { state: any; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
const qtyIn = (page: Page, where: 'bag' | 'crate', id: string) =>
  page.evaluate(
    ([w, i]) => {
      const st = (window as unknown as { __tf: TF }).__tf.state;
      const rows = w === 'bag' ? st.inventory : st.builds.find((b: { uid: string }) => b.uid === 'ia3crate')?.store?.slots ?? [];
      return (rows as { id: string; qty: number; uid?: string }[]).filter((r) => r.id === i && !r.uid).reduce((a, r) => a + r.qty, 0);
    },
    [where, id] as const,
  );

test('I-A3: PC tooltips, right-click use, crate Shift+click and drag', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const tf = (window as any).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
    document.getElementById('rotateGate')?.setAttribute('hidden', '');
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.vitals.hunger = 20;
    st.inventory = [
      { id: 'axe', qty: 1, uid: 'u-axe-ia3', g: 2, dur: 40 },
      { id: 'wood', qty: 30 },
      { id: 'bread', qty: 5 },
    ];
    const p = st.player.position;
    st.builds = (st.builds || []).filter((b: { uid: string }) => b.uid !== 'ia3crate');
    st.builds.push({ uid: 'ia3crate', id: 'crate', mat: 'wood', x: p.x + 1.2, y: p.y, z: p.z, rot: 0, owner: st.activeId, access: 'public', store: { slots: [] } });
  });

  // bag: hover tooltip on the graded axe
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForSelector('[data-inv="0"]', { timeout: 15_000 });
  const axe = page.locator('[data-inv="0"]');
  await axe.hover();
  await page.mouse.move((await axe.boundingBox())!.x + 10, (await axe.boundingBox())!.y + 10);
  await expect(page.locator('#tf-tip')).toBeVisible();
  await expect(page.locator('#tf-tip')).toContainText(/Weight: .* kg/);
  await expect(page.locator('#tf-tip')).toContainText(/Condition: 40\//);
  await expect(page.locator('#tf-tip')).toContainText(/Right click — to the hotbar/);
  await page.screenshot({ path: 'docs/shots/items-ia3-tooltip-1280x720.png' });

  // right click on bread: eaten
  const bIdx = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.findIndex((r: { id: string }) => r.id === 'bread'));
  const before = await qtyIn(page, 'bag', 'bread');
  await page.locator(`[data-inv="${bIdx}"]`).click({ button: 'right' });
  await page.waitForTimeout(300);
  expect(await qtyIn(page, 'bag', 'bread')).toBe(before - 1);
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));

  // crate: Shift + click = whole stack in; drag back = whole stack out
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('tf:crate', { detail: 'ia3crate' })));
  await page.waitForSelector('#w1-crate [data-w1-put="wood"]', { state: 'visible', timeout: 15_000 });
  await page.locator('#w1-crate [data-w1-put="wood"]').click({ modifiers: ['Shift'] });
  await page.waitForTimeout(600);
  expect(await qtyIn(page, 'crate', 'wood')).toBe(30);
  expect(await qtyIn(page, 'bag', 'wood')).toBe(0);
  // per-tap mode went back to 1
  await expect(page.locator('#w1-crate .w1-q.on')).toHaveAttribute('data-w1-qty', '1');
  await page.screenshot({ path: 'docs/shots/items-ia3-crate-1280x720.png' });

  const src = (await page.locator('#w1-crate [data-w1-take="wood"]').boundingBox())!;
  const dst = (await page.locator('#w1-crate .w1-col.bag').boundingBox())!;
  await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
  await page.mouse.down();
  await page.mouse.move(src.x + src.width / 2 + 20, src.y + src.height / 2 + 5, { steps: 4 });
  await page.mouse.move(dst.x + dst.width / 2, dst.y + dst.height / 2, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  expect(await qtyIn(page, 'bag', 'wood')).toBe(30);
  expect(await qtyIn(page, 'crate', 'wood')).toBe(0);
  await browser.close();
});
