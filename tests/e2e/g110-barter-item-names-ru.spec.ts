import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G110: RU barter rows show item names (Дерево/Камень), not raw ids.
 * Emulation 956x440 RU. Action → Торговать.
 */
test('G110: RU barter item names localized', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g110', { recursive: true });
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
    tf.goVillageCenter('lakeside');
  });
  await page.waitForTimeout(600);
  const cdp = await context.newCDPSession(page);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.game.state;
    const n = st.npcs.find(
      (x: any) => !x.hostile && x.role !== 'child' && x.role !== 'elder' && x.profession !== 'child' && x.profession !== 'elder' && x.villageId === 'lakeside',
    );
    (window as any).__npcId = n?.id;
    st.inventory = [
      { id: 'wood', qty: 40 },
      { id: 'stone', qty: 20 },
      { id: 'axe', qty: 1, uid: 'axe-g110', g: 1, dur: 70 },
    ];
    const v = st.villages.find((x: any) => x.id === 'lakeside');
    if (v) for (const k of ['wood', 'stone', 'fiber', 'food', 'hide', 'tools', 'goods']) v.stock[k] = Math.max(v.stock[k] ?? 0, 80);
    if (n) {
      st.player.position.x = n.x + 1.6;
      st.player.position.z = n.z;
      st.player.position.y = tf.game.heightAt(n.x, n.z) + 1;
    }
  });

  let opened = false;
  for (let i = 0; i < 8 && !opened; i++) {
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    await page.waitForTimeout(200);
    await tap(cdp, await centerOf(page, '[data-btn="action"]'), 80);
    await page.waitForTimeout(350);
    opened = await page.evaluate(() => (window as any).__tf.state.panel === 'dialog');
  }
  rec('dialog opens', opened);
  if (!opened) {
    writeFileSync('docs/qa/g110-barter-item-names-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }

  await page.evaluate(() => document.querySelector('.dlg-opts [data-dt="trade"]')?.scrollIntoView({ block: 'center' }));
  await tap(cdp, await centerOf(page, '.dlg-opts [data-dt="trade"]'), 70);
  await page.waitForTimeout(600);

  const trade = await page.evaluate(() => {
    const root = document.querySelector('[data-barter="1"]');
    const bagH = root?.querySelector('h4')?.textContent ?? '';
    const names = [...(root?.querySelectorAll('.tr-nm') ?? [])].map((e) => (e.childNodes[0]?.textContent ?? e.textContent ?? '').trim());
    const go = root?.parentElement?.querySelector('.tr-go')?.textContent ?? document.querySelector('.tr-go')?.textContent ?? '';
    const text = (root as HTMLElement | null)?.innerText ?? '';
    return { open: !!root, bagH, names, go, text };
  });
  rec('barter open', trade.open);
  rec('Сумка header', /Сумка|Рюкзак|Bag/i.test(trade.bagH) || /Сумка/.test(trade.text), trade.bagH);
  rec('Дерево not wood', trade.names.some((n) => /Дерево/.test(n)) && !trade.names.some((n) => n === 'wood'), trade.names.join('|'));
  rec('Камень not stone', trade.names.some((n) => /Камень/.test(n)) && !trade.names.some((n) => n === 'stone'), trade.names.join('|'));
  rec('Еда/Инструменты/Товары', /Еда/.test(trade.names.join('|')) && /Инструменты/.test(trade.names.join('|')) && /Товары/.test(trade.names.join('|')), trade.names.join('|'));
  rec('no raw id or item.* fallback', !trade.names.some((n) => /^(wood|stone|food|tools|goods|item\.)/.test(n)), trade.names.join('|'));
  rec('Обменять', /Обменять/.test(trade.go) || /Обменять/.test(trade.text), trade.go);
  await page.screenshot({ path: 'docs/shots/g110/956x440-ru-barter-names.png' });

  writeFileSync('docs/qa/g110-barter-item-names-ru.json', JSON.stringify({ rows, trade }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
