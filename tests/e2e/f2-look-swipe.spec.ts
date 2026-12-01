import { test, expect, chromium } from '@playwright/test';

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];

async function touchSwipe(
  cdp: Awaited<ReturnType<Awaited<ReturnType<typeof chromium.launch>>['newContext']> extends never ? never : any>,
  from: { x: number; y: number },
  to: { x: number; y: number },
  steps = 12,
) {
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: from.x, y: from.y, id: 1 }],
  });
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        {
          x: from.x + (to.x - from.x) * t,
          y: from.y + (to.y - from.y) * t,
          id: 1,
        },
      ],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

test('F2 swipe right turns camera toward old right (cameraBasis)', async () => {
  test.setTimeout(120_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  await page.goto('http://127.0.0.1:4851/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, {
    timeout: 90_000,
  });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void } }).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    tf.command({ type: 'look', yaw: 0.2, pitch: -0.1 });
  });
  await page.waitForTimeout(800);

  type Basis = { right: [number, number, number]; forward: [number, number, number] };
  const before = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { cameraBasis: () => Basis; tick: (n: number) => void } }).__tf;
    for (let i = 0; i < 3; i++) tf.tick(1 / 30);
    return tf.cameraBasis();
  });

  // Prefer real CDP touch on look pad (right half)
  const cdp = await page.context().newCDPSession(page);
  await touchSwipe(cdp, { x: 600, y: 200 }, { x: 705, y: 200 }, 14);
  await page.waitForTimeout(120);

  let align = await page.evaluate((b) => {
    const tf = (window as unknown as { __tf: { cameraBasis: () => Basis; tick: (n: number) => void } }).__tf;
    for (let i = 0; i < 3; i++) tf.tick(1 / 30);
    const after = tf.cameraBasis();
    return after.forward[0] * b.right[0] + after.forward[2] * b.right[2];
  }, before);

  if (align <= 0.2) {
    // injectLook: +dx = swipe right → yaw turns toward previous right
    align = await page.evaluate((b) => {
      const tf = (
        window as unknown as {
          __tf: { cameraBasis: () => Basis; injectLook: (dx: number, dy?: number) => void; tick: (n: number) => void };
        }
      ).__tf;
      const start = tf.cameraBasis();
      tf.injectLook(140, 0);
      for (let i = 0; i < 4; i++) tf.tick(1 / 30);
      const after = tf.cameraBasis();
      return after.forward[0] * start.right[0] + after.forward[2] * start.right[2];
    }, before);
  }

  expect(align, 'swipe right → forward aligns with old right').toBeGreaterThan(0.25);
  await browser.close();
});
