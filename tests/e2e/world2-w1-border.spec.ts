import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';
import path from 'node:path';

/**
 * T-36 W1 — no visible popping at a culling sector border (client/src/render/world2/sector-cull.ts).
 * Walk out of the camp along the road 1 m at a time until the culler repacks its visible cells (a border
 * crossing). Shots just before and just after the crossing make the pair. At the "after" pose the frame with
 * culling is compared with the same frame and every cell drawn (`__tfCull.off`). Wind keeps the grass moving
 * between two shots, so the culled-vs-full difference is measured against two culled shots of the same pose
 * (the noise floor). The culler must add no more than that.
 */
type TF = { state: any; tick: (dt: number) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Cull = { changes: number; off: boolean; visibleCells: number; cells: number; drawn: number; instances: number };

async function frames(page: Page, n: number) {
  await page.evaluate(
    (n) =>
      new Promise<void>((res) => {
        let k = 0;
        const f = () => (++k >= n ? res() : requestAnimationFrame(f));
        requestAnimationFrame(f);
      }),
    n,
  );
}

async function place(page: Page, p: { x: number; z: number; yaw: number }) {
  await page.evaluate((p) => {
    const t = (window as unknown as { __tf: TF }).__tf;
    const pl = t.state.player;
    pl.position.x = p.x;
    pl.position.z = p.z;
    pl.velocity.x = pl.velocity.z = 0;
    pl.yaw = p.yaw;
    t.tick(0.05);
  }, p);
}

/** Share of pixels whose largest channel difference is above 24 (of 255), computed in the page. */
async function diff(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(
    async ([a, b]) => {
      const load = async (s: string) => {
        const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
        const cv = new OffscreenCanvas(img.width, img.height);
        const g = cv.getContext('2d')!;
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, img.width, img.height).data;
      };
      const [pa, pb] = await Promise.all([load(a), load(b)]);
      let n = 0;
      for (let i = 0; i < pa.length; i += 4) {
        const d = Math.max(Math.abs(pa[i]! - pb[i]!), Math.abs(pa[i + 1]! - pb[i + 1]!), Math.abs(pa[i + 2]! - pb[i + 2]!));
        if (d > 24) n++;
      }
      return n / (pa.length / 4);
    },
    [a.toString('base64'), b.toString('base64')] as const,
  );
}

test('world2-w1: crossing a culling sector border shows no popping', async () => {
  test.setTimeout(600_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.addStyleTag({ content: '#q1-scene{display:none!important} #hud,.hud,#joystick{visibility:hidden!important}' });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.waitForTimeout(2500);

  const mod = '/@fs' + path.resolve('shared/terrain.ts');
  const line = await page.evaluate(
    async ([mod]) => {
      const t = (window as unknown as { __tf: TF }).__tf;
      const { createHeightContext } = await import(/* @vite-ignore */ mod as string);
      const w = createHeightContext(t.state.seed, t.state.mapId, 2).world2;
      const r = w.path('camp', w.villages[0].id, { openGates: true });
      // the road out of the camp as 1 m steps, looking along it
      const pts: { x: number; z: number; yaw: number }[] = [];
      for (let i = 1; i < r.points.length && pts.length < 120; i++) {
        const a = r.points[i - 1];
        const b = r.points[i];
        const L = Math.hypot(b.x - a.x, b.z - a.z);
        const yaw = Math.atan2(b.x - a.x, b.z - a.z);
        for (let s = 0; s < L && pts.length < 120; s += 1) pts.push({ x: a.x + ((b.x - a.x) * s) / L, z: a.z + ((b.z - a.z) * s) / L, yaw });
      }
      return pts;
    },
    [mod] as const,
  );
  expect(line.length).toBeGreaterThan(20);

  const cull = () => page.evaluate(() => ({ ...(window as unknown as { __tfCull: Cull }).__tfCull }));
  // find the first step after the camera has settled where the visible cell set changes
  await place(page, line[0]!);
  await frames(page, 8);
  let cross = -1;
  for (let i = 1; i < line.length && cross < 0; i++) {
    const before = (await cull()).changes;
    await place(page, line[i]!);
    await frames(page, 3);
    if ((await cull()).changes > before && i > 4) cross = i;
  }
  expect(cross, 'a sector border on the first 120 m of road').toBeGreaterThan(0);

  const settle = async () => {
    await frames(page, 6);
    await page.waitForTimeout(1500);
  };
  await place(page, line[cross - 1]!);
  await settle();
  const a = await page.screenshot({ path: 'docs/shots/world2-w1-border-before.png' });
  const ca = await cull();
  await place(page, line[cross]!);
  await settle();
  const b = await page.screenshot({ path: 'docs/shots/world2-w1-border-after.png' });
  const cb = await cull();
  // W29: the noise floor is measured over the same settle interval as the full frame (wind, animals and walkers move
  // meanwhile); before, b2 was shot right after b while the full frame came 1.5 s later — and `off` threw in the culler,
  // so that "full" frame was never drawn and the check compared two culled frames.
  await settle();
  const b2 = await page.screenshot();
  await page.evaluate(() => ((window as unknown as { __tfCull: Cull }).__tfCull.off = true));
  await settle();
  const full = await page.screenshot();
  const cf = await cull();
  await page.evaluate(() => ((window as unknown as { __tfCull: Cull }).__tfCull.off = false));

  const noise = await diff(page, b, b2);
  const culled = await diff(page, b2, full);
  const step = await diff(page, a, b);
  console.log(
    `border at road step ${cross} m: cells ${ca.visibleCells}/${ca.cells} → ${cb.visibleCells}/${cb.cells} (all: ${cf.visibleCells}); ` +
      `instances drawn ${cb.drawn} of ${cb.instances} (all: ${cf.drawn}); pixels changed: 1 m step ${(step * 100).toFixed(2)} %, ` +
      `noise (same pose) ${(noise * 100).toFixed(2)} %, culled vs every cell ${(culled * 100).toFixed(2)} %`,
  );
  expect(cb.visibleCells).toBeLessThan(cf.visibleCells); // the culler really culls here
  expect(cf.drawn).toBeGreaterThan(cb.drawn); // W29: the full reference really drew more
  expect(culled).toBeLessThanOrEqual(noise + 0.002);
  await browser.close();
});
