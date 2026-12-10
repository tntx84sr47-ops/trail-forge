import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ChatGPT environment art in the live game: grass blade shape + forest air (?grassart=0 / ?air=0 off). */
test('env art on: forest air drifts on High; off switches work', async () => {
  test.setTimeout(240_000);
  for (const [name, q] of [['on', ''], ['off', '?air=0&grassart=0']] as const) {
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); const tf = (window as any).__tf; tf.command({ type: 'setQuality', q: 'high' }); tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; });
    await page.waitForTimeout(2500);
    const air = await page.evaluate(() => (window as any).__tfAir);
    console.log(name, JSON.stringify(air));
    if (name === 'on') expect(air.visible).toBe(true); else expect(air.visible).toBe(false);
    await page.screenshot({ path: `test-results/lead-env-art-${name}.png` });
    expect(errs).toEqual([]);
    await browser.close();
  }
});

/** Tree art replaces the Quaternius tree templates (?trees=glb keeps them): a shot each, no page errors. */
test('tree art on vs ?trees=glb', async () => {
  test.setTimeout(240_000);
  for (const [name, q] of [['art', ''], ['glb', '?trees=glb']] as const) {
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); const tf = (window as any).__tf; tf.command({ type: 'setQuality', q: 'high' }); });
    await page.waitForTimeout(7000);
    await page.screenshot({ path: `test-results/lead-trees-${name}.png` });
    expect(errs).toEqual([]);
    await browser.close();
  }
});

/** Habitat plants around the hero on High; ?habitat=0 off. */
test('habitat plants on High, off with ?habitat=0', async () => {
  test.setTimeout(240_000);
  for (const [name, q] of [['on', '?world=2'], ['off', '?world=2&habitat=0']] as const) {
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); (window as any).__tf.command({ type: 'setQuality', q: 'high' }); });
    await page.waitForTimeout(3500);
    const h = await page.evaluate(() => (window as any).__tfHabitat);
    console.log(name, JSON.stringify(h));
    if (name === 'on') expect(h.instances).toBeGreaterThan(20); else expect(h.instances).toBe(0);
    await page.screenshot({ path: `test-results/lead-habitat-${name}.png` });
    expect(errs).toEqual([]);
    await browser.close();
  }
});
