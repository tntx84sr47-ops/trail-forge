import { test, expect, chromium } from '@playwright/test';

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];

async function boot(page: import('@playwright/test').Page) {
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
    // Skip tutorial quickly
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });
  await page.waitForTimeout(600);
}

for (const [tag, size] of [
  ['844', { width: 844, height: 390 }],
  ['932', { width: 932, height: 430 }],
] as const) {
  test(`F3 HUD buttons do not overlap @${tag}`, async () => {
    test.setTimeout(120_000);
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const page = await browser.newPage({ viewport: size });
    await boot(page);
    const hits = await page.evaluate(() => {
      const sel = [
        '.orb.attack',
        '.orb.jump',
        '.orb.crouch',
        '.orb.party',
        '.orb.skill:not([hidden])',
        '.orb.fire:not([hidden])',
        '#tutSkip:not([hidden])',
        '.tutorial:not([hidden])',
        '.thought-cloud[data-a1="craft"]',
        '.gather-hold',
        '.wp-hold',
      ];
      const boxes: { id: string; r: DOMRect }[] = [];
      for (const s of sel) {
        document.querySelectorAll(s).forEach((el, i) => {
          const h = el as HTMLElement;
          if (h.hidden || h.getClientRects().length === 0) return;
          const r = h.getBoundingClientRect();
          if (r.width < 2 || r.height < 2) return;
          boxes.push({ id: `${s}#${i}`, r });
        });
      }
      const bad: string[] = [];
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!;
          const b = boxes[j]!;
          // thought vs gather hold is the known bad pair we forbid
          const ar = a.r;
          const br = b.r;
          const overlaps = !(ar.right <= br.left || ar.left >= br.right || ar.bottom <= br.top || ar.top >= br.bottom);
          if (overlaps) bad.push(`${a.id} ∩ ${b.id}`);
        }
      }
      return { bad, n: boxes.length };
    });
    expect(hits.n).toBeGreaterThan(3);
    expect(hits.bad, hits.bad.join('; ')).toEqual([]);
    await browser.close();
  });
}
