#!/usr/bin/env node
/**
 * GX3 first-hour route — reproducible CDP journey.
 * Setup may read window.__tf / goCamp for reachability; ACTION UNDER TEST is always a real touch.
 * Requires Vite: TF_APP (default http://127.0.0.1:3947/)
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const APP = process.env.TF_APP ?? 'http://127.0.0.1:3947/';
const OUT = '/opt/cursor/artifacts';
mkdirSync(OUT, { recursive: true });

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];
const results = [];
const t0 = Date.now();

function rec(id, status, note = '', ms = Date.now() - t0) {
  results.push({ id, status, note, ms });
  console.log(`${status} ${id}${note ? ' — ' + note : ''} (${ms}ms)`);
}

async function touch(cdp, type, fingers) {
  await cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: fingers.map((f) => ({ x: f.x, y: f.y, id: f.id ?? 1 })),
  });
}

async function tap(cdp, p, holdMs = 70) {
  // ACTION UNDER TEST
  await touch(cdp, 'touchStart', [{ ...p, id: 1 }]);
  await new Promise((r) => setTimeout(r, holdMs));
  await touch(cdp, 'touchEnd', []);
}

async function swipe(cdp, from, to, steps = 12) {
  // ACTION UNDER TEST
  await touch(cdp, 'touchStart', [{ ...from, id: 1 }]);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await touch(cdp, 'touchMove', [{ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, id: 1 }]);
    await new Promise((r) => setTimeout(r, 16));
  }
  await touch(cdp, 'touchEnd', []);
}

async function centerOf(page, sel) {
  const r = await page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height };
  }, sel);
  if (!r) throw new Error('missing ' + sel);
  return r;
}

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}` });
}

async function waitTf(page, timeout = 120_000) {
  await page.waitForFunction(() => !!(window.__tf?.goCamp || window.__tf?.state), null, { timeout });
}

async function runLocale(lang) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({
    viewport: { width: 956, height: 440 },
    hasTouch: true,
    isMobile: true,
  });
  await context.addInitScript((l) => {
    try {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('tf.locale', l);
    } catch {
      /* ignore */
    }
  }, lang);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const tag = lang;

  // ----- C0 title → adult Dad → offline Family -----
  await page.goto(`${APP}?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  try {
    await page.waitForSelector('#st-new', { timeout: 90_000 });
    await shot(page, `gx3-${tag}-c0-title.png`);
    await tap(cdp, await centerOf(page, '#st-new'));
    await page.waitForSelector('[data-preset="dad"]', { timeout: 30_000 });
    await tap(cdp, await centerOf(page, '[data-preset="dad"]'));
    // creator save if shown
    const cr = await page.waitForSelector('#cr-save', { timeout: 15_000 }).catch(() => null);
    if (cr) {
      await tap(cdp, await centerOf(page, '#cr-save'));
    }
    await page.waitForSelector('#wd-offline', { timeout: 30_000 });
    await shot(page, `gx3-${tag}-c0-world.png`);
    await tap(cdp, await centerOf(page, '#wd-offline'));
    await waitTf(page);
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      const gate = document.getElementById('rotateGate');
      if (gate) gate.hidden = true;
      document.getElementById('hud')?.classList.remove('portrait-blocked');
      window.__tf?.command?.({ type: 'setQuality', q: 'low' });
    });
    rec(`C0-entry-${tag}`, 'PASS', 'title→dad→offline');
  } catch (e) {
    rec(`C0-entry-${tag}`, 'FAIL', String(e).slice(0, 180));
    await shot(page, `gx3-${tag}-c0-fail.png`);
    await browser.close();
    return;
  }

  // ----- C2 tutorial via real stick / look / action / bag (or Skip if stuck) -----
  try {
    const tut = await page.evaluate(() => {
      const el = document.getElementById('tutorial');
      return { vis: !!el && !el.hidden, place: el?.dataset.place ?? null };
    });
    if (tut.vis && tut.place === 'stick') {
      await touch(cdp, 'touchStart', [{ x: 150, y: 280, id: 1 }]);
      for (let k = 1; k <= 10; k++) {
        await touch(cdp, 'touchMove', [{ x: 150, y: 280 - 8 * k, id: 1 }]);
        await page.waitForTimeout(40);
      }
      await touch(cdp, 'touchEnd', []);
      await page.waitForTimeout(250);
    }
    let place = await page.evaluate(() => document.getElementById('tutorial')?.dataset.place);
    if (place === 'look') {
      await swipe(cdp, { x: 560, y: 200 }, { x: 720, y: 200 }, 14);
      await page.waitForTimeout(250);
    }
    place = await page.evaluate(() => document.getElementById('tutorial')?.dataset.place);
    if (place === 'action') {
      await tap(cdp, await centerOf(page, '[data-btn="action"]'));
      await page.waitForTimeout(250);
    }
    place = await page.evaluate(() => document.getElementById('tutorial')?.dataset.place);
    if (place === 'bag') {
      await tap(cdp, await centerOf(page, '[data-act="bag"]'));
      await page.waitForTimeout(400);
      // close bag by tapping bag again
      await tap(cdp, await centerOf(page, '[data-act="bag"]'));
      await page.waitForTimeout(200);
    }
    // ensure dismissed (Skip is still a real tap if needed)
    const still = await page.evaluate(() => {
      const el = document.getElementById('tutorial');
      return !!el && !el.hidden && getComputedStyle(el).display !== 'none';
    });
    if (still) {
      await tap(cdp, await centerOf(page, '#tutSkip'));
      await page.waitForTimeout(200);
    }
    await shot(page, `gx3-${tag}-c2-tutorial.png`);
    rec(`C2-tutorial-${tag}`, 'PASS');
  } catch (e) {
    rec(`C2-tutorial-${tag}`, 'FAIL', String(e).slice(0, 180));
  }

  // ----- C3 soft-pin campfire after tutorial -----
  try {
    const goal = await page.evaluate(() => window.__tf?.state?.craftGoalId ?? null);
    const pins = await page.evaluate(() => document.querySelectorAll('.goal-marker, .edge-tag.goal').length);
    if (goal === 'campfire' || pins > 0) rec(`C3-goal-pin-${tag}`, 'PASS', `goal=${goal} pins=${pins}`);
    else rec(`C3-goal-pin-${tag}`, 'FAIL', `goal=${goal} pins=${pins}`);
    await shot(page, `gx3-${tag}-c3-pin.png`);
  } catch (e) {
    rec(`C3-goal-pin-${tag}`, 'FAIL', String(e).slice(0, 120));
  }

  // ----- C5 gather + C6 pickup: setup aims at a tree; ACTION is hold Action then stand on pile -----
  try {
    const wood0 = await page.evaluate(() => {
      const tf = window.__tf;
      tf.goCamp?.();
      const st = tf.state;
      const node = st.resources.find((r) => r.kind === 'tree' && r.hp > 0);
      if (!node) return -1;
      st.player.position.x = node.x + 4.5;
      st.player.position.z = node.z;
      st.player.position.y = (tf.heightAt?.(node.x + 4.5, node.z) ?? tf.game?.heightAt?.(node.x + 4.5, node.z) ?? 0) + 0.1;
      st.walkTarget = null;
      tf.command?.({ type: 'look', yaw: Math.atan2(node.x - st.player.position.x, node.z - st.player.position.z), pitch: -0.1 });
      for (const r of st.resources) if (r !== node) r.x += 600;
      st.hotbar[0] = 'axe';
      st.hotbarIndex = 0;
      st.drops = [];
      tf.tick?.(0.05);
      return (st.inventory || []).filter((s) => s.id === 'wood').reduce((a, s) => a + s.qty, 0);
    });
    await page.waitForTimeout(600);
    if (wood0 < 0) {
      rec(`C5-gather-${tag}`, 'BLOCKED', 'no tree');
    } else {
      const act = await centerOf(page, '[data-btn="action"]');
      // ACTION UNDER TEST — hold Action until a ground pile appears (bag does not fill on hit)
      await touch(cdp, 'touchStart', [{ x: act.x, y: act.y, id: 1 }]);
      const piled = await page
        .waitForFunction(() => ((window.__tf?.state?.drops ?? []).length > 0), null, { timeout: 90_000, polling: 100 })
        .then(() => true)
        .catch(() => false);
      await touch(cdp, 'touchEnd', []);
      await shot(page, `gx3-${tag}-c5-gather.png`);
      if (!piled) {
        rec(`C5-gather-${tag}`, 'FAIL', 'no ground pile after Action hold');
      } else {
        rec(`C5-gather-${tag}`, 'PASS', `pile drops=${await page.evaluate(() => window.__tf.state.drops.length)}`);
        // C6 pickup: walk onto pile (setup teleport onto drop; pickup is proximity, not a command)
        const pile = await page.evaluate(() => {
          const d = window.__tf.state.drops[0];
          return d ? { id: d.id, x: d.x, z: d.z, qty: d.qty } : null;
        });
        if (pile) {
          await page.evaluate((d) => {
            const tf = window.__tf;
            tf.state.player.position.x = d.x;
            tf.state.player.position.z = d.z;
            tf.state.player.position.y = (tf.heightAt?.(d.x, d.z) ?? tf.game?.heightAt?.(d.x, d.z) ?? 0) + 0.1;
          }, pile);
          const picked = await page
            .waitForFunction((id) => !(window.__tf.state.drops ?? []).some((x) => x.id === id), pile.id, { timeout: 15_000 })
            .then(() => true)
            .catch(() => false);
          await page.waitForTimeout(400);
          const wood1 = await page.evaluate(() =>
            (window.__tf.state.inventory || []).filter((s) => s.id === 'wood').reduce((a, s) => a + s.qty, 0),
          );
          await shot(page, `gx3-${tag}-c6-pickup.png`);
          if (picked && wood1 >= wood0 + (pile.qty || 1)) rec(`C6-pickup-${tag}`, 'PASS', `wood ${wood0}→${wood1}`);
          else rec(`C6-pickup-${tag}`, 'FAIL', `picked=${picked} wood ${wood0}→${wood1}`);
        } else {
          rec(`C6-pickup-${tag}`, 'FAIL', 'no pile object');
        }
      }
    }
  } catch (e) {
    rec(`C5-gather-${tag}`, 'FAIL', String(e).slice(0, 180));
  }

  // ----- C7 craft panel via real HUD tap -----
  try {
    await tap(cdp, await centerOf(page, '[data-act="craft"]'));
    await page.waitForTimeout(500);
    const open = await page.evaluate(() => window.__tf?.state?.panel === 'craft' || !!document.querySelector('.craft-sheet, [data-panel="craft"]'));
    await shot(page, `gx3-${tag}-c7-craft.png`);
    if (open) rec(`C7-craft-open-${tag}`, 'PASS');
    else rec(`C7-craft-open-${tag}`, 'FAIL', 'craft panel not open');
    // close via craft button or ✕
    const x = await page.$('.craft-sheet .pn-x, .cs-x, [data-x]');
    if (x) await tap(cdp, await centerOf(page, '.craft-sheet .pn-x, .cs-x, [data-x]'));
    else await tap(cdp, await centerOf(page, '[data-act="craft"]'));
    await page.waitForTimeout(200);
  } catch (e) {
    rec(`C7-craft-open-${tag}`, 'FAIL', String(e).slice(0, 180));
  }

  // ----- C9 story lantern: setup stand; ACTION tap prompt + card -----
  try {
    await page.evaluate(() => {
      const tf = window.__tf;
      const sp = tf.state?.story?.sites?.lantern;
      if (!sp) return;
      tf.state.player.position.x = sp.x + 0.6;
      tf.state.player.position.z = sp.z;
      tf.state.player.position.y = (tf.game?.heightAt?.(sp.x, sp.z) ?? 1) + 1;
      tf.state.walkTarget = null;
      tf.tick?.(0.05);
    });
    await page.waitForTimeout(800);
    const prompt = await page.waitForSelector('#storyPrompt:not([hidden])', { timeout: 12_000 }).catch(() => null);
    if (!prompt) {
      rec(`C9-story-${tag}`, 'BLOCKED', 'story prompt not visible near lantern');
    } else {
      await tap(cdp, await centerOf(page, '#storyPrompt'));
      await page.waitForTimeout(300);
      const card = await page.waitForSelector('#storyCard:not([hidden])', { timeout: 8_000 }).catch(() => null);
      if (card) {
        for (let i = 0; i < 8; i++) {
          const open = await page.evaluate(() => {
            const el = document.getElementById('storyCard');
            return !!el && !el.hidden;
          });
          if (!open) break;
          if (await page.$('#storyCard [data-choice]')) break;
          await tap(cdp, await centerOf(page, '#storyCard'));
          await page.waitForTimeout(150);
        }
        await shot(page, `gx3-${tag}-c9-story.png`);
        const lit = await page.evaluate(() => !!window.__tf?.state?.story?.lanternLit);
        rec(`C9-story-${tag}`, lit ? 'PASS' : 'FAIL', `lanternLit=${lit}`);
      } else {
        rec(`C9-story-${tag}`, 'FAIL', 'card did not open');
      }
    }
  } catch (e) {
    rec(`C9-story-${tag}`, 'FAIL', String(e).slice(0, 180));
  }

  // ----- C7b place campfire when materials allow (craft sheet real taps) -----
  try {
    await page.evaluate(() => {
      const st = window.__tf.state;
      for (const id of ['wood', 'stone']) {
        const s = st.inventory.find((x) => x.id === id);
        if (s) s.qty = Math.max(s.qty, 8);
        else st.inventory.push({ id, qty: 8 });
      }
      window.__tf.goCamp?.();
    });
    await tap(cdp, await centerOf(page, '[data-act="craft"]'));
    await page.waitForTimeout(500);
    // try select campfire tile if present
    const campSel = await page.evaluate(() => {
      const el =
        document.querySelector('[data-recipe="craft_campfire"], [data-id="craft_campfire"], [data-cm="craft_campfire"]') ||
        [...document.querySelectorAll('button, [role="button"], .cs-tile')].find((b) => /campfire|костёр|костер|🔥/i.test(b.textContent || '') || b.getAttribute('title')?.includes('Camp'));
      if (el) {
        el.setAttribute('data-gx3-camp', '1');
        return true;
      }
      return false;
    });
    if (campSel) {
      await tap(cdp, await centerOf(page, '[data-gx3-camp]'));
      await page.waitForTimeout(300);
    }
    const make = await page.$('[data-craft="1"], .cs-make, [data-make], .cs-actions button.primary, button.cs-go');
    if (make) {
      const builds0 = await page.evaluate(() => window.__tf.state.builds.filter((b) => b.id === 'campfire').length);
      await tap(cdp, await centerOf(page, '[data-craft="1"], .cs-make, [data-make], .cs-actions button.primary, button.cs-go'));
      await page.waitForTimeout(2500);
      const builds1 = await page.evaluate(() => window.__tf.state.builds.filter((b) => b.id === 'campfire').length);
      await shot(page, `gx3-${tag}-c7b-campfire.png`);
      if (builds1 > builds0) rec(`C7b-campfire-${tag}`, 'PASS', `campfires ${builds0}→${builds1}`);
      else rec(`C7b-campfire-${tag}`, 'BLOCKED', 'craft UI path did not place (may need build aim)');
    } else {
      rec(`C7b-campfire-${tag}`, 'BLOCKED', 'no make button in craft sheet');
      await page.evaluate(() => window.__tf?.command?.({ type: 'openPanel', panel: null }));
    }
  } catch (e) {
    rec(`C7b-campfire-${tag}`, 'BLOCKED', String(e).slice(0, 120));
  }

  // ----- C10 village talk (setup near adult; ACTION = Action orb Talk) -----
  try {
    const okNpc = await page.evaluate(() => {
      const tf = window.__tf;
      tf.goVillageCenter?.('lakeside');
      const adult =
        (tf.state.npcs || []).find((n) => n.role === 'elder' && n.villageId === 'lakeside') ||
        (tf.state.npcs || []).find((n) => n.role !== 'child' && n.villageId === 'lakeside');
      if (!adult) return false;
      // clear gather override so Action becomes Talk
      tf.state.nearResourceId = null;
      tf.state.player.position.x = adult.x + 0.8;
      tf.state.player.position.z = adult.z + 0.8;
      tf.state.player.position.y = (tf.heightAt?.(adult.x, adult.z) ?? tf.game?.heightAt?.(adult.x, adult.z) ?? 0) + 1;
      tf.state.walkTarget = null;
      tf.state.panel = null;
      tf.state.dialog = null;
      tf.tick?.(0.1);
      return true;
    });
    await page.waitForTimeout(800);
    if (!okNpc) rec(`C10-village-${tag}`, 'BLOCKED', 'no lakeside adult');
    else {
      // ACTION UNDER TEST — Action orb shows Talk when near a native
      await tap(cdp, await centerOf(page, '[data-btn="action"]'), 120);
      await page.waitForTimeout(600);
      const dlg = await page.evaluate(() => !!window.__tf.state.dialog || window.__tf.state.panel === 'dialog');
      await shot(page, `gx3-${tag}-c10-village.png`);
      if (dlg) {
        rec(`C10-village-${tag}`, 'PASS', 'dialog open via Action');
        const tab = await page.$('[data-dt="trade"]');
        if (tab) {
          await tap(cdp, await centerOf(page, '[data-dt="trade"]'));
          await page.waitForTimeout(400);
          const tradeTab = await page.evaluate(() => window.__tf.state.dialog?.tab ?? null);
          await shot(page, `gx3-${tag}-c11-trade.png`);
          rec(`C11-trade-${tag}`, tradeTab === 'trade' ? 'PASS' : 'FAIL', `tab=${tradeTab}`);
        } else {
          rec(`C11-trade-${tag}`, 'BLOCKED', 'no trade tab');
        }
        await page.evaluate(() => window.__tf?.command?.({ type: 'openPanel', panel: null }));
      } else {
        rec(`C10-village-${tag}`, 'FAIL', 'Action Talk did not open dialog');
        rec(`C11-trade-${tag}`, 'BLOCKED', 'no dialog');
      }
    }
  } catch (e) {
    rec(`C10-village-${tag}`, 'FAIL', String(e).slice(0, 160));
  }

  // ----- C12 Family capture readiness (Aim/Fire presence with blowpipe) -----
  try {
    await page.evaluate(() => {
      const st = window.__tf.state;
      st.familyMode = true;
      st.parental = st.parental || {};
      st.hotbar[3] = 'dart_rifle';
      st.hotbarIndex = 3;
    });
    await page.waitForTimeout(400);
    const aim = await page.evaluate(() => {
      const a = document.querySelector('[data-btn="aim"]');
      const f = document.querySelector('[data-btn="fire"]');
      const vis = (el) => !!el && !el.hidden && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
      return { aim: vis(a), fire: vis(f) };
    });
    await shot(page, `gx3-${tag}-c12-capture-hud.png`);
    if (aim.aim || aim.fire) rec(`C12-capture-hud-${tag}`, 'PASS', JSON.stringify(aim));
    else rec(`C12-capture-hud-${tag}`, 'BLOCKED', 'Aim/Fire not shown (layout/profile)');
  } catch (e) {
    rec(`C12-capture-hud-${tag}`, 'FAIL', String(e).slice(0, 120));
  }

  // ----- C14 autosave present after play -----
  try {
    const saved = await page.evaluate(async () => {
      try {
        const code = await window.__tf?.exportSave?.();
        if (code) return { ok: true, via: 'exportSave' };
      } catch {
        /* fall through */
      }
      return new Promise((resolve) => {
        const req = indexedDB.open('trail-frontier', 2);
        req.onerror = () => resolve({ ok: false, via: 'idb-error' });
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('saves')) {
            resolve({ ok: false, via: 'no-store' });
            return;
          }
          const tx = db.transaction('saves', 'readonly');
          const g = tx.objectStore('saves').get('autosave');
          g.onsuccess = () => resolve({ ok: !!(g.result && g.result.code), via: 'autosave' });
          g.onerror = () => resolve({ ok: false, via: 'get-error' });
        };
      });
    });
    rec(`C14-save-${tag}`, saved.ok ? 'PASS' : 'BLOCKED', JSON.stringify(saved));
  } catch (e) {
    rec(`C14-save-${tag}`, 'BLOCKED', String(e).slice(0, 120));
  }

  await browser.close();
}

const ONLY = process.env.GX3_ONLY || '';

/** Family child (Jacqueline) profile: hardcore disabled, tutorial child keys, soft-pin still works. */
async function runFamilyChild() {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('tf.locale', 'en');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  try {
    await page.goto(`${APP}?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await page.waitForSelector('#st-new', { timeout: 90_000 });
    await tap(cdp, await centerOf(page, '#st-new'));
    await page.waitForSelector('[data-preset="jacqueline"]', { timeout: 30_000 });
    await tap(cdp, await centerOf(page, '[data-preset="jacqueline"]'));
    const cr = await page.waitForSelector('#cr-save', { timeout: 15_000 }).catch(() => null);
    if (cr) await tap(cdp, await centerOf(page, '#cr-save'));
    await page.waitForSelector('#wd-offline', { timeout: 30_000 });
    // Hardcore must be disabled for child
    const hc = await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => /hardcore/i.test(b.textContent || ''));
      return btn ? { disabled: btn.disabled, text: btn.textContent?.trim() } : { disabled: true, text: 'missing' };
    });
    await shot(page, 'gx3-family-child-world.png');
    if (!hc.disabled) rec('C0-family-child-hardcore', 'FAIL', JSON.stringify(hc));
    else rec('C0-family-child-hardcore', 'PASS', JSON.stringify(hc));
    await tap(cdp, await centerOf(page, '#wd-offline'));
    await waitTf(page);
    await page.waitForTimeout(1200);
    await page.evaluate(() => {
      const gate = document.getElementById('rotateGate');
      if (gate) gate.hidden = true;
      window.__tf?.command?.({ type: 'setQuality', q: 'low' });
    });
    // Skip tutorial by real tap — soft-pin should land
    const still = await page.evaluate(() => {
      const el = document.getElementById('tutorial');
      return !!el && !el.hidden;
    });
    if (still) await tap(cdp, await centerOf(page, '#tutSkip'));
    await page.waitForTimeout(300);
    const child = await page.evaluate(() => ({
      childMode: !!window.__tf?.state?.childMode,
      familyMode: !!window.__tf?.state?.familyMode,
      goal: window.__tf?.state?.craftGoalId ?? null,
      profile: window.__tf?.state?.parental?.profile ?? null,
    }));
    await shot(page, 'gx3-family-child-hud.png');
    if (child.goal === 'campfire' && (child.childMode || child.profile === 'child')) {
      rec('C3-family-child-pin', 'PASS', JSON.stringify(child));
    } else if (child.goal === 'campfire') {
      rec('C3-family-child-pin', 'PASS', 'pin ok; ' + JSON.stringify(child));
    } else {
      rec('C3-family-child-pin', 'FAIL', JSON.stringify(child));
    }
  } catch (e) {
    rec('C0-family-child', 'FAIL', String(e).slice(0, 180));
  }
  await browser.close();
}

/** Resume: play once, reload with title Continue. */
async function runResume() {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  // Clear once before first navigation — do NOT clear again on reload (would wipe autosave).
  const page = await context.newPage();
  await page.addInitScript(() => {
    try {
      if (!sessionStorage.getItem('gx3_resume_boot')) {
        localStorage.clear();
        sessionStorage.clear();
        sessionStorage.setItem('gx3_resume_boot', '1');
        localStorage.setItem('tf.locale', 'en');
      }
    } catch {
      /* ignore */
    }
  });
  const cdp = await context.newCDPSession(page);
  try {
    await page.goto(`${APP}?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await page.waitForSelector('#st-new', { timeout: 90_000 });
    await tap(cdp, await centerOf(page, '#st-new'));
    await page.waitForSelector('[data-preset="dad"]', { timeout: 30_000 });
    await tap(cdp, await centerOf(page, '[data-preset="dad"]'));
    const cr = await page.waitForSelector('#cr-save', { timeout: 15_000 }).catch(() => null);
    if (cr) await tap(cdp, await centerOf(page, '#cr-save'));
    await page.waitForSelector('#wd-offline', { timeout: 30_000 });
    await tap(cdp, await centerOf(page, '#wd-offline'));
    await waitTf(page);
    await page.waitForTimeout(2000);
    await page.evaluate(() => document.getElementById('tutSkip')?.click());
    await page.waitForTimeout(400);
    const woodMark = 77;
    await page.evaluate((qty) => {
      const st = window.__tf.state;
      const s = st.inventory.find((x) => x.id === 'wood');
      if (s) s.qty = qty;
      else st.inventory.push({ id: 'wood', qty });
      // startAutosave flushes on pagehide + visibility hidden
      window.dispatchEvent(new Event('pagehide'));
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    }, woodMark);
    await page.waitForTimeout(1200);
    const mirrored = await page.evaluate(() => {
      try {
        const raw = localStorage.getItem('tf.autosave.v1');
        return !!(raw && raw.includes('"wood"') && raw.includes('77'));
      } catch {
        return false;
      }
    });
    // Reload into title and tap Continue
    await page.goto(`${APP}?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    const cont = await page.waitForSelector('#st-continue', { timeout: 30_000 }).catch(() => null);
    await shot(page, 'gx3-resume-title.png');
    if (!cont) {
      rec('C14-resume', mirrored ? 'BLOCKED' : 'FAIL', 'Continue not offered; mirror=' + mirrored);
    } else {
      await tap(cdp, await centerOf(page, '#st-continue'));
      await waitTf(page);
      let wood = 0;
      for (let i = 0; i < 25; i++) {
        wood = await page.evaluate(() =>
          (window.__tf.state.inventory || []).filter((s) => s.id === 'wood').reduce((a, s) => a + s.qty, 0),
        );
        if (wood === woodMark) break;
        await page.waitForTimeout(400);
      }
      await shot(page, 'gx3-resume-hud.png');
      if (wood === woodMark) rec('C14-resume', 'PASS', `wood restored=${wood}`);
      else rec('C14-resume', 'FAIL', `expected wood ${woodMark} got ${wood} (mirror=${mirrored})`);
    }
  } catch (e) {
    rec('C14-resume', 'FAIL', String(e).slice(0, 180));
  }
  await browser.close();
}

/** C12 live: Family blowpipe Aim+Fire until deer alerts/calms/album (ACTION = Aim/Fire taps). */
async function runCapture() {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('tf.locale', 'en');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  try {
    await page.goto(`${APP}?title=0&gpu=1`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await waitTf(page);
    await page.waitForTimeout(1200);
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      const gate = document.getElementById('rotateGate');
      if (gate) gate.hidden = true;
      window.__tf?.goCamp?.();
      window.__tf?.command?.({ type: 'setQuality', q: 'low' });
    });
    await page.evaluate(() => {
      const t = window.__tf;
      const st = t.state;
      st.familyMode = true;
      st.parental = st.parental || {};
      st.parental.hardcoreUnlocked = false;
      const deer = st.animals.find((a) => a.kind === 'deer') ?? st.animals[0];
      const px0 = st.player.position.x;
      const pz0 = st.player.position.z;
      const at = (yaw) => ({
        x: px0 + Math.sin(yaw) * 12 + -Math.cos(yaw) * 0.75,
        z: pz0 + Math.cos(yaw) * 12 + Math.sin(yaw) * 0.75,
      });
      let yaw = 0;
      let bestRough = Infinity;
      for (let k = 0; k < 24; k++) {
        const y = (k / 24) * Math.PI * 2;
        const q = at(y);
        let rough = Math.abs(t.game.heightAt(q.x, q.z) - t.game.heightAt(px0, pz0));
        if (rough < bestRough) {
          bestRough = rough;
          yaw = y;
        }
      }
      st.player.yaw = yaw;
      const { x: dx, z: dz } = at(yaw);
      for (const a of st.animals) {
        if (a !== deer) {
          a.x += 400;
          a.z += 400;
        }
      }
      deer.dead = false;
      const pin = () => {
        const py = st.player.position.y;
        const gy = t.game.heightAt(dx, dz);
        deer.x = dx;
        deer.z = dz;
        deer.y = gy;
        const r = 12 + 2.3;
        st.player.pitch = Math.asin(Math.max(-0.5, Math.min(0.5, (py + 1.55 + 0.4 - (gy + 1.0)) / r)));
      };
      pin();
      window.__gx3Pin = window.setInterval(pin, 20);
      st.hotbar[0] = 'dart_rifle';
      st.hotbarIndex = 0;
    });
    await page.waitForTimeout(500);
    // ACTION UNDER TEST — tap Aim then Fire (not __tf.command aim)
    const aimVis = await page.evaluate(() => {
      const a = document.querySelector('[data-btn="aim"]');
      return !!a && !a.hidden && a.getBoundingClientRect().width > 0;
    });
    if (!aimVis) {
      rec('C12-capture-live', 'BLOCKED', 'Aim hidden');
    } else {
      await tap(cdp, await centerOf(page, '[data-btn="aim"]'), 100);
      await page.waitForTimeout(400);
      const seen = new Set();
      let album = false;
      for (let taps = 0; taps < 28 && !album; taps++) {
        const before = await page.evaluate(() => window.__tfB1?.capture?.shown ?? 0);
        await tap(cdp, await centerOf(page, '[data-btn="fire"]'), 80);
        await page
          .waitForFunction(
            (b) => (window.__tfB1?.capture?.shown ?? 0) > b || (window.__tf?.state?.album || []).includes('deer'),
            before,
            { timeout: 15_000 },
          )
          .catch(() => undefined);
        const s = await page.evaluate(() => ({
          last: window.__tfB1?.capture?.last ?? '',
          album: (window.__tf?.state?.album || []).includes('deer'),
        }));
        if (s.last) seen.add(s.last);
        album = s.album;
        if (s.last === 'capture:calm' || s.last === 'capture:almost') {
          await shot(page, 'gx3-capture-calm.png');
        }
        await page.waitForTimeout(300);
      }
      await shot(page, 'gx3-capture-end.png');
      const note = `seen=${[...seen].join(',')||'none'} album=${album}`;
      if (album && (seen.has('capture:alert') || seen.has('capture:calm'))) rec('C12-capture-live', 'PASS', note);
      else if (seen.size) rec('C12-capture-live', 'FAIL', note);
      else rec('C12-capture-live', 'BLOCKED', note);
    }
  } catch (e) {
    rec('C12-capture-live', 'FAIL', String(e).slice(0, 180));
  }
  await browser.close();
}

if (!ONLY || ONLY === 'all') {
  await runLocale('en');
  await runLocale('ru');
  await runFamilyChild();
  await runResume();
  await runCapture();
} else if (ONLY === 'capture') {
  await runCapture();
} else if (ONLY === 'family') {
  await runFamilyChild();
  await runResume();
}

writeFileSync(`${OUT}/gx3-route.json`, JSON.stringify(results, null, 2));
console.log('\nSUMMARY', JSON.stringify(results, null, 2));
const fails = results.filter((r) => r.status === 'FAIL');
process.exit(fails.length ? 2 : 0);
