import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G154: story Skip one-tap + cinematic lower-third card (not gold RPG box). */
test('G154: story skip + lower-third look', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots/g154', { recursive: true });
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

  const info = await page.evaluate(async () => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;

    // Open prologue lantern card
    const L = st.story.sites.lantern;
    st.player.position.x = L.x + 0.5;
    st.player.position.z = L.z;
    st.player.position.y = tf.game.heightAt(L.x, L.z) + 1;
    st.walkTarget = null;
    tf.command({ type: 'action' });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise((r) => setTimeout(r, 80));

    const card = document.getElementById('storyCard') as HTMLElement | null;
    const shown = !!(card && !card.hidden);
    const skip = card?.querySelector('.sc-skip') as HTMLButtonElement | null;
    const skipLabel = skip?.textContent?.trim() ?? '';
    const cs = card ? getComputedStyle(card) : null;
    const noGoldBox = !!cs && cs.borderTopStyle === 'solid' && (parseFloat(cs.borderLeftWidth) || 0) < 1;
    const radiusFlat = !!cs && parseFloat(cs.borderTopLeftRadius || '0') < 2;
    const linesBefore = st.story.card?.lines.length ?? 0;
    const idxBefore = st.story.card?.idx ?? -1;

    skip?.click();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise((r) => setTimeout(r, 80));

    return {
      shown,
      skipLabel,
      noGoldBox,
      radiusFlat,
      linesBefore,
      idxBefore,
      cardAfter: st.story.card,
      lanternLit: st.story.lanternLit,
      step: st.story.step,
      hiddenAfter: !card || card.hidden,
    };
  });

  await page.screenshot({ path: 'docs/shots/g154/story-after-skip-956x440.png' });
  // Re-open a card for a visual of the lower-third (iva)
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const I = st.story.sites.iva;
    st.player.position.x = I.x + 0.5;
    st.player.position.z = I.z;
    st.player.position.y = tf.game.heightAt(I.x, I.z) + 1;
    tf.command({ type: 'action' });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise((r) => setTimeout(r, 100));
  });
  await page.screenshot({ path: 'docs/shots/g154/story-lower-third-956x440.png' });

  rec('card_shown', info.shown);
  rec('skip_ru', info.skipLabel === 'Пропустить', info.skipLabel);
  rec('no_gold_box', info.noGoldBox && info.radiusFlat, `radiusFlat=${info.radiusFlat}`);
  rec('skip_closed', info.cardAfter === null && info.lanternLit === true && info.step === 'iva', JSON.stringify({
    lanternLit: info.lanternLit,
    step: info.step,
    linesBefore: info.linesBefore,
    idxBefore: info.idxBefore,
  }));
  rec('hidden_after', info.hiddenAfter);

  const fail = rows.filter((r) => r.status === 'FAIL');
  writeFileSync(
    'docs/qa/g154-story-skip.md',
    ['# G154 story skip', '', ...rows.map((r) => `- ${r.status} ${r.check}${r.note ? ` — ${r.note}` : ''}`), ''].join('\n'),
  );
  await browser.close();
  expect(fail, fail.map((f) => f.check).join(', ')).toEqual([]);
});
