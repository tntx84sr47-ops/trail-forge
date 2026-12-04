import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap } from './helpers/touch';

/**
 * G28: a finger scrolling a window back UP (swipe down) must not close or cancel a stateful flow. hud.ts closes ANY open panel when a
 * pointer moves > 90 px down inside it ("bottom-sheet swipe to close"). This measures it with real touches: dialog (opened by the real
 * Action orb near an adult villager), its trade tab, and the scrollable windows after the list was scrolled down first.
 * Chromium + SwiftShader emulation, not a physical iPhone.
 */
type Row = { vp: string; panel: string; check: string; ok: boolean; note?: string };
const rows: Row[] = [];
type Npc = { id: string; x: number; z: number; tx: number; tz: number; hostile?: boolean; role?: string; profession?: string; villageId: string };

test('G28: downward swipe inside windows does not cancel stateful flows', async () => {
  test.setTimeout(900_000);
  mkdirSync('docs/shots/g28', { recursive: true });
  const vp = { width: 844, height: 390 };
  const tag = `${vp.width}x${vp.height}`;
  const { browser, page, cdp } = await launch(vp);
  const rec = (panel: string, check: string, ok: boolean, note?: string) => {
    rows.push({ vp: tag, panel, check, ok, note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${panel} ${check}${note ? ' :: ' + note : ''}`);
  };
  const panelNow = () => page.evaluate(() => (window as any).__tf.state.panel);
  const geo = () => page.evaluate(() => {
    const p = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('.dlg:not([hidden])')) as HTMLElement | null;
    if (!p) return null;
    const r = p.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.35, h: r.height };
  });
  const downSwipe = async (label: string, startY?: number) => {
    const g = await geo();
    if (!g) return;
    const y0 = startY ?? g.y;
    await swipe(cdp, { x: g.x, y: y0 }, { x: g.x, y: Math.min(vp.height - 4, y0 + 130) }, 10);
    await page.waitForTimeout(400);
    const after = await panelNow();
    return after;
  };

  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    tf.goVillageCenter('lakeside');
    const g = tf.game.state;
    const n = g.npcs.find((x: Npc) => !x.hostile && x.role !== 'child' && x.role !== 'elder' && x.profession !== 'child' && x.profession !== 'elder' && x.villageId === 'lakeside');
    (window as any).__npcId = n.id;
    g.inventory = [{ id: 'wood', qty: 30 }, { id: 'meat', qty: 30 }, { id: 'scrap', qty: 30 }, { id: 'fiber', qty: 20 }, { id: 'stone', qty: 20 }, { id: 'hide', qty: 20 }];
  });
  let opened = false;
  for (let i = 0; i < 6 && !opened; i++) {
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      const st = tf.game.state;
      const n = st.npcs.find((x: Npc) => x.id === (window as any).__npcId);
      st.player.position.x = n.x + 1.6; st.player.position.z = n.z; st.player.position.y = tf.game.heightAt(n.x, n.z) + 1; n.tx = n.x; n.tz = n.z;
    });
    await page.waitForTimeout(300);
    await tap(cdp, await centerOf(page, '[data-btn="action"]'), 80);
    await page.waitForTimeout(400);
    opened = (await panelNow()) === 'dialog';
  }
  rec('dialog', 'opens by real Action tap', opened);
  if (opened) {
    const after = await downSwipe('dialog');
    rec('dialog', 'downward swipe (130 px) keeps the dialog open', after === 'dialog', `panel=${after}`);
    if ((await panelNow()) !== 'dialog') {
      // reopen for the trade check
      await page.evaluate(() => { const tf = (window as any).__tf; tf.command({ type: 'openPanel', panel: 'dialog' }); });
      await page.waitForTimeout(400);
    }
    const hasTrade = await page.evaluate(() => !!document.querySelector('[data-dt="trade"]'));
    if (hasTrade && (await panelNow()) === 'dialog') {
      await tap(cdp, await centerOf(page, '[data-dt="trade"]'), 70);
      await page.waitForTimeout(600);
      const inTrade = await page.evaluate(() => !!document.querySelector('.tr-row'));
      rec('trade', 'trade tab opens by real tap', inTrade);
      if (inTrade) {
        await page.screenshot({ path: `docs/shots/g28/${tag}-trade-before.png` });
        const after = await downSwipe('trade');
        rec('trade', 'downward swipe (130 px) keeps the trade window open', after === 'dialog', `panel=${after}`);
        await page.screenshot({ path: `docs/shots/g28/${tag}-trade-after.png` });
      }
    }
  }
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(300);

  for (const id of ['inventory', 'craft', 'build', 'journal', 'skills', 'away', 'travel', 'market', 'exchange', 'village', 'cart', 'report', 'controls']) {
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    await page.waitForTimeout(200);
    await page.evaluate((p) => (window as any).__tf.command({ type: 'openPanel', panel: p }), id);
    await page.waitForTimeout(900);
    if ((await panelNow()) !== id) { rec(id, 'opens', false, `panel=${await panelNow()} (BLOCKED, needs context)`); continue; }
    const scrolled = await page.evaluate(() => {
      const panel = document.querySelector('#panel:not([hidden])') as HTMLElement | null;
      const el = panel && [panel, ...panel.querySelectorAll<HTMLElement>('*')].filter((e) => !['TEXTAREA', 'INPUT', 'PRE'].includes(e.tagName) && e.scrollHeight > e.clientHeight + 40 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)).sort((a, b) => b.clientHeight - a.clientHeight)[0];
      if (!el) return null;
      el.scrollTop = Math.min(el.scrollHeight, 400);
      return Math.round(el.scrollTop);
    });
    const after = await downSwipe(id);
    rec(id, `downward swipe (130 px) keeps the window open${scrolled == null ? ' (not scrollable)' : ` (list scrolled to ${scrolled})`}`, after === id, `panel=${after}`);
  }
  await browser.close();
  writeFileSync('docs/qa/g28-swipe-cancel.json', JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
});
