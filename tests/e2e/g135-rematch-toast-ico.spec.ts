import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G135: child-mode rematch toast shows a big material icon (COMBAT ask).
 * Emulation 956x440 RU — browser evidence, not a physical phone.
 */
test('G135: kid rematch toast big item icon', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g135', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tf.locale', 'ru');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1000);

  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.childMode = true;
    document.getElementById('hud')?.classList.add('child-mode');
  });
  await page.waitForTimeout(400);

  // Inject one toast into the next drainEvents so main.ts calls hud.toast (no Lead hook).
  const injected = await page.evaluate(() => {
    const g = (window as any).__TF?.game ?? (window as any).__tf?.game;
    if (!g?.drainEvents) return false;
    const orig = g.drainEvents.bind(g);
    g.drainEvents = () => {
      const evs = orig();
      evs.push({ type: 'toast', key: 'toast.rematch_reward', args: { item: 'wood', qty: 2 } });
      g.drainEvents = orig;
      return evs;
    };
    return true;
  });
  rec('inject drainEvents', injected);
  await page.waitForTimeout(1200);

  const toast = await page
    .waitForFunction(
      () => {
        const items = [...document.querySelectorAll('.toast-item')];
        const el = [...items].reverse().find((n) => n.querySelector('.tf-rematch-ico')) as HTMLElement | undefined;
        if (!el) return null;
        const ico = el.querySelector('.tf-rematch-ico');
        const box = ico?.getBoundingClientRect();
        return {
          html: el.innerHTML.slice(0, 280),
          text: el.textContent ?? '',
          hasIco: !!ico,
          icoH: box ? Math.round(box.height) : 0,
        };
      },
      null,
      { timeout: 20_000 },
    )
    .then((h) => h.jsonValue())
    .catch(() => null);

  rec('toast shown', !!toast, JSON.stringify(toast));
  rec('big ico class', !!toast?.hasIco, toast?.html);
  rec('ico tall enough', (toast?.icoH ?? 0) >= 28, String(toast?.icoH));
  rec('RU kid copy', /Молодец|дерево/i.test(toast?.text ?? ''), toast?.text);

  await page.screenshot({ path: 'docs/shots/g135/956x440-ru-rematch-kid.png' });
  writeFileSync('docs/qa/g135-rematch-toast-ico.json', JSON.stringify({ rows, toast }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
