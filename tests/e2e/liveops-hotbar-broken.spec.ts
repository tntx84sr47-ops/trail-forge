/* ==== LIVEOPS ==== S-700cfb2 at 956x440 touch: a broken tool on the play-mode hotbar has a red frame and a red
   «Сломано» / "Broken" tag (a word, not colour only); working slots have none; the tag fits the screen, does not block
   the tap (tap still selects the slot) and goes away once the tool is repaired. Shots: docs/shots/liveops-hotbar-broken-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const slotTag = (page: Page, i: number) => page.evaluate((i) => {
  const b = document.querySelector(`#hotbar .hb[data-h="${i}"]`) as HTMLElement | null;
  if (!b) return null;
  const a = getComputedStyle(b, '::after');
  const r = b.getBoundingClientRect();
  return { content: a.content, border: getComputedStyle(b).borderTopColor, pe: a.pointerEvents, top: r.top - 8, x: r.left + r.width / 2, y: r.top + r.height / 2 };
}, i);

for (const lang of ['ru', 'en'] as const) {
  test(`S-700cfb2: a broken tool is marked on the hotbar in words (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 });
    await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
    const axe = await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      const st = tf.state;
      if (st.story) st.story.card = null;
      st.inventory = st.inventory.filter((r: any) => r.id !== 'axe'); // the starting axe: its wear lives in toolDurability
      st.toolDurability = { ...(st.toolDurability || {}), axe: 0 };
      return st.hotbar.indexOf('axe');
    });
    expect(axe).toBeGreaterThanOrEqual(0);
    const word = lang === 'ru' ? '"Сломано"' : '"Broken"';
    await expect.poll(async () => (await slotTag(page, axe))?.content, { timeout: 10_000 }).toBe(word);
    const t = (await slotTag(page, axe))!;
    expect(t.border).toBe('rgb(224, 69, 58)');
    expect(t.pe).toBe('none');
    expect(t.top).toBeGreaterThanOrEqual(0);
    const other = await page.evaluate((a) => (window as any).__tf.state.hotbar.findIndex((id: string | null, i: number) => i !== a && !!id), axe);
    if (other >= 0) expect((await slotTag(page, other))?.content).toBe('none');
    await page.screenshot({ path: `docs/shots/liveops-hotbar-broken-${lang}-956x440.png` });
    // a tap on the marked slot still selects it
    const pickOther = other >= 0 ? other : axe;
    await page.evaluate((i) => (window as any).__tf.command({ type: 'hotbar', slot: i }), pickOther);
    await tap(cdp, { x: t.x, y: t.y }, 80);
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.hotbarIndex)).toBe(axe);
    // repaired → the mark goes
    await page.evaluate(() => ((window as any).__tf.state.toolDurability.axe = 100));
    await expect.poll(async () => (await slotTag(page, axe))?.content, { timeout: 5_000 }).toBe('none');
    await browser.close();
  });
}

// S-b6ea500: in a Family world the hotbar tag is a wrench (the toddler cannot read the 8 px word); Classic keeps the word.
test('S-b6ea500: Family hotbar shows 🔧 on a broken tool, Classic the word @956x440', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
  const axe = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.story) st.story.card = null;
    st.familyMode = true;
    st.inventory = st.inventory.filter((r: any) => r.id !== 'axe');
    st.toolDurability = { ...(st.toolDurability || {}), axe: 0 };
    return st.hotbar.indexOf('axe');
  });
  await expect.poll(() => page.evaluate(() => document.getElementById('hud')?.classList.contains('family'))).toBe(true);
  await expect.poll(async () => (await slotTag(page, axe))?.content, { timeout: 10_000 }).toBe('"🔧"');
  const t = (await slotTag(page, axe))!;
  expect(t.top).toBeGreaterThanOrEqual(0); // the tag is on screen
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/liveops-hotbar-broken-family-956x440.png' });
  await page.evaluate(() => ((window as any).__tf.state.familyMode = false));
  await expect.poll(() => page.evaluate(() => document.getElementById('hud')?.classList.contains('family'))).toBe(false);
  await expect.poll(async () => (await slotTag(page, axe))?.content, { timeout: 10_000 }).not.toBe('"🔧"');
  await browser.close();
});
