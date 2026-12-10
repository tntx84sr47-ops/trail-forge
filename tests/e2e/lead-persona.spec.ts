import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ChatGPT's idle/talk performance layer runs on the hero and the companions' Poser rigs; ?perf=0 switches it off. */
for (const [name, q] of [['on', '?jac=0'], ['off', '?jac=0&perf=0']] as const) {
  test(`persona layer ${name}`, async () => {
    test.setTimeout(120_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => document.getElementById('tutSkip')?.click());
    await page.waitForTimeout(3500);
    const st = await page.evaluate(() => (window as any).__tfPersona);
    console.log(name, JSON.stringify(st));
    if (name === 'on') { expect(st.rigs).toBeGreaterThanOrEqual(1); expect(st.frames).toBeGreaterThan(5); // software GL builds the compact rigs for Adam and Jacqueline: only the adult hero carries the layer there } else expect(st.rigs).toBe(0);
    expect(errs).toEqual([]);
    await browser.close();
  });
}
