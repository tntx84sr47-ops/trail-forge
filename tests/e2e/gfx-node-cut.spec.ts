import { test, expect, type Page } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-65 «the cut shows on the node», 956x440 on the iPhone path (iPhone UA, ?gpu=1). The hero chops a real tree with the
 * axe and mines a real rock with the pick (the game's own action command): a pale notch opens in the trunk on the hero's
 * side and widens with the work; pale fresh facets appear on the mined side of the rock. ?nodecut=0: nothing. The close-ups
 * look down at the cut from above the grass.
 * SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type NC = { stats: { trees: number; rocks: number; notches: number; facets: number; key: string }; sideOf(id: string): number | null; probe(id: string, a: number, atY?: number): { open: boolean; r: number; top: number; radius: number; ax: number; az: number; at: Aim | null } | null };
type Node = { id: string; x: number; z: number; hp: number; maxHp: number };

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
    if (st.companion) { st.companion.x = st.camp.x - 60; st.companion.z = st.camp.z + 60; }
    const j = st.companions?.jacqueline; if (j) { j.x = st.camp.x - 61; j.z = st.camp.z + 59; }
  });
  await cleanUi(o.page);
  await o.page.addStyleTag({ content: '#hud{display:none!important}' });
  return o;
}

/** Stands the hero 1.3 m on the +x side of node `id` with `tool` in the hand. */
const standAt = (page: Page, id: string, tool: string) => page.evaluate(([id, tool]) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const st = tf.state;
  const t = st.resources.find((r: Node) => r.id === id) as Node;
  const p = st.player.position;
  p.x = t.x + 1.3; p.z = t.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
  st.player.yaw = -Math.PI / 2;
  st.weather = 'clear';
  for (const a of st.animals ?? []) if (Math.hypot(a.x - p.x, a.z - p.z) < 14) { a.x = p.x + 30; a.z = p.z + 30; }
  for (const h of st.horses ?? []) if (!h.mounted) { h.x = p.x - 25; h.z = p.z - 25; } // the family horse follows: out of the frame
  tf.command({ type: 'hotbar', slot: st.hotbar.indexOf(tool) });
}, [id, tool] as const);

/** A whole `kind` node near the camp whose drawn trunk / rock is open on its +x side (no needles down to the ground). */
async function pick(page: Page, kind: string, tool: string): Promise<string> {
  const ids = await page.evaluate((kind) => {
    const st = (window as unknown as { __tf: TF }).__tf.state, c = st.camp;
    const all = st.resources.filter((r: Node & { kind: string }) => r.kind === kind && r.hp === r.maxHp && r.maxHp > 4);
    all.sort((a: Node, b: Node) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z));
    return all.slice(0, 20).map((r: Node) => r.id);
  }, kind);
  for (const id of ids) {
    await standAt(page, id, tool);
    await page.waitForTimeout(400);
    const [pr, up] = await page.evaluate((id) => {
      const nc = (window as unknown as { __tfNodeCut: NC }).__tfNodeCut;
      return [nc.probe(id, Math.PI / 2), nc.probe(id, Math.PI / 2, 1.1)];
    }, id);
    // a tree whose trunk is bare at the notch and above it (no pine needles down to the ground round the camera)
    if (pr?.open && (kind !== 'tree' || (pr.r < 0.5 && up?.open))) return id;
  }
  throw new Error(`no open ${kind} near the camp`);
}

const node = (page: Page, id: string) => page.evaluate((id) => (window as unknown as { __tf: TF }).__tf.state.resources.find((r: Node) => r.id === id) as Node, id);
const cut = (page: Page) => page.evaluate(() => (window as unknown as { __tfNodeCut?: NC }).__tfNodeCut?.stats ?? null);

/** Taps the action button until the node has lost `share` of its hp (it is never felled here). */
async function workTo(page: Page, id: string, share: number) {
  for (let i = 0; i < 60; i++) {
    const n = await node(page, id);
    if (1 - n.hp / n.maxHp >= share) return n;
    await page.evaluate(() => { const tf = (window as unknown as { __tf: TF }).__tf; tf.state.weather = 'clear'; tf.command({ type: 'action' }); });
    await page.waitForTimeout(1200);
  }
  return node(page, id);
}

type Aim = { x: number; y: number; z: number; nx: number; ny: number; nz: number };

/** Closes a story cutscene, steps the hero out of the frame and looks straight at the cut (or where it will be). */
async function shot(page: Page, id: string, name: string, tries = 3): Promise<void> {
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.command({ type: 'stopWork' });
    tf.state.timeOfDay = 0.45;
  });
  for (let i = 0; i < 4; i++) {
    await page.evaluate((id) => {
      for (const b of document.querySelectorAll('button')) if (/^(Skip|Пропустить)$/.test(b.textContent ?? '') && (b.parentElement as HTMLElement | null)?.style.zIndex === '900') b.click();
      const w = window as unknown as { __tf: TF; __tfNodeCut: NC & { aimOf(id: string): Aim | null } };
      const tf = w.__tf, st = tf.state;
      const n = st.resources.find((r: Node) => r.id === id) as Node;
      const p = st.player.position;
      p.x = n.x - 5; p.z = n.z + 5; p.y = tf.heightAt(p.x, p.z) + 0.1;
      for (const h of st.horses ?? []) if (!h.mounted) { h.x = n.x - 25; h.z = n.z - 25; }
      if (st.companion) { st.companion.x = n.x - 30; st.companion.z = n.z + 30; }
      const j = st.companions?.jacqueline; if (j) { j.x = n.x - 31; j.z = n.z + 29; }
      const at = w.__tfNodeCut.aimOf(id) ?? w.__tfNodeCut.probe(id, Math.PI / 2)?.at;
      if (!at) return;
      const rock = (st.resources.find((r: Node & { kind: string }) => r.id === id) as { kind: string }).kind === 'stone';
      const d = rock ? 0.75 : 0.9;
      const hn = Math.hypot(at.nx, at.nz) || 1;
      // out along the cut's horizontal normal, a little to the side and above: the cut fills the middle of the frame
      const sx = at.nx / hn, sz = at.nz / hn;
      tf.camAt([at.x + sx * d - sz * 0.25, at.y + (rock ? 0.85 : 0.45), at.z + sz * d + sx * 0.25], [at.x, at.y - (rock ? 0.05 : 0.04), at.z]);
    }, id);
    await page.waitForTimeout(900);
    if (!(await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /^(Skip|Пропустить)$/.test(b.textContent ?? ''))))) break;
  }
  const story = () => page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /^(Skip|Пропустить)$/.test(b.textContent ?? '')));
  if ((await story()) && tries > 0) {
    // a story line started meanwhile (it owns the camera): close it and frame again
    await page.evaluate(() => { for (const b of document.querySelectorAll('button')) if (/^(Skip|Пропустить)$/.test(b.textContent ?? '')) b.click(); });
    await page.waitForTimeout(1500);
    return shot(page, id, name, tries - 1);
  }
  await page.screenshot({ path: `docs/shots/gfx65-${name}-956x440.png` });
}

test('GFX-65: chopping opens a notch in the trunk on the hero side, mining leaves fresh facets on the rock', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await setup('?gpu=1&jac=0');
  await page.waitForFunction(() => !!(window as unknown as { __tfNodeCut?: NC }).__tfNodeCut, null, { timeout: 30_000 });

  const tree = await pick(page, 'tree', 'axe');
  await shot(page, tree, 'tree-whole');
  expect((await cut(page))!.notches).toBe(0);

  await standAt(page, tree, 'axe');
  await workTo(page, tree, 0.25);
  await page.waitForFunction((id) => (window as unknown as { __tfNodeCut: NC }).__tfNodeCut.stats.key.includes(id + ':'), tree, { timeout: 10_000 });
  const side = await page.evaluate((id) => (window as unknown as { __tfNodeCut: NC }).__tfNodeCut.sideOf(id), tree);
  expect(side).not.toBeNull();
  expect(Math.abs(Math.sin(side!) - 1)).toBeLessThan(0.05); // the hero stood on the node's +x side
  await page.waitForFunction(() => (window as unknown as { __tfNodeCut: NC }).__tfNodeCut.stats.notches === 1, null, { timeout: 10_000 });
  await shot(page, tree, 'tree-notch-start');

  await standAt(page, tree, 'axe');
  const deep = await workTo(page, tree, 0.7);
  expect(deep.hp).toBeGreaterThan(0);
  await page.waitForFunction((id) => /:(6|7)(,|$)/.test((window as unknown as { __tfNodeCut: NC }).__tfNodeCut.stats.key.split(',').find((k) => k.startsWith(id + ':')) ?? ''), tree, { timeout: 10_000 });
  await shot(page, tree, 'tree-notch-deep');

  const rock = await pick(page, 'stone', 'pick');
  // near the camp the stone nodes sit inside bigger decorative boulders (WORLD scatter) that hide the node's own rock:
  // move this one (state only, like the hero) to the bare GFX-15 spot by the camp, where nothing else stands
  await page.evaluate((id) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const n = st.resources.find((r: Node) => r.id === id) as Node & { y: number };
    n.x = st.camp.x + 9; n.z = st.camp.z - 9; n.y = tf.heightAt(n.x, n.z);
  }, rock);
  await shot(page, rock, 'rock-whole');
  await standAt(page, rock, 'pick');
  await workTo(page, rock, 0.7);
  await page.waitForFunction(() => (window as unknown as { __tfNodeCut: NC }).__tfNodeCut.stats.facets >= 4, null, { timeout: 10_000 });
  await shot(page, rock, 'rock-mined');
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-65: ?nodecut=0 draws no cut', async () => {
  test.setTimeout(200_000);
  const { browser, page, errors } = await setup('?gpu=1&jac=0&nodecut=0');
  const tree = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.resources.find((r: Node & { kind: string }) => r.kind === 'tree' && r.hp === r.maxHp && r.maxHp > 4).id as string);
  await standAt(page, tree, 'axe');
  await workTo(page, tree, 0.2);
  expect(await cut(page)).toBeNull();
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf && !(globalThis as { __tfNodeCut?: unknown }).__tfNodeCut)).toBe(true);
  expect(errors).toEqual([]);
  await browser.close();
});
