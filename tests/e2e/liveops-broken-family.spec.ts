import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * LIVEOPS S-01c8feb at 956x440 touch: in a Family world the broken worn / in-hand slot tag says
 * «Нужен ремонт» / "Needs repair" (the same word as WORLD's Stable tag) instead of «Сломано»; it still fits
 * inside its slot and on screen. Turning Family off brings «Сломано» back.
 * Shots: docs/shots/liveops-broken-family-{ru,en}-956x440.png.
 */
async function openWorn(page: Page, family: boolean) {
  await page.evaluate((family) => {
    const tf = (window as any).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.familyMode = family;
    st.equipment = { ...st.equipment, chest: 'hide_vest', bag: 'ranger_bag' };
    st.equipQ = { ...(st.equipQ || {}), chest: { g: 4, dur: 80 }, bag: { g: 2, dur: 0 } };
    st.toolDurability = { ...(st.toolDurability || {}), axe: 0 };
    for (const r of st.inventory) if (r.id === 'axe') r.dur = 0;
    tf.command({ type: 'openPanel', panel: null });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  }, family);
  await expect.poll(() => page.evaluate(() => document.getElementById('hud')?.classList.contains('family'))).toBe(family);
  await page.locator('[data-inv-tab="gear"]').click();
}

function tagOf(page: Page, sel: string) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (!el) return null;
    const a = getComputedStyle(el, '::after');
    const r = el.getBoundingClientRect();
    // natural width of the word in the tag's font: the tag must hold it whole (no «Нужен рем…»)
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = `${a.fontWeight} ${a.fontSize} ${a.fontFamily}`;
    const text = a.content.replace(/^"|"$/g, '');
    const need = ctx.measureText(text).width - 1; // 1 px for sub-pixel rounding: a cut word loses a whole letter or more
    const left = r.left + parseFloat(a.left);
    const up = el.querySelector('.ld-up')?.getBoundingClientRect();
    const tagRight = left + parseFloat(a.width) + parseFloat(a.paddingLeft) + parseFloat(a.paddingRight);
    return { content: a.content, w: parseFloat(a.width), need, slotW: r.width, clearOfUp: !up || tagRight <= up.left || left >= up.right,
      inScreen: r.right <= innerWidth && r.bottom <= innerHeight };
  }, sel);
}

async function axeTag(page: Page) {
  await page.evaluate(() => {
    const c = [...document.querySelectorAll('.ld-cell')].find((e) => /Топор|Axe/.test((e as HTMLElement).innerText));
    c?.setAttribute('data-probe', 'axe');
  });
  return tagOf(page, '[data-probe="axe"]');
}

for (const [lang, word] of [['ru', '"Нужен ремонт"'], ['en', '"Needs repair"']] as const) {
  test(`S-01c8feb: Family world says ${word} on a broken slot (${lang})`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 });
    await page.evaluate((lang) => { localStorage.setItem('tf.locale', lang); }, lang);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
    await openWorn(page, true);
    await expect.poll(async () => (await tagOf(page, '.gear-slot[data-gear="bag"]'))?.content).toBe(word);
    const bag = await tagOf(page, '.gear-slot[data-gear="bag"]');
    expect(bag!.w).toBeLessThanOrEqual(bag!.slotW);
    expect(bag!.w).toBeGreaterThanOrEqual(bag!.need); // the whole word, not cut
    expect(bag?.inScreen).toBe(true);
    expect((await tagOf(page, '.gear-slot[data-gear="chest"]'))?.content).toBe('none');
    const axe = await axeTag(page);
    expect(axe?.content).toBe(word);
    expect(axe!.w).toBeLessThanOrEqual(axe!.slotW);
    expect(axe!.w).toBeGreaterThanOrEqual(axe!.need);
    expect(axe?.clearOfUp).toBe(true); // never over the green ▲ badge
    await page.screenshot({ path: `docs/shots/liveops-broken-family-${lang}-956x440.png` });
    if (lang === 'ru') { // Classic again: the short word comes back
      await openWorn(page, false);
      await expect.poll(async () => (await tagOf(page, '.gear-slot[data-gear="bag"]'))?.content).toBe('"Сломано"');
    }
    await browser.close();
  });
}
