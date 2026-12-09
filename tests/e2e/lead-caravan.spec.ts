import { test, expect, chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/** LEAD G-8a: the cart panel tells the hauler how the load and the weather slow the walk (EN + RU), and says nothing for an empty cart. */
for (const lang of ['en', 'ru'] as const) {
  test(`G-8a caravan line in the cart panel (${lang})`, async () => {
    test.setTimeout(240_000);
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
    await page.waitForTimeout(2000); // goCamp settles first, then the cart is placed next to the hero
    await page.evaluate(() => {
      const st = (window as any).__tf.state;
      const p = st.player.position;
      // a real tamed horse (cloned from the world's first one) pulls the cart, so the cart sim keeps the pair together
      const base = st.horses[0];
      st.horses.push({ ...base, id: 'h1', tamed: true, x: p.x + 4, z: p.z, yaw: Math.PI / 2 });
      st.cart = { id: 'cart1', x: p.x + 1.8, y: p.y, z: p.z, yaw: 0, hitchedHorseId: 'h1', cargo: {} };
      st.weather = 'rain';
      (window as any).__pin = setInterval(() => {
        const st = (window as any).__tf.state; // re-read: the state object can be replaced while the world settles
        const q = st.player.position;
        const h = st.horses.find((x: any) => x.id === 'h1');
        if (h) Object.assign(h, { x: q.x + 4, z: q.z, y: q.y, yaw: Math.PI / 2 });
        if (st.cart) Object.assign(st.cart, { x: q.x + 1.8, z: q.z, y: q.y });
        if ((window as any).__wx) st.weather = (window as any).__wx;
      }, 30);
      (window as any).__wx = 'rain';
    });
    const open = async () => {
      await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'cart' }));
      await page.waitForTimeout(500);
    };
    await open();
    expect(await page.locator('[data-caravan]').count()).toBe(0); // empty cart: no line
    await page.evaluate(() => {
      const st = (window as any).__tf.state;
      if (!st.cart) throw new Error('cart lost');
      st.cart.cargo = { wood: 80 };
      (window as any).__wx = 'storm';
      st.weather = 'storm';
      (window as any).__tf.command({ type: 'openPanel', panel: null });
    });
    const line = page.locator('[data-caravan]');
    // the demo cart/horse pair can be a frame apart at the instant the panel renders: reopen up to 6 times (a real regression never shows the line)
    for (let i = 0; i < 6; i++) {
      await open();
      if ((await line.count()) === 1) break;
      await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
      await page.waitForTimeout(300);
    }
    await expect(line).toHaveCount(1);
    const txt = (await line.textContent()) ?? '';
    const pct = Number(await line.getAttribute('data-caravan'));
    expect(pct).toBeLessThan(60);
    expect(pct).toBeGreaterThanOrEqual(55);
    expect(txt).toContain(String(pct));
    expect(txt).toMatch(lang === 'ru' ? /буря/ : /storm/);
    await page.screenshot({ path: `docs/shots/lead-caravan-${lang}-956x440.png` });
    await browser.close();
  });
}
