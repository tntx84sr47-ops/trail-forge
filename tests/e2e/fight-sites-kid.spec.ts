/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { launch, tap } from './helpers/touch';

const SHARED = '/@fs' + path.resolve('shared');

/**
 * FIGHT-SITES-KID (COMBAT): the kid map draws fresh fight sites as paw-print clusters (a boss: 3 big prints, a creature:
 * 4 small); the adult lair card names who calmed the boss. 956x440 emulated touch.
 * Shots: docs/shots/fight-sites-kid-map-956x440.png, fight-sites-calmed-by-956x440.png.
 */
async function openMap(page: any, cdp: any) {
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1200);
}

async function lay(page: any, kid: boolean) {
  return page.evaluate(async ([shared, kid]: [string, boolean]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { if (st.story) st.story.card = null; st.timeOfDay = 0.45; }, 50);
    if (kid) tf.command({ type: 'setChildMode', on: true });
    st.discovered = [...(st.discovered ?? []), 'region:forest', 'region:ridge', 'region:lighthouse'];
    st.combat ??= {};
    st.combat.arenas = { ...(st.combat.arenas ?? {}), boss_white_elk: { wins: 2, by: [st.activeId] } };
    await new Promise((r) => setTimeout(r, 2500));
    const qa = (window as any).__tfB1.bossMarks.qa;
    const p = st.player.position;
    const okA = qa.layMob('touched_boar', p.x + 120, p.z + 60, 1);
    const okB = qa.layMob('touched_wolf', p.x - 110, p.z - 140, 2);
    const okC = qa.lay('boss_breakwood', 'stomp', p.x + 170, p.z - 120, 0);
    const elk = (await import(/* @vite-ignore */ shared + '/combat/lair-marks.ts')).allLairs(st).find((a: any) => a.id === 'boss_white_elk');
    await new Promise((r) => setTimeout(r, 900));
    return { ok: okA && okB && okC, elk: [elk.x, elk.z] };
  }, [SHARED, kid]);
}

test('the kid map shows fight sites as paw clusters', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  const s = await lay(page, true);
  expect(s.ok).toBe(true);
  const before = await page.evaluate(() => (window as any).__tfB1.mapLairs.paws);
  await openMap(page, cdp);
  const m = await page.evaluate(() => ({ paws: (window as any).__tfB1.mapLairs.paws, sites: (window as any).__tfB1.mapLairs.sites, child: (window as any).__tf.state.childMode }));
  console.log('FSK kid', JSON.stringify({ before, ...m }));
  await page.screenshot({ path: 'docs/shots/fight-sites-kid-map-956x440.png' });
  expect(m.child).toBe(true);
  expect(m.sites).toBeGreaterThanOrEqual(2);
  expect(m.paws).toBeGreaterThan(before);
  await browser.close();
});

test('the adult lair card names who calmed the boss', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await lay(page, false);
  await openMap(page, cdp);
  const at = await page.evaluate(() => (window as any).__tfB1.mapLairs.at.boss_white_elk as [number, number]);
  expect(at).toBeTruthy();
  const pt = await page.evaluate((s: number[]) => {
    const c = document.getElementById('mapV2Canvas') as HTMLCanvasElement;
    const rr = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    return { x: rr.left + (s[0] * rr.width) / side, y: rr.top + (s[1] * rr.height) / side };
  }, at);
  await tap(cdp, pt);
  await page.waitForTimeout(700);
  const lines = await page.evaluate(() => (window as any).__tfB1.mapLairs.cardLines as string[]);
  console.log('FSK card', JSON.stringify(lines));
  await page.screenshot({ path: 'docs/shots/fight-sites-calmed-by-956x440.png' });
  expect(lines.join(' | ')).toMatch(/Calmed by: You|Успокоили: Вы/);
  await browser.close();
});
