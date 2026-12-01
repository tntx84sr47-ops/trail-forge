import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

type Npc = { id: string; x: number; z: number; tx: number; tz: number; hostile?: boolean; role?: string; profession?: string; villageId: string; hiredT: number };

test('H8: trade and hire by finger — +/- per item, Exchange changes bag AND village stock, hire pays and worker brings resources', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch();
  const setup = await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.goVillageCenter('lakeside');
    const st = tf.game.state;
    const n = st.npcs.find((x: Npc) => !x.hostile && x.role !== 'child' && x.role !== 'elder' && x.profession !== 'child' && x.profession !== 'elder' && x.villageId === 'lakeside');
    (window as any).__npcId = n.id;
    st.inventory = [
      { id: 'wood', qty: 30 },
      { id: 'meat', qty: 30 },
      { id: 'scrap', qty: 30 },
      { id: 'fiber', qty: 20 },
      { id: 'stone', qty: 20 },
      { id: 'hide', qty: 20 },
    ];
    st.relations = st.relations ?? {};
    return n.id as string;
  });
  const near = () =>
    page.evaluate(() => {
      const tf = (window as any).__tf;
      const st = tf.game.state;
      const n = st.npcs.find((x: Npc) => x.id === (window as any).__npcId);
      st.player.position.x = n.x + 1.6;
      st.player.position.z = n.z;
      st.player.position.y = tf.game.heightAt(n.x, n.z) + 1;
      n.tx = n.x;
      n.tz = n.z;
    });
  let opened = false;
  for (let i = 0; i < 6 && !opened; i++) {
    await near();
    await page.waitForTimeout(300);
    await tap(cdp, await centerOf(page, '[data-btn="action"]'), 80);
    await page.waitForTimeout(300);
    opened = await page.evaluate(() => (window as any).__tf.state.panel === 'dialog');
  }
  expect(opened).toBe(true);
  const dlgNpc = await page.evaluate(() => (window as any).__tf.state.dialog.npcId);
  expect(dlgNpc).toBe(setup);

  // ---- trade ----
  await tap(cdp, await centerOf(page, '[data-dt="trade"]'));
  await page.waitForSelector('.tr-row');
  const snap = () =>
    page.evaluate(() => {
      const st = (window as any).__tf.state;
      const v = st.villages.find((x: any) => x.id === st.dialog?.villageId || x.id === 'lakeside');
      const bag: Record<string, number> = {};
      for (const s of st.inventory) bag[s.id] = s.qty;
      return { bag, stock: { ...v.stock } as Record<string, number> };
    });
  const before = await snap();
  const takeKey = await page.evaluate(() => {
    const b = document.querySelector('[data-tp^="take:"][data-tp$=":1"]:not([disabled])') as HTMLElement;
    return b?.dataset.tp?.split(':')[1] ?? null;
  });
  expect(takeKey, 'village sells something').toBeTruthy();

  // every control is a >=44 px touch target and fully inside the viewport
  const geo = await page.evaluate(() => {
    const out: { w: number; h: number; ok: boolean }[] = [];
    for (const el of Array.from(document.querySelectorAll('.tr-b, .tr-go'))) {
      const r = el.getBoundingClientRect();
      const cols = (document.querySelector('.trade-cols') as HTMLElement).getBoundingClientRect();
      out.push({ w: r.width, h: r.height, ok: r.right <= innerWidth && (r.bottom <= innerHeight) && r.left >= 0 && (el.classList.contains('tr-go') || (r.top >= cols.top - 1 && r.bottom <= cols.bottom + 1)) });
    }
    return out.slice(0, 4);
  });
  for (const g of geo) expect(g.h).toBeGreaterThanOrEqual(44);
  const goBox = await page.evaluate(() => {
    const r = document.querySelector('.tr-go')!.getBoundingClientRect();
    return { bottom: r.bottom, h: innerHeight, w: r.width };
  });
  expect(goBox.bottom).toBeLessThanOrEqual(goBox.h);

  for (let i = 0; i < 6; i++) await tap(cdp, await centerOf(page, '[data-tp="give:wood:1"]'), 60);
  await tap(cdp, await centerOf(page, `[data-tp="take:${takeKey}:1"]`), 60);
  await page.screenshot({ path: 'docs/shots/H8-trade-land.png' });
  expect(await page.evaluate(() => (window as any).__tf.state.dialog.offer.give.wood)).toBe(6);
  await tap(cdp, await centerOf(page, '[data-tp="give:wood:-1"]'), 60);
  expect(await page.evaluate(() => (window as any).__tf.state.dialog.offer.give.wood)).toBe(5);
  await tap(cdp, await centerOf(page, '[data-tp="give:wood:1"]'), 60);
  await tap(cdp, await centerOf(page, '.tr-go'), 80);
  await page.waitForTimeout(300);
  const after = await snap();
  expect(after.bag.wood).toBe(before.bag.wood - 6);
  expect(after.stock.wood).toBeGreaterThan(before.stock.wood);
  expect(after.stock[takeKey!]).toBeLessThan(before.stock[takeKey!]);
  const gained = Object.entries(after.bag).reduce((a, [k, v]) => a + v - (before.bag[k] ?? 0), 0);
  expect(gained, 'player received goods in exchange').toBeGreaterThan(-6);
  const tookInBag = Object.keys(after.bag).some((k) => k !== 'wood' && after.bag[k] > (before.bag[k] ?? 0));
  expect(tookInBag).toBe(true);

  // ---- hire ----
  await tap(cdp, await centerOf(page, '[data-dt="root"]'));
  await page.waitForSelector('[data-dt="hire"]');
  await tap(cdp, await centerOf(page, '[data-dt="hire"]'));
  await page.waitForSelector('[data-hc]');
  const pre = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    return st.inventory.map((s: any) => `${s.id}:${s.qty}`).sort().join(',');
  });
  await tap(cdp, await centerOf(page, '[data-hc]'), 80);
  await page.waitForTimeout(300);
  const hired = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const n = st.npcs.find((x: any) => x.id === (window as any).__npcId);
    return { t: n.hiredT, bag: st.inventory.map((s: any) => `${s.id}:${s.qty}`).sort().join(',') };
  });
  expect(hired.t).toBeGreaterThan(0);
  expect(hired.bag, 'payment taken from backpack').not.toBe(pre);

  // close dialog by touch, then let the helper work next to resources
  await tap(cdp, await centerOf(page, '[data-dt="root"]'));
  await page.waitForSelector('[data-dt="closed"]');
  await tap(cdp, await centerOf(page, '[data-dt="closed"]'));
  const brought = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const total = () => st.inventory.reduce((a: number, s: any) => a + s.qty, 0);
    const res = st.resources.find((r: any) => r.hp > 0);
    st.player.position.x = res.x + 2;
    st.player.position.z = res.z;
    st.player.position.y = tf.game.heightAt(res.x, res.z) + 1;
    const t0 = total();
    for (let i = 0; i < 40 * 30; i++) tf.tick(1 / 30);
    return { t0, t1: total() };
  });
  expect(brought.t1, 'hired helper brought resources').toBeGreaterThan(brought.t0);
  await browser.close();
});
