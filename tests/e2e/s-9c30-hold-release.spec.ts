/* S-9c30e9f — real client 956x440: the bow's hold → release on keyboard + mouse (F held = draw, F up = loose; RMB held +
   LMB = loose) and on touch (Fire held / lifted), the centre dot / ring while drawing, and an open panel mid-draw: no shot
   behind a window, the dot and ring hidden. */
import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, touch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function setup(page: Page, tool: string, family: boolean) {
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(({ tool, family }) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.story) st.story.card = null;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (!family) tf.command({ type: 'setFamily', on: false });
    else st.familyMode = true;
    st.timeOfDay = 0.45;
    st.inventory.push({ id: tool, qty: 1 }, { id: 'blunt_arrow', qty: 20 }, { id: 'stone', qty: 20 });
    st.hotbar[st.hotbarIndex] = tool;
    tf.command({ type: 'look', yaw: 0.6, pitch: 0.05 });
  }, { tool, family });
  await page.waitForTimeout(400);
}
const probe = (page: Page) => page.evaluate(() => {
  const st = (window as any).__tf.state;
  const vis = (sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; };
  return { aiming: !!st.player.aiming, panel: st.panel ?? null, looses: -st.inventory.filter((r: any) => (r.id === 'blunt_arrow' || r.id === 'stone') && r.uid === undefined).reduce((a: number, r: any) => a + r.qty, 0) as number, d: (window as any).__tfB1.sling.d as number,
    shots: st.projectiles.length as number, reticle: vis('#reticle'), dot: vis('#centerDot, .center-dot') };
});

test('S-9c30e9f keyboard: F held draws, F up looses; a panel mid-draw = no shot, dot hidden', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await setup(page, 'bow', false);
  await page.keyboard.down('KeyF');
  await page.waitForFunction(() => (window as any).__tfB1.sling.d >= 1, null, { timeout: 20_000 });
  const held = await probe(page);
  await page.keyboard.up('KeyF');
  await page.waitForTimeout(400);
  const after = await probe(page);
  console.log('F', JSON.stringify({ held, after }));
  expect(held.aiming).toBe(true);
  expect(held.dot).toBe(true);
  expect(after.looses).toBe(held.looses + 1);
  await page.waitForTimeout(2500);
  // a panel opens while F is held: letting go behind the window must not loose an arrow
  await page.keyboard.down('KeyF');
  await page.waitForFunction(() => (window as any).__tfB1.sling.d >= 0.5, null, { timeout: 20_000 });
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(300);
  const inPanel = await probe(page);
  await page.keyboard.up('KeyF');
  await page.waitForTimeout(400);
  const afterPanel = await probe(page);
  console.log('F+panel', JSON.stringify({ inPanel, afterPanel }));
  expect(inPanel.dot).toBe(false);
  expect(inPanel.reticle).toBe(false);
  expect(afterPanel.looses).toBe(inPanel.looses);
  expect(afterPanel.aiming).toBe(false);
  await browser.close();
});

test('S-9c30e9f mouse: RMB held draws, LMB looses; panel open = mouse does nothing', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await setup(page, 'bow', false);
  await page.mouse.move(478, 200);
  await page.mouse.down({ button: 'left' }); await page.mouse.up({ button: 'left' }); // takes the mouse (look)
  await page.waitForTimeout(300);
  const p0 = await probe(page);
  await page.mouse.down({ button: 'right' });
  await page.waitForFunction(() => (window as any).__tfB1.sling.d >= 1, null, { timeout: 20_000 });
  const held = await probe(page);
  await page.mouse.down({ button: 'left' }); await page.mouse.up({ button: 'left' });
  await page.waitForTimeout(400);
  await page.mouse.up({ button: 'right' });
  const after = await probe(page);
  console.log('mouse', JSON.stringify({ p0, held, after }));
  expect(held.aiming).toBe(true);
  expect(after.looses).toBe(held.looses + 1);
  await page.waitForTimeout(2500);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(300);
  const b = await probe(page);
  await page.mouse.down({ button: 'right' });
  await page.waitForTimeout(1500);
  const p = await probe(page);
  await page.mouse.up({ button: 'right' });
  console.log('mouse+panel', JSON.stringify({ b, p }));
  expect(p.aiming).toBe(false);
  expect(p.looses).toBe(b.looses);
  await browser.close();
});

test('S-9c30e9f touch: Fire held draws, lift looses; sling ring shown, hidden under a panel', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await setup(page, 'sling', false);
  await page.waitForFunction(() => !(document.querySelector('[data-btn="fire"]') as HTMLElement).hidden, null, { timeout: 5_000 });
  const fire = await centerOf(page, '[data-btn="fire"]');
  const p0 = await probe(page);
  await touch(cdp, 'touchStart', [{ ...fire, id: 7 }]);
  await page.waitForTimeout(1500);
  const held = await probe(page);
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(400);
  const after = await probe(page);
  console.log('touch', JSON.stringify({ p0, held, after }));
  expect(p0.reticle).toBe(true);
  expect(held.aiming).toBe(true);
  expect(after.looses).toBe(held.looses + 1);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(300);
  const inPanel = await probe(page);
  console.log('touch+panel', JSON.stringify(inPanel));
  expect(inPanel.reticle).toBe(false);
  expect(inPanel.dot).toBe(false);
  // the net / dart ring too: none over a window
  await page.evaluate(() => { const st = (window as any).__tf.state; st.hotbar[st.hotbarIndex] = 'net_gun'; });
  await page.waitForTimeout(300);
  const net = await probe(page);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(300);
  const netOut = await probe(page);
  console.log('net', JSON.stringify({ net, netOut }));
  expect(net.reticle).toBe(false);
  expect(netOut.reticle).toBe(true);
  await browser.close();
});
