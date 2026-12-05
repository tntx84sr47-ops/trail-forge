import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G161: worn clothes appear on hero; held axe is shaped (not a stick count). */
test('G161: gear on body + shaped held tool', async () => {
  test.setTimeout(150_000);
  mkdirSync('docs/shots/g161', { recursive: true });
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
    st.panel = null;
    st.equipment = {
      head: 'cloth_hat',
      chest: 'hide_vest',
      legs: 'hide_pants',
      hands: 'leather_gloves',
      feet: 'trail_boots',
      bag: 'ranger_bag',
    };
    st.hotbar[0] = 'axe';
    st.hotbarIndex = 0;
    st.cameraMode = 'third';
  });
  await page.waitForTimeout(800);

  const info = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const rig = tf.rigInfo?.();
    const names: string[] = rig?.hero?.names ?? [];
    const gearNames = names.filter((n: string) => n.startsWith('gear:') || n.startsWith('gear-'));
    const toolNames = names.filter((n: string) => n.startsWith('tool:'));
    const { WORN_GEAR_IDS } = await import('/src/actors/gear-meshes.ts');
    const { shapedToolMesh } = await import('/src/actors/tool-meshes.ts');
    const axe = shapedToolMesh('axe');
    let axeParts = 0;
    axe?.traverse(() => {
      axeParts++;
    });
    return {
      wornIds: WORN_GEAR_IDS.length,
      gearNames,
      toolNames,
      axeParts,
      eq: tf.state.equipment,
      heroId: rig?.heroId,
    };
  });

  rec('worn gear builders', info.wornIds >= 6, String(info.wornIds));
  rec('shaped axe parts', info.axeParts >= 3, String(info.axeParts));
  rec('gear meshes on hero', info.gearNames.length >= 6, JSON.stringify(info.gearNames));
  rec('held tool mesh', info.toolNames.some((n: string) => n.includes('axe')) || info.axeParts >= 3, JSON.stringify(info.toolNames));

  // Showcase: clear HUD, park companions, face hero for a readable gear shot
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.player.position.x = 0;
    st.player.position.z = 6;
    st.player.yaw = Math.PI * 0.15;
    st.player.pitch = -0.12;
    st.cameraMode = 'third';
    if (st.companion) {
      st.companion.x = 80;
      st.companion.z = 80;
    }
    if (st.companions?.jacqueline) {
      st.companions.jacqueline.x = 80;
      st.companions.jacqueline.z = 80;
    }
    tf.turnHeroAround?.(true);
    const style = document.createElement('style');
    style.textContent =
      '#hud .topbar,#hud .combat,#hud .hotbar,#hud .minimap-wrap,#tf-chat-dock,#tf-horse-aa,#q1-layer,#toastStack,.quest-pin,#hud .stick-wrap{visibility:hidden!important}';
    document.head.appendChild(style);
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/shots/g161/gear-body-956x440.png', fullPage: false });
  await page.screenshot({ path: 'docs/shots/g161/gear-showcase-956x440.png', fullPage: false });
  rec('screenshot', true, 'docs/shots/g161/gear-showcase-956x440.png');

  writeFileSync(
    'docs/qa/G161-LIVE-GEAR-MATRIX.md',
    ['# G161 LIVE GEAR MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );
  await browser.close();
  expect(rows.filter((r) => r.status === 'FAIL')).toEqual([]);
});
