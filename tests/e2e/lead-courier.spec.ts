import { test, expect, chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/** LEAD G-8b: the pack sheet shows the Courier card and a route line (road metres, time, courier XP); a real delivery raises the card. EN + RU. */
for (const lang of ['en', 'ru'] as const) {
  test(`G-8b courier card and route line in the pack sheet (${lang})`, async () => {
    test.setTimeout(300_000);
    mkdirSync('docs/shots', { recursive: true });
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
    await context.addInitScript((l) => {
      try {
        localStorage.setItem('tf.locale', l);
      } catch {
        /* ignore */
      }
    }, lang);
    const page = await context.newPage();
    await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => {
      const gate = document.getElementById('rotateGate');
      if (gate) (gate as HTMLElement).hidden = true;
      document.getElementById('hud')?.classList.remove('portrait-blocked');
      const tf = (window as any).__tf;
      tf.command({ type: 'setQuality', q: 'low' });
      tf.goCamp();
      document.getElementById('tutSkip')?.click();
      const st = tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
    });
    await page.waitForTimeout(2000);
    const cdp = await context.newCDPSession(page);
    const setup = await page.evaluate(() => {
      const tf = (window as any).__tf;
      const st = tf.state;
      let from = st.villages[0];
      let to = st.villages[1];
      let best = 0;
      for (const a of st.villages) for (const b of st.villages) {
        if (a.id === b.id) continue;
        const d = Math.hypot(a.center.x - b.center.x, a.center.z - b.center.z);
        if (d > best) { best = d; from = a; to = b; }
      }
      st.player.position.x = from.center.x;
      st.player.position.z = from.center.z;
      st.player.position.y = tf.game.heightAt(from.center.x, from.center.z) + 1;
      st.coins = 5000;
      st.labor.points = Math.max(st.labor.points, 50);
      from.stock.wood = from.stockCap; // a full store: the village reserve (own needs, W2-07 production) leaves PACK_UNITS to sell only then
      to.stock.coins = Math.max(to.stock.coins ?? 0, 20000);
      to.stock.wood = Math.min(to.stock.wood ?? 0, Math.floor(to.stockCap * 0.2));
      return { from: from.id, to: to.id };
    });
    await page.waitForSelector('#tf-pack-chip', { state: 'visible', timeout: 30_000 });
    // the village sim eats the stock while the chip is on its way (W2-07 production): top it up again right before the tap
    await page.evaluate((ids) => { const st = (window as any).__tf.state; const f = st.villages.find((v: any) => v.id === ids.from); const t = st.villages.find((v: any) => v.id === ids.to); f.stock.wood = f.stockCap; t.stock.wood = Math.min(t.stock.wood ?? 0, Math.floor(t.stockCap * 0.2)); t.stock.coins = 20000; }, setup);
    await tap(cdp, await centerOf(page, '#tf-pack-chip'), 80);
    await page.waitForSelector('#tf-pack [data-courier]', { timeout: 15_000 });
    expect(await page.locator('#tf-pack [data-courier]').first().getAttribute('data-courier')).toBe('1'); // G-8c: the e2e teleports to an undiscovered far village = the first find = rank 1
    const routeLine = page.locator('#tf-pack [data-courier-route]').first();
    await expect(routeLine).toHaveCount(1);
    const txt = (await routeLine.textContent()) ?? '';
    expect(txt).toMatch(lang === 'ru' ? /\d+ м · ~.*опыта курьера/ : /\d+ m · ~.*courier XP/);
    await page.screenshot({ path: `docs/shots/lead-courier-routes-${lang}-956x440.png` });
    // a real delivery by commands: buy at the source, walk to the destination, deliver
    const res = await page.evaluate((s) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      const r1 = tf.command({ type: 'packBuy', villageId: s.from, key: 'wood', to: s.to, txId: 'e2e-c1' });
      const to = st.villages.find((v: any) => v.id === s.to);
      st.player.position.x = to.center.x;
      st.player.position.z = to.center.z;
      return r1;
    }, setup);
    void res;
    await page.waitForTimeout(600);
    await page.evaluate(() => (window as any).__tf.command({ type: 'packDeliver', txId: 'e2e-c2' }));
    await page.waitForTimeout(800);
    const info = await page.evaluate(() => {
      const m = (window as any).__tf.state.market.courier ?? {};
      const id = (window as any).__tf.state.activeId;
      return m[id] ?? null;
    });
    expect(info).not.toBeNull();
    expect(info.n).toBe(1);
    expect(info.xp).toBeGreaterThan(0);
    await browser.close();
  });
}
