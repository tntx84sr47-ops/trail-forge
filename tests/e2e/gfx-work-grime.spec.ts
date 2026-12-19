import { test, expect, type Page } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-64 «tools get dirty from the work», 956x440 on the iPhone path (iPhone UA, ?gpu=1). The hero chops a real tree with
 * the axe and mines stone with the pick (the game's own action command → gatherHit events): resin and bark build up on the
 * axe head, pale dust on the pick; close-ups at the GFX-15 spot. Rain in the open washes both off in about a minute. ?workgrime=0: it stays clean.
 * SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type HL = { key: string; where(): { x: number; y: number; z: number } | null };
type WG = { hits: number; of(pid: string, tool: string): { k: number; color: number } | null };

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    for (const id of ['axe', 'pick']) if (!st.inventory.some((r: { id: string }) => r.id === id)) st.inventory.push({ id, qty: 1 });
    st.hotbar[0] = 'axe';
    st.hotbar[1] = 'pick';
  });
  return o;
}

/** Puts the hero next to the nearest `kind` node (tree / stone) with `tool` in the hand. */
const goTo = (page: Page, kind: string, tool: string) => page.evaluate(([kind, tool]) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const st = tf.state, c = st.camp;
  st.weather = 'clear';
  const all = st.resources.filter((r: { kind: string; hp: number }) => r.kind === kind && r.hp > 4);
  all.sort((a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z));
  const t = all[0];
  const p = st.player.position;
  p.x = t.x + 1.3; p.z = t.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
  for (const a of st.animals ?? []) if (Math.hypot(a.x - p.x, a.z - p.z) < 14) { a.x = p.x + 30; a.z = p.z + 30; }
  tf.command({ type: 'hotbar', slot: st.hotbar.indexOf(tool) });
}, [kind, tool] as const);

/** The clean GFX-15 close-up spot (camp + 9, −9) with `tool` in the hand. */
const toShotSpot = (page: Page, tool: string) => page.evaluate((tool) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const st = tf.state;
  st.weather = 'clear'; // the game's own weather would start washing before the shot
  st.timeOfDay = 0.45; // minutes of work move the clock toward evening: the same midday light for every shot
  const gw = (window as unknown as { __tfGearWear?: { weather: Record<string, number> } }).__tfGearWear;
  if (gw) Object.assign(gw.weather, { wet: 0, low: 0, snow: 0, rime: 0 }); // a GFX-48 soak from the game's own rain would darken it too
  tf.command({ type: 'stopWork' });
  const p = st.player.position;
  p.x = st.camp.x + 9; p.z = st.camp.z - 9; p.y = tf.heightAt(p.x, p.z) + 0.1;
  st.player.yaw = 0;
  tf.command({ type: 'hotbar', slot: st.hotbar.indexOf(tool) });
}, tool);

/** One tap of the action button: a timed gather cycle with the tool in the hand. */
const act = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'action' }));
const grime = (page: Page, tool: string) => page.evaluate((tool) => {
  const w = window as unknown as { __tf: TF; __tfWorkGrime?: WG; __tfHeldLook?: HL };
  return { hits: w.__tfWorkGrime?.hits ?? -1, dirt: w.__tfWorkGrime?.of(w.__tf.state.activeId, tool) ?? null, key: w.__tfHeldLook?.key ?? '' };
}, tool);
const closeUp = (page: Page) => page.evaluate(() => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const w = (window as unknown as { __tfHeldLook: HL }).__tfHeldLook.where();
  if (!w) return false;
  const y = tf.state.player.yaw ?? 0;
  const fx = Math.sin(y), fz = Math.cos(y);
  tf.camAt([w.x + fx * 0.7 + fz * 0.75, w.y + 0.3, w.z + fz * 0.7 - fx * 0.75], [w.x, w.y - 0.08, w.z]);
  return true;
});
/** Closes a G6 story cutscene the work may have started (felling the first tree). */
const skipCutscene = (page: Page) => page.evaluate(() => {
  for (const b of document.querySelectorAll('button')) if (/^(Skip|Пропустить)$/.test(b.textContent ?? '') && (b.parentElement as HTMLElement | null)?.style.zIndex === '900') b.click();
});
async function shot(page: Page, tool: string, name: string) {
  await skipCutscene(page);
  await page.waitForTimeout(500);
  await skipCutscene(page);
  await toShotSpot(page, tool);
  await page.waitForFunction((tool) => {
    const w = window as unknown as { __tf: TF };
    return w.__tf.state.hotbar[w.__tf.state.hotbarIndex] === tool;
  }, tool);
  await page.waitForTimeout(1500);
  for (let i = 0; i < 4; i++) {
    await closeUp(page);
    await page.waitForTimeout(800);
    if (!(await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /^(Skip|Пропустить)$/.test(b.textContent ?? ''))))) break;
    await skipCutscene(page); // a story line started meanwhile: it owns the camera until closed
    await page.waitForTimeout(600);
  }
  await page.screenshot({ path: `docs/shots/gfx64-${name}-956x440.png` });
}
/** Keeps working the node (a tap is one cycle) until the tool is dirty enough. */
async function workUntil(page: Page, kind: string, tool: string, k: number) {
  for (let i = 0; i < 60; i++) {
    if (i % 10 === 0) await goTo(page, kind, tool); // the next node when this one is felled / broken
    const g = await grime(page, tool);
    if ((g.dirt?.k ?? 0) >= k) return g;
    await act(page);
    await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.weather = 'clear'; });
    await page.waitForTimeout(1200);
  }
  return grime(page, tool);
}

test('GFX-64: chopping dirties the axe, mining dusts the pick, the rain washes them', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await setup('?gpu=1');
  await page.waitForFunction(() => !!(window as unknown as { __tfHeldLook?: HL }).__tfHeldLook?.key, null, { timeout: 30_000 });
  await cleanUi(page);
  await page.addStyleTag({ content: '#hud{display:none!important}' });

  await shot(page, 'pick', 'pick-clean');
  await shot(page, 'axe', 'axe-clean');
  expect((await grime(page, 'axe')).dirt).toBeNull();
  expect((await grime(page, 'axe')).key).not.toMatch(/\|w\d/);

  const axe = await workUntil(page, 'tree', 'axe', 0.7);
  expect(axe.hits).toBeGreaterThan(5);
  expect(axe.dirt!.k).toBeGreaterThanOrEqual(0.7);
  await shot(page, 'axe', 'axe-chopped');
  expect((await grime(page, 'axe')).key).toMatch(/\|w[34][0-9a-f]+$/);

  const pick = await workUntil(page, 'stone', 'pick', 0.7);
  expect(pick.dirt!.color).not.toBe(axe.dirt!.color); // pale stone dust, not resin
  await shot(page, 'pick', 'pick-mined');
  expect((await grime(page, 'pick')).key).toMatch(/\|w[34][0-9a-f]+$/);

  // rain in the open washes both off within about a minute (not under a roof)
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.weather = 'rain'; });
  await page.waitForFunction(() => {
    const w = window as unknown as { __tf: TF; __tfWorkGrime: WG; __tfHeldLook: HL };
    const id = w.__tf.state.activeId;
    return !w.__tfWorkGrime.of(id, 'axe') && !w.__tfWorkGrime.of(id, 'pick') && !/\|w\d/.test(w.__tfHeldLook.key);
  }, null, { timeout: 150_000, polling: 1000 });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-64: ?workgrime=0 keeps the axe clean', async () => {
  test.setTimeout(200_000);
  const { browser, page, errors } = await setup('?gpu=1&workgrime=0');
  await page.waitForFunction(() => !!(window as unknown as { __tfHeldLook?: HL }).__tfHeldLook?.key, null, { timeout: 30_000 });
  await goTo(page, 'tree', 'axe');
  for (let i = 0; i < 4; i++) { await act(page); await page.waitForTimeout(1500); }
  const g = await grime(page, 'axe');
  expect(g.hits).toBe(0);
  expect(g.key).not.toMatch(/\|w\d/);
  expect(errors).toEqual([]);
  await browser.close();
});
