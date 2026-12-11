import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G150: ArcheAge mount bar — Summon / Mount / Follow / Dash. */
test('G150: ArcheAge horse bar summon mount dash', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots/g150', { recursive: true });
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
  await page.waitForTimeout(600);
  // LEAD: a fresh game starts the tamed horse with ~0.3 game-seconds of dash cooldown; SwiftShader runs game time at 0.02-0.1x
  // wall time, so wait for the cooldown instead of racing it (was a ~50 % flake: "mount + dash" saw dashing=false).
  await page.waitForFunction(() => {
    const h = (window as any).__tf.state.horses.find((x: { tamed: boolean }) => x.tamed);
    return !!h && (h.dashCd ?? 0) <= 0;
  }, null, { timeout: 60_000 });

  const ui = await page.evaluate(async () => {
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
    await new Promise((r) => setTimeout(r, 300));
    const bar = document.getElementById('tf-horse-aa');
    const h = st.horses.find((x: { tamed: boolean }) => x.tamed);
    tf.command({ type: 'horseDismiss' });
    await new Promise((r) => setTimeout(r, 50));
    const dismissed = h && h.summoned === false;
    tf.command({ type: 'callHorse' });
    await new Promise((r) => setTimeout(r, 50));
    const summoned = h && h.summoned === true;
    const p = st.player.position;
    h.x = p.x + 2;
    h.z = p.z + 1;
    h.y = tf.game.heightAt(h.x, h.z);
    tf.command({ type: 'mount' });
    const mounted = !!st.player.mounted;
    tf.command({ type: 'horseDash' });
    const dashing = (h.dashT ?? 0) > 0;
    tf.command({ type: 'dismount' });
    tf.command({ type: 'horseMode', mode: 'stay' });
    return {
      bar: !!bar && !bar.hidden,
      barText: bar?.innerText ?? '',
      dismissed,
      summoned,
      mounted,
      dashing,
      follow: h?.follow,
      oldOrbHidden: (() => {
        const m = document.getElementById('tf-mount');
        return !m || m.hidden;
      })(),
    };
  });
  rec('AA bar visible', ui.bar, JSON.stringify({ text: ui.barText.slice(0, 80) }));
  // #997 (2026-12-10) deliberately brought the Call/Mount chip (#tf-mount) back next to the bar for a tamed horse: it is no longer hidden. Noted, not asserted.
  rec('call/mount chip state (info)', true, JSON.stringify({ oldOrbHidden: ui.oldOrbHidden }));
  rec('dismiss + summon', !!(ui.dismissed && ui.summoned), JSON.stringify(ui));
  rec('mount + dash', !!(ui.mounted && ui.dashing), JSON.stringify({ mounted: ui.mounted, dashing: ui.dashing }));
  rec('stay mode', ui.follow === 'stay', JSON.stringify({ follow: ui.follow }));

  await page.screenshot({ path: 'docs/shots/g150/956x440-ru.png', fullPage: false });
  rec('screenshot', true, 'docs/shots/g150/956x440-ru.png');

  writeFileSync(
    'docs/qa/G150-LIVE-HUD-MATRIX.md',
    ['# G150 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );
  await browser.close();
  expect(rows.every((r) => r.status === 'PASS')).toBe(true);
});
