import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * L-i18n (Grok G81 / G83 / G97): in RU the controls, parental and photo panels show Russian text, binders still work
 * (a real tap on a localized checkbox changes the setting); in EN the same panels keep their English words.
 * 956x440, emulated touch (not an iPhone).
 */
const EN_WORDS = /Look sense|Invert look|Button size|Opacity|Left-hand|Reset defaults|Set PIN|Unlock|Break min|Co-op seat|Helper:|Ack break|Stickers:|Snap/;

async function open(locale: 'ru' | 'en') {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript((l) => localStorage.setItem('tf.locale', l), locale);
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
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
  });
  return { browser, page, cdp: await context.newCDPSession(page) };
}
const panelText = (page: import('@playwright/test').Page, p: string) =>
  page.evaluate(async (p) => {
    (window as any).__tf.command({ type: 'openPanel', panel: p });
    await new Promise((r) => setTimeout(r, p === 'photo' ? 900 : 400));
    document.querySelectorAll('details.pr-sec').forEach((d) => ((d as HTMLDetailsElement).open = true)); // LEAD S-79d10da: Parental folds
    await new Promise((r) => setTimeout(r, 100));
    return (document.getElementById('panel') as HTMLElement).innerText;
  }, p);

test('controls / parental / photo panels: RU text in RU, English kept in EN, binders still work', async () => {
  test.setTimeout(240_000);
  {
    const { browser, page, cdp } = await open('ru');
    const c = await panelText(page, 'controls');
    expect(c).toContain('Управление');
    expect(c).toContain('Чувствительность обзора');
    expect(c).toContain('Сбросить настройки');
    expect(c).not.toMatch(EN_WORDS);
    // the binder on a localized row still works: a real tap on "left-hand" flips the setting
    const left0 = await page.evaluate(() => (window as any).__tf.state.controls.leftHand);
    await page.evaluate(() => document.getElementById('cLeft')!.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    await tap(cdp, await centerOf(page, '#cLeft'), 70);
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.controls.leftHand)).toBe(!left0);
    await tap(cdp, await centerOf(page, '#cLeft'), 70);
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'docs/shots/world-panel-i18n-controls-ru-956x440.png' });
    const par = await panelText(page, 'parental');
    expect(par).toContain('Задать PIN');
    expect(par).toContain('Тихие часы');
    expect(par).toContain('ребёнок');
    expect(par).not.toMatch(EN_WORDS);
    expect(await page.evaluate(() => (document.querySelector('#prof') as HTMLSelectElement).value)).toMatch(/child|adult/);
    await page.screenshot({ path: 'docs/shots/world-panel-i18n-parental-ru-956x440.png' });
    const ph = await panelText(page, 'photo');
    expect(ph).toContain('Снимок');
    expect(ph).toContain('Наклейки:');
    expect(ph).not.toMatch(EN_WORDS);
    expect(ph).toContain('дуб');
    expect(await panelText(page, 'album')).not.toMatch(/\b(native|invasive|protected)\b/);
    // village panel: tier, stock rows, project, relations and days in words; its buttons still work
    await page.evaluate(() => (window as any).__tf.goVillageCenter('lakeside'));
    await page.waitForTimeout(600);
    const vt = await panelText(page, 'village');
    expect(vt).toContain('дерево');
    expect(vt).toContain('дн.');
    expect(vt).not.toMatch(/\b(camp|hamlet|wood|stone|fiber|coins|warehouse|frame|player|lakeside)\b|\dd\b/);
    const w0 = await page.evaluate(() => (window as any).__tf.state.villages.find((v: any) => v.id === (window as any).__tf.state.selectedVillageId)?.stock.wood ?? -1);
    await page.evaluate(() => {
      const inv = (window as any).__tf.state.inventory as { id: string; qty: number }[];
      const row = inv.find((i) => i.id === 'wood');
      if (row) row.qty = 20;
      else inv.push({ id: 'wood', qty: 20 });
    });
    await page.evaluate(() => document.querySelector('#panel [data-vd]')!.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    await tap(cdp, await centerOf(page, '#panel [data-vd]'), 70);
    await page.waitForTimeout(500);
    const w1 = await page.evaluate(() => (window as any).__tf.state.villages.find((v: any) => v.id === (window as any).__tf.state.selectedVillageId)?.stock.wood ?? -1);
    expect(w1, 'deliver wood still works after the RU rewrite').toBeGreaterThan(w0);
    expect((await page.evaluate(() => (document.getElementById('panel') as HTMLElement).innerText))).not.toMatch(/\b(wood|warehouse|camp)\b/);
    await page.evaluate(() => document.querySelector('#panel .pn-scroll')?.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'docs/shots/world-panel-i18n-village-ru-956x440.png' });
    await browser.close();
  }
  {
    const { browser, page } = await open('en');
    expect(await panelText(page, 'controls')).toContain('Look sense');
    expect(await panelText(page, 'parental')).toContain('Set PIN');
    expect(await panelText(page, 'photo')).toContain('Snap');
    await page.evaluate(() => (window as any).__tf.goVillageCenter('lakeside'));
    await page.waitForTimeout(600);
    expect(await panelText(page, 'village')).toMatch(/\bwood\b/); // English keeps hud's own words
    await browser.close();
  }
});
