import { test, expect, type Page } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-18 damaged and weathered buildings show it, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A row of wood walls
 * at 100 %, 60 %, 30 % and 10 % of full durability (each on its foundation), a stone wall at 30 % and a crate at 10 %, in the
 * camp yard of a Hardcore world (the only mode that goes below a quarter). Checks: the
 * overlay layer draws weathering (stage 1), cracks (2) and holes (3) on the right pieces and none on the sound wall; a real
 * `buildRepair` (+40 %) moves the 10 % wall up to weathered; ?bdamage=0 draws nothing. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type BD = { counts: number[]; quads: { uid: string; stage: number }[] };

async function setup(query: string, hardcore = true) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate((hc) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    // Hardcore (an adult world) is the only mode where decay and blows go below a quarter (collapse-rules decayFloor);
    // there unsupported walls fall, so each wall stands on its own foundation.
    st.familyMode = !hc;
    st.parental = { ...(st.parental ?? {}), hardcoreUnlocked: hc };
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const bx = st.camp.x + 4, bz = st.camp.z - 10;
    const y = (x: number, z: number) => tf.heightAt(x, z);
    const row: [string, string, string, number, number][] = [
      ['gfx18-w100', 'wall', 'wood', 1.0, 0],
      ['gfx18-w60', 'wall', 'wood', 0.6, 2.05],
      ['gfx18-w30', 'wall', 'wood', 0.3, 4.1],
      ['gfx18-w10', 'wall', 'wood', 0.1, 6.15],
      ['gfx18-s30', 'wall', 'stone', 0.3, 8.2],
    ];
    const full: Record<string, number> = { wood: 100, stone: 300 };
    st.builds = st.builds.filter((b: { uid: string }) => !b.uid.startsWith('gfx18-'));
    for (const [uid, id, mat, share, dx] of row) {
      const x = bx + dx, z = bz, g = y(x, z);
      st.builds.push({ uid: `${uid}-f`, id: 'foundation', mat, x, y: g, z, rot: 0, owner: st.activeId, access: 'family' });
      st.builds.push({ uid, id, mat, x, y: g + 0.25, z, rot: 0, hp: full[mat]! * share, owner: st.activeId, access: 'family' });
    }
    st.builds.push({ uid: 'gfx18-crate', id: 'crate', mat: 'wood', x: bx + 3, y: y(bx + 3, bz + 1.6), z: bz + 1.6, rot: 0.3, hp: 10, owner: st.activeId, access: 'family', store: { slots: [] } });
    const p = st.player.position;
    p.x = bx - 7; p.z = bz + 9; p.y = y(p.x, p.z) + 0.1; // off the left of the shots (the companions follow)
    for (const a of st.animals ?? []) if (Math.hypot(a.x - p.x, a.z - p.z) < 20) { a.x = p.x + 40; a.z = p.z + 40; }
  }, hardcore);
  await o.page.waitForTimeout(1200);
  return o;
}

const read = (page: Page) => page.evaluate(() => {
  const B = (window as unknown as { __tfBuildDamage?: BD }).__tfBuildDamage;
  if (!B) return null;
  const by: Record<string, number> = {};
  for (const q of B.quads) by[q.uid] = q.stage;
  return { counts: [...B.counts], by };
});

/** The row from in front (+z side, the walls face ±z), a little above eye height. */
const view = (page: Page, dx = 4.1, dist = 6.5, up = 1.9) =>
  page.evaluate(([dx, dist, up]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const x = st.camp.x + 4 + dx, z = st.camp.z - 10;
    const y = tf.heightAt(x, z);
    tf.camAt([x + 0.6, y + up, z + dist], [x, y + 1.1, z]);
  }, [dx, dist, up] as const);

test('GFX-18: damaged buildings show weathering, cracks and holes; repair clears it; ?bdamage=0 off', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  const r = (await read(page))!;
  expect(r).not.toBeNull();
  expect(r.by['gfx18-w100']).toBeUndefined();
  expect(r.by['gfx18-w60']).toBe(1);
  expect(r.by['gfx18-w30']).toBe(2);
  expect(r.by['gfx18-w10']).toBe(3);
  expect(r.by['gfx18-s30']).toBe(2);
  expect(r.by['gfx18-crate']).toBe(3);
  expect(r.counts.slice(1)).toEqual([2, 4, 2 + 4]);
  await cleanUi(page);
  await view(page);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/gfx18-walls-row-956x440.png' });
  await view(page, 6.15, 2.6, 1.5);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/gfx18-wall-broken-956x440.png' });
  await view(page, 8.2, 2.8, 1.5);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/gfx18-stone-cracked-956x440.png' });

  // A real repair (+40 % of full, one wood): the 10 % wall becomes weathered (50 %).
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const w = st.builds.find((b: { uid: string }) => b.uid === 'gfx18-w10');
    const p = st.player.position;
    p.x = w.x; p.z = w.z + 1.6; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const row = st.inventory.find((r: { id: string; uid?: string }) => r.id === 'wood' && !r.uid);
    if (row) row.qty += 2; else st.inventory.push({ id: 'wood', qty: 2 });
    tf.command({ type: 'buildRepair', uid: 'gfx18-w10' });
  });
  await page.waitForFunction(() => (window as unknown as { __tfBuildDamage: BD }).__tfBuildDamage.quads.some((q) => q.uid === 'gfx18-w10' && q.stage === 1), null, { timeout: 15_000 });
  const hp = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.builds.find((b: { uid: string }) => b.uid === 'gfx18-w10').hp);
  expect(hp).toBeGreaterThan(45); // 10 + 40, minus a little decay since
  expect(hp).toBeLessThanOrEqual(50);
  expect(errors).toEqual([]);
  await browser.close();

  // Family: decay never takes a piece below a quarter, so the 10 % wall is lifted to 25 % and shows cracks, never holes.
  const fam = await setup('?gpu=1', false);
  await fam.page.waitForFunction(() => (window as unknown as { __tfBuildDamage: BD }).__tfBuildDamage.quads.some((q) => q.uid === 'gfx18-w10'), null, { timeout: 15_000 });
  const f = (await read(fam.page))!;
  expect(f.by['gfx18-w10']).toBe(2);
  expect(f.counts[3]).toBe(0);
  await fam.browser.close();

  const off = await setup('?gpu=1&bdamage=0');
  expect(await read(off.page)).toBeNull();
  expect(await off.page.evaluate(() => !!(window as unknown as { __tf: { scene?: { getObjectByName(n: string): unknown } } }).__tf.scene?.getObjectByName('build-damage-1'))).toBe(false);
  await off.browser.close();
});
