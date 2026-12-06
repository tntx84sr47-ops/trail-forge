import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS OD-2c stage 5: eat / drink on the real hero rig (dev stand client/src/actors/craft-lab.ts). The food or the
 * waterskin is in the hand, the bite / the tipped-back swallow is visible. SHOT_TAG=before on main gives the old
 * empty-hand arc for the before/after report. Plus the real game: eating puts the meat prop in the hero's hand.
 */
const VP = { width: 956, height: 440 };
const TAG = process.env.SHOT_TAG ?? 'after';
type Lab = { gesture(k: string, item: string, at: number): void; frames(n: number): Promise<void> };
type G = { state: any; command(c: unknown): void; rigInfo(): { hero: { names: string[] } } }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('OD-2c stage 5: eat / drink with the prop in hand', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch(VP);
  if (TAG !== 'before') {
    const held = await page.evaluate(async () => {
      const tf = (window as unknown as { __tf: G }).__tf;
      document.getElementById('tutSkip')?.click();
      tf.state.inventory.push({ id: 'meat', qty: 2 });
      tf.state.vitals.hunger = 20;
      tf.command({ type: 'eat' });
      await new Promise((r) => setTimeout(r, 600));
      return tf.rigInfo().hero.names.filter((n) => n.startsWith('tool:'));
    });
    expect(held).toEqual(['tool:meat']);
  }
  await page.evaluate(async () => {
    const m = await import(/* @vite-ignore */ '/src/actors/craft-lab.ts');
    (window as unknown as { __lab: Lab }).__lab = m.mountCraftLab();
  });
  for (const [name, key, at] of [['eat', 'toast.eat', 0.24], ['drink', 'toast.drink', 1.1]] as const) {
    await page.evaluate(async ([k, t]) => {
      const lab = (window as unknown as { __lab: Lab }).__lab;
      lab.gesture(k as string, '', t as number);
      await lab.frames(1);
    }, [key, at] as const);
    await page.screenshot({ path: `docs/shots/items-od2c-meal-${TAG}-${name}-956x440.png` });
  }
  await browser.close();
});
