import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-40 a crate shows who can open it, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). Three built crates beside the
 * camp, set with the real buildAccess command (the owner at each crate): personal → a padlock through the hasp, family →
 * a wooden peg, public → the hasp hangs open. Switching the padlocked one to family turns the lock into a peg.
 * ?cratelock=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type CL = { looks: Record<string, string>; counts(): { hasp: number; padlock: number; peg: number }; forced: boolean | null };
const UIDS = ['gfx40-a', 'gfx40-b', 'gfx40-c'];
const ACCESS = ['personal', 'family', 'public'];

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const at = await o.page.evaluate((uids) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15; // open ground (GFX-31 probe)
    uids.forEach((uid, i) => {
      const x = x0 + i * 1.5;
      st.builds.push({ uid, id: 'crate', mat: 'wood', x, y: tf.heightAt(x, z0), z: z0, rot: Math.PI, owner: st.activeId, store: { slots: [] } }); // fronts face −z (a rock lies on the +z side)
    });
    for (const c of Object.values(st.companions ?? {}) as { x: number; z: number }[]) { c.x = x0 - 20; c.z = z0 - 20; }
    if (st.companion) { st.companion.x = x0 - 21; st.companion.z = z0 - 19; }
    (window as unknown as { __tfCrateLock: CL }).__tfCrateLock.forced = true; // over the decor budget on SwiftShader
    return { x0, z0 };
  }, UIDS);
  await o.page.waitForTimeout(800);
  return { ...o, ...at };
}
/** The real command, with the owner standing at the crate. */
const setAccess = (page: Page, uid: string, access: string, x: number, z: number) => page.evaluate(({ uid, access, x, z }) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const st = tf.state;
  const p = st.player.position; p.x = x; p.z = z - 1.1; p.y = tf.heightAt(p.x, p.z) + 0.1;
  tf.command({ type: 'buildAccess', uid, access });
  return st.builds.find((b: { uid: string }) => b.uid === uid).access;
}, { uid, access, x, z });
const drawn = (page: Page) => page.evaluate(() => {
  const c = (window as unknown as { __tfCrateLock: CL }).__tfCrateLock;
  return { looks: c.looks, n: c.counts() };
});

test('GFX-40: personal → padlock, family → peg, public → open hasp, set by buildAccess; ?cratelock=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, x0, z0 } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  for (let i = 0; i < 3; i++) expect(await setAccess(page, UIDS[i]!, ACCESS[i]!, x0 + i * 1.5, z0)).toBe(ACCESS[i]);
  await page.waitForFunction((u) => (window as unknown as { __tfCrateLock: CL }).__tfCrateLock.looks[u] === 'padlock', UIDS[0], { timeout: 10_000 });
  await page.waitForTimeout(600);
  const d = await drawn(page);
  console.log('GFX-40 locks', JSON.stringify(d));
  expect(d.looks[UIDS[0]!]).toBe('padlock');
  expect(d.looks[UIDS[1]!]).toBe('peg');
  expect(d.looks[UIDS[2]!]).toBe('open');
  expect(d.n).toEqual({ hasp: 3, padlock: 1, peg: 1 });

  // Shot: the three fronts (crate-local +z, world −z here), close.
  await page.evaluate(({ x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    // The hero waits behind the camera (the layer draws crates within 20 m of the hero).
    const p = st.player.position; p.x = x0 - 7; p.z = z0 - 7; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const j = st.companions?.jacqueline; if (j) { j.x = x0 - 18; j.z = z0 - 12; }
    for (const h of (st.horses ?? []) as { x?: number; z?: number; position?: { x: number; z: number } }[]) { const q = h.position ?? h; q.x = x0 + 22; q.z = z0 - 22; }
    const cx = x0 + 0.35, ez = z0 - 3.0; // the crates left of centre: the HUD buttons sit on the right
    tf.camAt([cx, tf.heightAt(cx, ez) + 1.05, ez], [cx, tf.heightAt(cx, z0) + 0.55, z0 - 0.4]);
  }, { x0, z0 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx40-crate-lock.png' });

  // The owner opens the padlocked crate to the family: the padlock becomes a peg.
  expect(await setAccess(page, UIDS[0]!, 'family', x0, z0)).toBe('family');
  await page.waitForFunction((u) => (window as unknown as { __tfCrateLock: CL }).__tfCrateLock.looks[u] === 'peg', UIDS[0], { timeout: 10_000 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&cratelock=0');
  await off.page.waitForTimeout(800);
  expect(await off.page.evaluate(() => (window as unknown as { __tfCrateLock: CL }).__tfCrateLock.counts().hasp)).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
