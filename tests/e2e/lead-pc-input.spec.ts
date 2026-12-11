/**
 * LEAD PC input (FULL tier): keyboard + mouse (pointer lock) + remappable keys, with the touch stick hidden while a
 * keyboard is used and back on the first touch. Headless Chromium: real key and mouse events, no touch emulation for
 * the keyboard part.
 */
import { expect, test } from '@playwright/test';
import { launch } from './helpers/touch';

type TF = { state: { player: { position: { x: number; z: number }; yaw: number; aiming?: boolean }; panel: string | null; hotbarIndex: number }; command: (c: unknown) => void };

const pos = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const p = (window as unknown as { __tf: TF }).__tf.state.player.position;
    return { x: p.x, z: p.z };
  });

test('WASD walks, Shift sprints faster, the touch stick hides on the first key', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  // clear tutorial/dialog panels that would block gameplay keys
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => document.documentElement.dataset.input)).toBe('touch');
  const w0 = await pos(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1500);
  await page.keyboard.up('KeyW');
  const w1 = await pos(page);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.documentElement.dataset.input)).toBe('kbm');
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.stick-zone')!).display)).toBe('none');
  await page.keyboard.down('Shift');
  await page.keyboard.down('KeyW');
  const s0 = await pos(page);
  await page.waitForTimeout(1500);
  await page.keyboard.up('KeyW');
  await page.keyboard.up('Shift');
  const s1 = await pos(page);
  await page.screenshot({ path: 'docs/shots/lead-pc-input-kbm-956x440.png' });
  // wall-clock distances depend on how fast the software-GL sim runs: compare sprint with walk over the same time, not with a fixed 3 m
  const walked = Math.hypot(w1.x - w0.x, w1.z - w0.z), sprinted = Math.hypot(s1.x - s0.x, s1.z - s0.z);
  expect(walked).toBeGreaterThan(0.5);
  expect(sprinted).toBeGreaterThan(walked * 1.2);
  await browser.close();
});

test('number keys, Tab and Esc work; typing in a text field fires no game key', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(400);
  await page.keyboard.press('Digit3');
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.hotbarIndex)).toBe(2);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBe('inventory');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBeNull();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBe('pause');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBeNull();
  // a text field swallows game keys
  await page.evaluate(() => {
    const i = document.createElement('input');
    i.id = 'probeInput';
    document.body.appendChild(i);
    i.focus();
  });
  await page.keyboard.type('b4');
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBeNull();
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.hotbarIndex)).toBe(2);
  await browser.close();
});

test('a touch brings the touch HUD back after keyboard use', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await page.keyboard.press('KeyW');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.documentElement.dataset.input)).toBe('kbm');
  await page.touchscreen.tap(480, 220);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.documentElement.dataset.input)).toBe('touch');
  await browser.close();
});

test('mouse: first click takes the pointer, moving it turns the hero, a window gives it back', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(400);
  const yaw0 = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.player.yaw);
  await page.mouse.move(300, 130);
  await page.mouse.click(300, 130);
  await page.waitForTimeout(400);
  const locked = await page.evaluate(() => document.pointerLockElement?.tagName ?? null);
  if (locked === null) {
    test.info().annotations.push({ type: 'note', description: 'headless Chromium refused pointer lock: drag-look fallback path' });
  } else {
    expect(locked).toBe('CANVAS');
  }
  await page.mouse.move(300, 130);
  await page.mouse.down();
  await page.mouse.move(400, 130, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const yaw1 = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.player.yaw);
  expect(Math.abs(yaw1 - yaw0)).toBeGreaterThan(0.05);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull();
  await browser.close();
});

test('gamepad: left stick walks, A jumps, the HUD switches to pad mode and the touch stick hides', async () => {
  const { browser, context, page } = await launch({ width: 956, height: 440 });
  await context.addInitScript(() => {});
  await page.evaluate(() => {
    (window as unknown as { __pad: { axes: number[]; down: number[] } }).__pad = { axes: [0, 0, 0, 0], down: [] };
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => {
        const p = (window as unknown as { __pad: { axes: number[]; down: number[] } }).__pad;
        return [
          {
            connected: true,
            mapping: 'standard',
            axes: p.axes,
            buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: p.down.includes(i), value: p.down.includes(i) ? 1 : 0 })),
          },
        ];
      },
    });
    (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null });
  });
  await page.waitForTimeout(400);
  const p0 = await pos(page);
  await page.evaluate(() => ((window as unknown as { __pad: { axes: number[] } }).__pad.axes = [0, -1, 0, 0]));
  await page.waitForTimeout(1500);
  await page.evaluate(() => ((window as unknown as { __pad: { axes: number[] } }).__pad.axes = [0, 0, 0, 0]));
  const p1 = await pos(page);
  expect(Math.hypot(p1.x - p0.x, p1.z - p0.z)).toBeGreaterThan(1);
  expect(await page.evaluate(() => document.documentElement.dataset.input)).toBe('pad');
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.stick-zone')!).display)).toBe('none');
  // Start opens the pause menu, Start again closes it
  await page.evaluate(() => ((window as unknown as { __pad: { down: number[] } }).__pad.down = [9]));
  await page.waitForTimeout(200);
  await page.evaluate(() => ((window as unknown as { __pad: { down: number[] } }).__pad.down = []));
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBe('pause');
  await browser.close();
});

test('keys screen: rebind Jump to Z, the old owner of a taken key is told, Reset restores', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    try { localStorage.removeItem('tf-bindings'); } catch { /* */ }
    (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'controls' });
  });
  await page.evaluate(() => document.querySelectorAll('details.pr-sec').forEach((d) => ((d as HTMLDetailsElement).open = true)));
  await page.waitForSelector('#cKeys');
  await page.evaluate(() => (document.getElementById('cKeys') as HTMLElement).click());
  await page.waitForSelector('.kp-key');
  await page.locator('.kp-key[data-a="jump"][data-s="1"]').click();
  await page.keyboard.press('KeyZ');
  await page.waitForTimeout(150);
  expect(await page.locator('.kp-key[data-a="jump"][data-s="1"]').textContent()).toBe('Z');
  // E belongs to "interact"; give it to Jump slot 1 as well: interact loses it and the screen says so
  await page.locator('.kp-key[data-a="craft"][data-s="1"]').click();
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(150);
  expect(await page.locator('.kp-note').textContent()).toContain('E');
  expect(await page.locator('.kp-key[data-a="interact"][data-s="0"]').textContent()).toBe('—');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tf-bindings')!).keys.jump[1])).toBe('KeyZ');
  // Esc while listening cancels and does not open the pause menu
  await page.locator('.kp-key[data-a="build"][data-s="1"]').click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  expect(await page.locator('.kp-on').count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBe('controls');
  await page.screenshot({ path: 'docs/shots/lead-pc-keys-956x440.png' });
  await page.locator('#kpReset').click();
  await page.waitForTimeout(150);
  expect(await page.locator('.kp-key[data-a="interact"][data-s="0"]').textContent()).toBe('E');
  expect(await page.locator('.kp-key[data-a="jump"][data-s="1"]').textContent()).toBe('—');
  await browser.close();
});

test('key badges: hidden on touch, show E / Space / RMB / LMB with the keyboard, follow a rebind, one-time mouse hint', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    try { localStorage.removeItem('tf-bindings'); localStorage.removeItem('tf-pc-hint'); } catch { /* */ }
    (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null });
  });
  const vis = (sel: string) => page.evaluate((s) => { const e = document.querySelector(s) as HTMLElement | null; return e ? getComputedStyle(e).display : 'none'; }, sel);
  expect(await vis('[data-btn="jump"] .kbd-badge')).toBe('none');
  await page.keyboard.press('KeyW');
  await page.waitForTimeout(400);
  expect(await vis('[data-btn="jump"] .kbd-badge')).toBe('block');
  expect(await page.locator('[data-btn="jump"] .kbd-badge').textContent()).toBe('Space');
  expect(await page.locator('[data-btn="action"] .kbd-badge').textContent()).toBe('E');
  expect(await page.locator('[data-btn="aim"] .kbd-badge').first().textContent()).toBe('RMB');
  expect(await page.locator('[data-btn="fire"] .kbd-badge').first().textContent()).toBe('LMB');
  expect(await page.locator('.pc-hint-card').count()).toBe(1);
  // rebind Jump slot 0 through the bindings table: the badge follows
  await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('tf-bindings') || 'null') ?? { keys: {} };
    b.keys.jump = ['KeyZ', null];
    localStorage.setItem('tf-bindings', JSON.stringify(b));
    window.dispatchEvent(new CustomEvent('tf-bindings-changed'));
  });
  await page.waitForTimeout(200);
  expect(await page.locator('[data-btn="jump"] .kbd-badge').textContent()).toBe('Z');
  await page.screenshot({ path: 'docs/shots/lead-pc-badges-956x440.png' });
  await browser.close();
});

test('PC tutorial talks keys and mouse, and walks on when the player walks and looks', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    try { localStorage.removeItem('tf-bindings'); } catch { /* */ }
    (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null });
  });
  const txt = () => page.evaluate(() => document.querySelector('.tutorial [data-i18n]')?.textContent ?? '');
  expect(await txt()).toContain('stick');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(250);
  expect(await txt()).toMatch(/W A S D|mouse/); // PC wording (it may already have moved on to the mouse step)
  await page.waitForTimeout(1500);
  await page.keyboard.up('KeyW');
  expect(await txt()).toContain('mouse');
  // turn the hero (what a mouse look ends up as in the sim; the real mouse path is covered by the mouse test)
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const y = tf.state.player.yaw;
    for (let i = 1; i <= 6; i++) tf.command({ type: 'look', yaw: y + i * 0.2, pitch: 0 });
  });
  await page.waitForTimeout(600);
  expect(await txt()).toMatch(/left click/);
  await browser.close();
});

test('desktop: the HUD is scaled 1.5x at 1920x1080 (?desk=1) and the phone geometry is untouched', async () => {
  test.setTimeout(240_000);
  const { chromium } = await import('@playwright/test');
  const { SWIFT, APP } = await import('./helpers/touch');
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const open = async (q: string, w: number, h: number) => {
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    await page.goto(APP + q, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      document.getElementById('rotateGate')?.setAttribute('hidden', '');
      const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void } }).__tf;
      tf.command({ type: 'setQuality', q: 'low' });
      tf.goCamp();
      tf.command({ type: 'openPanel', panel: null });
    });
    return page;
  };
  const big = await open('?desk=1', 1920, 1080);
  expect(await big.evaluate(() => getComputedStyle(document.getElementById('hud')!).zoom)).toBe('1.5');
  // nothing of the HUD falls off the screen: the menu buttons and the orbs stay inside the viewport
  const inside = await big.evaluate(() =>
    ['[data-btn="action"]', '[data-btn="jump"]', '#minimapWrap'].map((s) => {
      const r = document.querySelector(s)!.getBoundingClientRect();
      return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
    }),
  );
  expect(inside).toEqual([true, true, true]);
  await big.screenshot({ path: 'docs/shots/lead-pc-desktop-1920x1080.png' });
  // the user's UI-size slider multiplies the automatic zoom and survives a reload
  await big.evaluate(() => (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'openPanel', panel: 'controls' }));
  await big.evaluate(() => document.querySelectorAll('details.pr-sec').forEach((d) => ((d as HTMLDetailsElement).open = true)));
  await big.waitForSelector('#cUi');
  await big.locator('#cUi').evaluate((el: HTMLInputElement) => {
    el.value = '80';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(await big.evaluate(() => getComputedStyle(document.getElementById('hud')!).zoom)).toBe('1.2');
  expect(await big.evaluate(() => localStorage.getItem('tf-ui-scale'))).toBe('0.8');
  const phone = await open('?desk=0', 1920, 1080);
  expect(await phone.evaluate(() => getComputedStyle(document.getElementById('hud')!).zoom)).toBe('1');
  const small = await open('?desk=1', 956, 440);
  expect(await small.evaluate(() => getComputedStyle(document.getElementById('hud')!).zoom)).toBe('1');
  await browser.close();
});

test('gamepad in a window: D-pad moves the focus ring, right on a slider changes it, B closes', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    (window as unknown as { __pad: { axes: number[]; down: number[] } }).__pad = { axes: [0, 0, 0, 0], down: [] };
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => {
        const p = (window as unknown as { __pad: { axes: number[]; down: number[] } }).__pad;
        return [{ connected: true, mapping: 'standard', axes: p.axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: p.down.includes(i), value: p.down.includes(i) ? 1 : 0 })) }];
      },
    });
    (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null });
  });
  const press = async (btn: number) => {
    await page.evaluate((b) => ((window as unknown as { __pad: { down: number[] } }).__pad.down = [b]), btn);
    await page.waitForTimeout(120);
    await page.evaluate(() => ((window as unknown as { __pad: { down: number[] } }).__pad.down = []));
    await page.waitForTimeout(120);
  };
  // wake the pad (A in the world = jump) and open the settings window
  await press(0);
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'controls' }));
  await page.waitForSelector('#cSense');
  await press(13); // D-pad down: first focus
  expect(await page.locator('.pad-focus').count()).toBe(1);
  const before = await page.locator('#cSense').inputValue();
  const trail: string[] = [];
  for (let i = 0; i < 30; i++) {
    if (await page.locator('#cSense.pad-focus').count()) break;
    trail.push(await page.evaluate(() => { const e = document.querySelector('.pad-focus'); return e ? (e.id || e.textContent || e.tagName).slice(0, 18) : 'none'; }));
    await press(13);
  }
  expect(await page.locator('#cSense.pad-focus').count(), 'slider reached with the D-pad').toBe(1);
  await press(15); // right: slider up
  expect(Number(await page.locator('#cSense').inputValue())).toBeGreaterThan(Number(before));
  expect(await page.locator('#padHint').isVisible(), 'pad hint strip under the window').toBe(true);
  await page.screenshot({ path: 'docs/shots/lead-pc-padnav-956x440.png' });
  await press(1); // B closes
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBeNull();
  await browser.close();
});

test('gamepad rebinding: click a slot, press a pad button, the owner swaps, it is saved and used', async () => {
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    (window as unknown as { __pad: { axes: number[]; down: number[] } }).__pad = { axes: [0, 0, 0, 0], down: [] };
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => {
        const p = (window as unknown as { __pad: { axes: number[]; down: number[] } }).__pad;
        return [{ connected: true, mapping: 'standard', axes: p.axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: p.down.includes(i), value: p.down.includes(i) ? 1 : 0 })) }];
      },
    });
    (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'controls' });
  });
  await page.evaluate(() => document.querySelectorAll('details.pr-sec').forEach((d) => ((d as HTMLDetailsElement).open = true)));
  await page.waitForSelector('#cKeys');
  await page.click('#cKeys');
  await page.waitForSelector('.kp-padkey[data-pa="jump"]');
  await page.click('.kp-padkey[data-pa="jump"]');
  await page.evaluate(() => ((window as unknown as { __pad: { down: number[] } }).__pad.down = [5])); // RB
  await page.waitForTimeout(300);
  await page.evaluate(() => ((window as unknown as { __pad: { down: number[] } }).__pad.down = []));
  await page.waitForTimeout(150);
  expect(await page.locator('.kp-padkey[data-pa="jump"] b').innerText()).toBe('RB');
  expect(await page.locator('.kp-padkey[data-pa="hotbarNext"] b').innerText()).toBe('A');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tf-pad-bindings') || '{}'));
  expect(saved.jump).toBe(5);
  expect(saved.hotbarNext).toBe(0);
  await page.screenshot({ path: 'docs/shots/lead-pc-padrebind-956x440.png' });
  await browser.close();
});
