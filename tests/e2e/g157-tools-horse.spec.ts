import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

test('G157: shaped hotbar tools + horse bag command', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots/g157', { recursive: true });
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
  await page.waitForTimeout(500);

  const info = await page.evaluate(async () => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'high' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;

    const { SHAPED_TOOLS, shapedToolMesh } = await import('/src/actors/tool-meshes.ts');
    const need = ['axe', 'pick', 'sickle', 'lasso', 'dart_rifle', 'hammer'];
    const shapes: Record<string, number> = {};
    for (const id of need) {
      const m = shapedToolMesh(id);
      let n = 0;
      m?.traverse(() => {
        n++;
      });
      shapes[id] = n;
    }

    // Hold axe on hero
    const axeSlot = st.hotbar.findIndex((x: string) => x === 'axe');
    if (axeSlot >= 0) tf.command({ type: 'hotbar', slot: axeSlot });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const h = st.horses.find((x: { tamed: boolean }) => x.tamed) ?? st.horses[0];
    if (h) {
      h.tamed = true;
      tf.command({ type: 'horseBagPut', item: 'wood', qty: 1 }); // may fail if no wood
      const inv = st.inventory.find((x: { id: string }) => x.id === 'wood');
      if (!inv) st.inventory.push({ id: 'wood', qty: 12 });
      else inv.qty = Math.max(inv.qty, 12);
      tf.command({ type: 'horseBagPut', item: 'wood', qty: 8 });
    }

    return {
      shaped: SHAPED_TOOLS,
      shapes,
      bag: h?.bag,
      bagWeight: h?.bagWeight,
      hp: h?.hp,
      maxHp: h?.maxHp,
    };
  });

  await page.screenshot({ path: 'docs/shots/g157/tools-horse-956x440.png' });
  for (const id of ['axe', 'pick', 'sickle', 'lasso']) {
    rec(`shaped_${id}`, (info.shapes[id] ?? 0) >= 2, JSON.stringify(info.shapes[id]));
  }
  rec('horse_hp', typeof info.hp === 'number' && info.hp === info.maxHp, JSON.stringify({ hp: info.hp, maxHp: info.maxHp }));
  rec('horse_bag_wood', Array.isArray(info.bag) && info.bag.some((r: { id: string; qty: number }) => r.id === 'wood' && r.qty >= 8), JSON.stringify(info.bag));
  rec('bag_weight', (info.bagWeight ?? 0) > 0, String(info.bagWeight));

  const fail = rows.filter((r) => r.status === 'FAIL');
  writeFileSync(
    'docs/qa/g157-tools-horse.md',
    ['# G157 tools + horse bag', '', ...rows.map((r) => `- ${r.status} ${r.check}${r.note ? ` — ${r.note}` : ''}`), ''].join('\n'),
  );
  await browser.close();
  expect(fail, fail.map((f) => f.check).join(', ')).toEqual([]);
});
