/* Agent 04 P0: legacy camp-to-first-sale integration candidate, not REAL-1 origin acceptance.
 * Existing CDP touch helper moves to camp at launch (setup); movement after that is real game commands/ticks
 * as in W11. No position writes, inventory/coin/treasury edits, fast-forward, or test server hooks.
 * Opt-in until LEAD/WORLD/GROK validate it on a pinned private build.
 */
import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { launch, tapExactly, settled } from './helpers/touch';

const SHARED = '/@fs' + path.resolve('shared');
const V2_MIRROR = 'tf.autosave.v2'; // exact legacy v2 slot in solo-slots.ts; fresh context only
type Pt = { x: number; z: number };
type Snapshot = { coins: number; wood: number; pos: Pt; worldV: number; seed: number };

async function snapshot(page: Page): Promise<Snapshot> {
  return page.evaluate(() => {
    const s = (window as any).__tf.state;
    return { coins: s.coins, wood: s.inventory.filter((i: any) => i.id === 'wood').reduce((n: number, i: any) => n + i.qty, 0),
      pos: { x: s.player.position.x, z: s.player.position.z }, worldV: s.worldV, seed: s.seed };
  });
}

test('04 P0 legacy camp to market sale: command walk + touch trade, no injected goods', async ({}, testInfo) => {
  test.skip(process.env.TF_AGENT04_LEGACY !== '1', 'Opt-in private runner; candidate is not yet browser-validated');
  test.setTimeout(420_000);
  const { browser, context, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const evidence: Record<string, unknown> = { kind: 'legacy-fixture', launchSetup: 'helper goCamp; phone emulation', control: 'movement commands and fixed ticks; trade CDP touch; synthetic background event and real page reload' };
  try {
    // Existing optional story skip, not direct story-state mutation.
    const skip = page.getByRole('button', { name: /skip all|пропустить всё/i }).first();
    if (await skip.isVisible()) await skip.click();
    const tutorial = page.locator('#tutSkip');
    if (await tutorial.isVisible()) await tutorial.click();
    const start = await snapshot(page);
    evidence.start = start;
    expect(start.worldV).toBe(2);
    expect(await page.evaluate(() => localStorage.getItem('tf.solo.active'))).toBe('2');
    expect(await page.evaluate(() => !!localStorage.getItem('tf_room')), 'isolated solo save, not an owner room').toBe(false);
    expect(start.wood, 'legacy starter goods, not a REAL-1 zero-inventory assertion').toBeGreaterThan(0);
    const route = await page.evaluate(async (shared) => {
      const s = (window as any).__tf.state;
      const terrain = await import(/* @vite-ignore */ shared + '/terrain.ts');
      const nav = await import(/* @vite-ignore */ shared + '/world/path.ts');
      const p = s.player.position;
      const v = [...s.villages].sort((a: any, b: any) => Math.hypot(a.center.x-p.x,a.center.z-p.z)-Math.hypot(b.center.x-p.x,b.center.z-p.z))[0];
      if (!v) throw new Error('No village in the actual start world');
      const center = { x: v.center.x, z: v.center.z };
      const points = nav.trailRoute(terrain.createHeightContext(s.seed,s.mapId,2),p,center) as Pt[] | null;
      if (!points || points.length < 2) throw new Error('No trail route from camp to village');
      return { id: v.id as string, center, points: [...points.slice(1),center] };
    }, SHARED);
    evidence.route = route;
    let wp = 0, stuck = 0, best = Infinity, side = 0;
    const track: Pt[] = [];
    const deadline = Date.now()+180_000;
    while (wp < route.points.length && Date.now() < deadline) {
      const target = route.points[wp]!;
      const last = wp === route.points.length-1;
      const result = await page.evaluate(({ target, last, side }) => {
        const t = (window as any).__tf;
        const p = t.state.player.position;
        const d = Math.hypot(target.x-p.x,target.z-p.z);
        const reached = d <= (last ? 8 : 4);
        if (!reached) {
          t.command({ type: 'look', yaw: Math.atan2(target.x-p.x,target.z-p.z), pitch: -0.08 });
          t.command({ type: 'move', x: side, z: side ? 0.3 : 1, sprint: d > 25 });
          for (let i=0;i<10;i++) t.tick(0.1);
        }
        return { reached, d, pos: {x:p.x,z:p.z} };
      }, {target,last,side});
      track.push(result.pos);
      if (result.reached) { wp++; best=Infinity; stuck=0; side=0; }
      else if (result.d < best-0.5) { best=result.d; stuck=0; side=0; }
      else if (++stuck >= 6) { side=side===1?-1:1; stuck=0; }
      await page.waitForTimeout(150);
    }
    await page.evaluate(() => (window as any).__tf.command({type:'move',x:0,z:0,sprint:false}));
    evidence.track = track;
    expect(wp, 'all planned waypoints reached; do not silently shorten route').toBe(route.points.length);
    const arrived = await snapshot(page);
    evidence.arrived = arrived;
    expect(Math.hypot(arrived.pos.x-route.center.x,arrived.pos.z-route.center.z)).toBeLessThanOrEqual(8);
    expect(Math.hypot(arrived.pos.x-start.pos.x,arrived.pos.z-start.pos.z)).toBeGreaterThan(10);
    await testInfo.attach('arrived', {body:await page.screenshot(),contentType:'image/png'});
    const tapSel = async (sel: string) => {
      await page.locator(sel).first().waitFor({state:'visible',timeout:30_000});
      await page.locator(sel).first().scrollIntoViewIfNeeded();
      await settled(page,sel);
      await tapExactly(page,cdp,sel);
    };
    await tapSel('[data-act="menu"]');
    await tapSel('[data-m="market"]');
    await page.locator('.mk-sheet').waitFor({state:'visible'});
    await tapSel('[data-mq="5"]');
    const before = await snapshot(page);
    evidence.beforeSale = before;
    expect(before.wood).toBeGreaterThanOrEqual(5);
    expect(before.coins, 'no unrelated coin award during the route').toBe(start.coins);
    expect(before.wood, 'sale uses initial legacy stock, no unrelated inventory change').toBe(start.wood);
    const sell = page.locator('[data-ms="wood"]');
    await expect(sell, 'no injected treasury or market stock; a blocked sale is evidence').toBeEnabled();
    await tapSel('[data-ms="wood"]');
    await expect.poll(async () => (await snapshot(page)).coins,{timeout:30_000}).toBeGreaterThan(before.coins);
    const after = await snapshot(page);
    evidence.afterSale = after;
    expect(after.wood).toBe(before.wood-5);
    expect(after.coins-before.coins).toBeGreaterThan(0);
    await testInfo.attach('sale', {body:await page.screenshot(),contentType:'image/png'});
    await tapSel('.pn-x');
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.panel)).toBeNull();
    const preSave = await snapshot(page);
    expect(preSave.coins).toBe(after.coins);
    expect(preSave.wood).toBe(after.wood);
    // K2 pattern: stimulate the existing visibility handler, not the save function itself.
    // Decode the real mirror, so an older save or a restored default cannot satisfy the test.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable:true, get:()=>'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const readMirror = () => page.evaluate(async ({key,shared}) => {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const entry = JSON.parse(raw);
      const save = await import(/* @vite-ignore */ shared + '/save.ts');
      const b = save.deserializeSave(entry.code);
      if (!b?.state?.player?.position || !b.state.inventory) return null;
      const s = b.state;
      return { coins:s.coins, wood:s.inventory.filter((i:any)=>i.id==='wood').reduce((n:number,i:any)=>n+i.qty,0),
        pos:{x:s.player.position.x,z:s.player.position.z},seed:b.seed,worldV:b.worldV,at:entry.at };
    }, {key:V2_MIRROR,shared:SHARED});
    const expectedLedger = {coins:preSave.coins,wood:preSave.wood,seed:preSave.seed,worldV:2};
    await expect.poll(readMirror,{timeout:20_000}).toMatchObject(expectedLedger);
    const persisted = await readMirror();
    if (!persisted) throw new Error('Sale mirror disappeared before reload');
    evidence.persisted = persisted;
    expect(Math.hypot(persisted.pos.x-preSave.pos.x,persisted.pos.z-preSave.pos.z)).toBeLessThanOrEqual(3);
    await page.reload({waitUntil:'domcontentloaded'});
    // Do not call launch/goCamp a second time: it would mask position-restoration failures.
    await page.waitForFunction(()=>!!(window as any).__tf?.goCamp,null,{timeout:90_000});
    await expect.poll(async()=> {
      const s=await snapshot(page);
      return {coins:s.coins,wood:s.wood,seed:s.seed,worldV:s.worldV,
        atSavedLocation:Math.hypot(s.pos.x-persisted.pos.x,s.pos.z-persisted.pos.z)<=3};
    },{timeout:30_000}).toEqual({...expectedLedger,atSavedLocation:true});
    const reloaded=await snapshot(page);
    evidence.reloaded=reloaded;
    // Allow restored startup to settle; no direct state changes or second trade.
    await page.waitForTimeout(1500);
    const settledState=await snapshot(page);
    evidence.settledAfterReload=settledState;
    expect(settledState.coins).toBe(preSave.coins);
    expect(settledState.wood).toBe(preSave.wood);
    await testInfo.attach('restored', {body:await page.screenshot(),contentType:'image/png'});
    expect(errors).toEqual([]);
    evidence.outcome = 'legacy-sale-and-local-reload; new-origin, craft, stable, network rejoin not covered';
  } finally {
    evidence.pageErrors = errors;
    await testInfo.attach('agent04-route-evidence',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});
    await context.close();
    await browser.close();
  }
});
