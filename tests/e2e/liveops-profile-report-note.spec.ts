/* ==== LIVEOPS ==== S-13e2433 at 956x440 touch: in Parental, switching this phone child → adult (after the PIN) shows a toast
   that QA reports to the studio now go without the PIN; switching back says a grown-up sends them again; a refused switch
   (no PIN) says nothing of the kind. RU + EN. Shots: docs/shots/liveops-profile-report-note-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const TXT = {
  ru: { noPin: 'Взрослый профиль: отчёты в студию теперь уходят без PIN', back: 'Детский профиль: отчёт в студию снова отправляет взрослый (PIN или удержание)' },
  en: { noPin: 'Adult profile: reports to the studio now send without the PIN', back: 'Child profile: a grown-up sends reports to the studio again (PIN or hold)' },
};
const shown = (page: Page, s: string) => page.evaluate((s) => document.body.innerText.includes(s), s);

for (const lang of ['ru', 'en'] as const) {
  test(`S-13e2433: profile switch says what it did to QA reports (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 });
    await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
    const open = (pinOk: boolean) => page.evaluate((pinOk) => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      const st = tf.state;
      if (st.story) st.story.card = null;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      st.parental.profile = 'child';
      st.parental.pinHash = st.parental.pinHash || 'e2e-hash';
      st.parental.pinOkUntil = pinOk ? Date.now() + 120_000 : 0; // as if the PIN was just entered
      tf.command({ type: 'openPanel', panel: null });
      tf.command({ type: 'openPanel', panel: 'parental' });
    }, pinOk);
    // refused (no PIN): the profile stays child, no report line
    await open(false);
    await page.locator('#prof').selectOption('adult');
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => (window as any).__tf.state.parental.profile)).toBe('child');
    expect(await shown(page, TXT[lang].noPin)).toBe(false);
    // with the PIN: child → adult says it
    await open(true);
    await page.locator('#prof').selectOption('adult');
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.parental.profile)).toBe('adult');
    await Promise.all([
      expect.poll(() => shown(page, TXT[lang].noPin), { timeout: 5_000 }).toBe(true),
      page.screenshot({ path: `docs/shots/liveops-profile-report-note-${lang}-956x440.png` }),
    ]);
    // and back
    await page.locator('#prof').selectOption('child');
    await expect.poll(() => shown(page, TXT[lang].back), { timeout: 5_000 }).toBe(true);
    await browser.close();
  });
}
