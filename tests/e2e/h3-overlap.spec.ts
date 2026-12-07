import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { launch } from './helpers/touch';

const SELECTORS = [
  '#hud button',
  '.hotbar',
  '.minimap-wrap',
  '.tutorial',
  '.thought-cloud[data-a1="craft"]',
  '.gather-bar',
  '.native-bar',
  '.brand-block',
  '.fps-chip',
  '.toast-stack',
];

async function overlaps(page: Page) {
  return page.evaluate((sel) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const els: { el: HTMLElement; id: string; r: DOMRect }[] = [];
    const seen = new Set<Element>();
    for (const s of sel) {
      document.querySelectorAll(s).forEach((node, i) => {
        const el = node as HTMLElement;
        if (seen.has(el)) return;
        seen.add(el);
        if (el.closest('[hidden]')) return;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.2) return;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) return;
        if (r.width >= vw * 0.9 && r.height >= vh * 0.9) return;
        if (cs.pointerEvents === 'none' && !['.tutorial', '.thought-cloud[data-a1="craft"]', '.gather-bar', '.native-bar', '.minimap-wrap'].some((q) => el.matches(q))) return;
        const label = el.dataset.btn || el.dataset.act || el.id || el.className.toString().split(' ')[0] || el.tagName;
        els.push({ el, id: `${label}`, r });
      });
    }
    const leaf = els.filter((a) => !els.some((b) => b !== a && b.el.contains(a.el)));
    const bad: string[] = [];
    for (let i = 0; i < leaf.length; i++) {
      for (let j = i + 1; j < leaf.length; j++) {
        const a = leaf[i]!.r;
        const b = leaf[j]!.r;
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 1 && h > 1) bad.push(`${leaf[i]!.id} ∩ ${leaf[j]!.id} (${Math.round(w)}x${Math.round(h)})`);
      }
    }
    const blocked: string[] = [];
    for (const l of leaf) {
      if (!l.el.matches('button, .hb') && !l.el.querySelector('button')) continue;
      const btns = l.el.matches('button') ? [l.el] : Array.from(l.el.querySelectorAll('button')) as HTMLElement[];
      for (const b of btns) {
        const r = b.getBoundingClientRect();
        if (r.width < 4 || r.right > vw || r.bottom > vh) continue;
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (top && top !== b && !b.contains(top)) blocked.push(`${l.id} covered by ${(top as HTMLElement).id || top.className}`);
      }
    }
    bad.push(...blocked);
    return { bad, ids: leaf.map((l) => l.id) };
  }, SELECTORS);
}

async function setHotbar(page: Page, tool: string, aiming = false) {
  await page.evaluate(
    ({ tool, aiming }) => {
      const st = (window as unknown as { __tf: { game: { state: { hotbar: (string | null)[]; hotbarIndex: number; player: { aiming: boolean } } } } }).__tf.game.state;
      st.hotbar[0] = tool;
      st.hotbarIndex = 0;
      st.player.aiming = aiming;
    },
    { tool, aiming },
  );
}

for (const [tag, size] of [
  ['844x390', { width: 844, height: 390 }],
  ['932x430', { width: 932, height: 430 }],
] as const) {
  test(`H3: no HUD overlaps @${tag} across tutorial steps and tools`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch(size);
    const failures: string[] = [];
    const check = async (name: string, must: string[] = []) => {
      await page.waitForTimeout(450);
      const r = await overlaps(page);
      for (const m of must) if (!r.ids.includes(m)) failures.push(`${name}: expected visible ${m}, got [${r.ids.join(',')}]`);
      if (!must.includes('fire') && r.ids.includes('fire')) failures.push(`${name}: fire must be hidden`);
      if (!must.includes('aim') && r.ids.includes('aim')) failures.push(`${name}: aim must be hidden`);
      if (name.startsWith('tutorial') && r.ids.includes('thought-cloud')) failures.push(`${name}: cloud must yield to tutorial`);
      await page.screenshot({ path: `test-results/h3-${tag}-${name.replace(/[^a-z0-9]+/gi, '_')}.png` });
      if (r.bad.length) failures.push(`${name}: ${r.bad.join('; ')} [${r.ids.join(',')}]`);
    };

    await setHotbar(page, 'axe');
    for (let step = 0; step < 4; step++) {
      await page.evaluate((s) => {
        (window as unknown as { __tf: { tutorialStep?: (n: number) => void } }).__tf.tutorialStep?.(s);
      }, step);
      await check(`tutorial step ${step}`, ['tutorial', 'menu', 'bag', 'minimapWrap', 'hotbar']);
    }
    await page.evaluate(() => (document.getElementById("tutSkip") as HTMLButtonElement | null)?.click());
    await check('after skip, axe', ['thought-cloud', 'menu', 'minimapWrap', 'hotbar', 'action', 'jump', 'crouch', 'party']);
    await setHotbar(page, 'dart_rifle', false);
    await check('dart rifle, not aiming', ['aim', 'fire']); // a ranged tool always shows Aim + Fire (hud.ts: `ranged`)
    await setHotbar(page, 'dart_rifle', true);
    await check('dart rifle, aiming (Aim+Fire)', ['aim', 'fire']);
    await setHotbar(page, 'axe');
    await page.evaluate(() => {
      const tf = (window as unknown as { __tf: { game: { state: { npcs: { x: number; z: number; hostile?: boolean; role?: string; profession?: string }[]; player: { position: { x: number; y: number; z: number } } }; heightAt: (x: number, z: number) => number } } }).__tf;
      const st = tf.game.state;
      const n = st.npcs.find((x) => !x.hostile && x.role !== 'child' && x.profession !== 'child')!;
      st.player.position.x = n.x + 1.6;
      st.player.position.z = n.z;
      st.player.position.y = tf.game.heightAt(n.x, n.z) + 1;
    });
    await check('talk near villager');
    await page.evaluate(() => {
      const tf = (window as unknown as { __tf: { goNear: (k?: string) => string | null } }).__tf;
      tf.goNear('tree');
    });
    await check('gather near tree');
    expect(failures, failures.join('\n')).toEqual([]);
    await browser.close();
  });
}
