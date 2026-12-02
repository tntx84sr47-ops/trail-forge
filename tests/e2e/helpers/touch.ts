import { chromium, type Page, type CDPSession } from '@playwright/test';

export const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];
export const APP = process.env.TF_APP ?? 'http://127.0.0.1:4851/';

export type Pt = { x: number; y: number };
export type Finger = Pt & { id: number };

export async function launch(viewport = { width: 844, height: 390 }, query = '') {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, {
    timeout: 90_000,
  });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void } }).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
  });
  const cdp = await context.newCDPSession(page);
  return { browser, context, page, cdp };
}

export async function touch(cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', fingers: Finger[]) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: fingers.map((f) => ({ x: f.x, y: f.y, id: f.id })) });
}

export async function tap(cdp: CDPSession, p: Pt, holdMs = 60) {
  await touch(cdp, 'touchStart', [{ ...p, id: 1 }]);
  await new Promise((r) => setTimeout(r, holdMs));
  await touch(cdp, 'touchEnd', []);
}

export async function swipe(cdp: CDPSession, from: Pt, to: Pt, steps = 12, id = 1) {
  await touch(cdp, 'touchStart', [{ ...from, id }]);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await touch(cdp, 'touchMove', [{ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, id }]);
    await new Promise((r) => setTimeout(r, 16));
  }
  await touch(cdp, 'touchEnd', []);
}

export async function centerOf(page: Page, selector: string): Promise<Pt> {
  const r = await page.evaluate((s) => {
    const el = document.querySelector(s) as HTMLElement | null;
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }, selector);
  if (!r) throw new Error('no element ' + selector);
  return r;
}
