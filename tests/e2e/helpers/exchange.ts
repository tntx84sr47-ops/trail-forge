/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page } from '@playwright/test';

/** LEAD (audit): helpers for the two-client exchange specs after the E1 exchange panel replaced the old `#tf-exch` sheet as the
 *  place where a running trade is edited. A trade invite opens the generic panel `exchange` on BOTH sides (hud.ts exNow hook);
 *  the old `#tf-exch` sheet and its chip are only the way to start an invite on the inviting side. */

/** After joining a room the Together panel opens by itself and hides the play chrome (near-dock chips); close it. */
export async function closeTogether(page: Page): Promise<void> {
  await page.waitForTimeout(600);
  for (let i = 0; i < 12; i++) {
    try {
      if (await page.evaluate(() => { const p = document.getElementById('panel') as HTMLElement | null; return !p || p.hidden; })) return;
      await page.evaluate(() => (document.querySelector('#panel .pn-x') as HTMLElement | null)?.click());
      await page.waitForTimeout(400);
    } catch (e) {
      // the client reloads once into the server's world after joining: wait until the new page has its game
      if (!/context was destroyed|navigation|Cannot read properties of undefined/i.test(String(e))) throw e;
      await page.waitForFunction(() => !!(window as any).__tf?.net, null, { timeout: 60_000 }).catch(() => undefined);
      await page.waitForTimeout(400);
    }
  }
}

/** The client reloads once into the server's world after joining (main.ts accept hook): retry an evaluate that hit the navigation. */
export async function evRetry(page: Page, expr: string): Promise<unknown> {
  for (let i = 0; ; i++) {
    try {
      return await page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);
    } catch (e) {
      if (i >= 8 || !/context was destroyed|navigation/i.test(String(e))) throw e;
      await page.waitForFunction(() => !!(window as any).__tf?.net, null, { timeout: 60_000 });
    }
  }
}

/** Put a side on the running trade: drop the old invite sheet if it is still up, wait for the E1 exchange panel with its controls. */
export async function settleExchange(page: Page): Promise<void> {
  await page.evaluate(() => (document.querySelector('#tf-exch [data-ex="x"]') as HTMLElement | null)?.click());
  await page.waitForFunction(
    () => (window as any).__tf.state.panel === 'exchange' && !!document.querySelector('#panel .mk-sheet [data-xno]'),
    null,
    { timeout: 30_000 },
  );
}
