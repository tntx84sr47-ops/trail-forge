import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G90: RU inventory — «Рюкзак» / Защита·Тепло·Ячейки / slot labels / pick hint / item names.
 * Emulation 956x440 RU.
 */
test('G90: RU inventory panel copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g90', { recursive: true });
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
  await page.waitForTimeout(1200);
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
    st.inventory = [
      { id: 'wood', qty: 5 },
      { id: 'axe', qty: 1 },
      { id: 'meat', qty: 3 },
    ];
  });
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(500);

  const read = () => page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const sum = root?.querySelector('.inv-sum')?.textContent ?? '';
    const hint = root?.querySelector('.inv-hint')?.textContent ?? '';
    const slots = [...(root?.querySelectorAll('.gear-slot small') ?? [])].map((e) => e.textContent ?? '');
    const cells = [...(root?.querySelectorAll('[data-inv] small') ?? [])].map((e) => e.textContent ?? '');
    return { h, sum, hint, slots, cells, panel: (window as any).__tf.state.panel };
  });
  const items = await read(); // Items tab (default): hint + bag cells
  await page.locator('[data-inv-tab="gear"]').click();
  await page.waitForTimeout(300);
  const worn = await read(); // Worn tab: armour / warmth line + slot labels
  const inv = { ...items, sum: worn.sum, slots: worn.slots };
  await page.locator('[data-inv-tab="items"]').click();
  await page.waitForTimeout(300);
  rec('panel inventory', inv.panel === 'inventory');
  rec('Рюкзак', /Рюкзак/.test(inv.h), inv.h);
  rec('Защита/Тепло/Ячейки', /Защита/.test(inv.sum) && /Тепло/.test(inv.sum) && /Ячейки/.test(inv.sum), inv.sum);
  rec('pick hint', /Нажми на предмет/.test(inv.hint), inv.hint);
  rec('slot labels RU', slotsRu(inv.slots), inv.slots.join('|'));
  rec('item names RU', inv.cells.some((t) => /Дерево|Топор|Мясо/.test(t)), inv.cells.join('|'));
  await page.screenshot({ path: 'docs/shots/g90/956x440-ru-inventory.png' });

  // Click first inventory cell → action card
  await page.locator('[data-inv="0"]').click();
  await page.waitForTimeout(400);
  const card = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const text = root?.querySelector('.inv-card')?.innerText ?? '';
    const craft = root?.querySelector('[data-open-craft]')?.textContent ?? '';
    return { text, craft };
  });
  rec('action card RU', /[А-Яа-яЁё]/.test(card.text), card.text.slice(0, 160));
  rec('craft open RU', /Крафт/.test(card.craft), card.craft);
  await page.screenshot({ path: 'docs/shots/g90/956x440-ru-inventory-card.png' });

  writeFileSync(
    'docs/qa/g90-inventory-ru.json',
    JSON.stringify({ rows, inv, card, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});

function slotsRu(slots: string[]): boolean {
  return slots.some((t) => /Голова|Тело|Ноги|Руки|Обувь|Сумка/.test(t));
}
