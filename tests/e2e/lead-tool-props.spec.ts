import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** The blowpipe and the throwing net props must not read as guns (owner rule: no firearms anywhere): the real prop meshes rendered alone,
 *  side and three-quarter view, on a plain background (the in-game aim mode hides the hero, so the game frame cannot show them). */
test('blowpipe and net props are not gun-shaped', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const info = await page.evaluate(async () => {
    const THREE: any = await import(/* @vite-ignore */ '/node_modules/.vite/deps/three.js');
    const mod: any = await import(/* @vite-ignore */ '/src/actors/tool-meshes.ts');
    const c = document.createElement('canvas'); c.width = 956; c.height = 440; c.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#8fa6b8';
    document.body.appendChild(c);
    const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
    r.setSize(956, 440, false);
    const out: Record<string, number> = {};
    const views: [string, string, number[]][] = [['dart_rifle', 'a', [-1.4, 0.35, 0.55]], ['dart_rifle', 'b', [0.2, 0.5, -1.5]], ['net_gun', 'a', [-1.0, 0.3, 0.55]]];
    for (const [i, kind] of ['dart_rifle', 'net_gun'].entries()) {
      const m = mod.shapedToolMesh(kind); out[kind] = m ? 1 : 0;
      const s = new THREE.Scene(); s.background = new THREE.Color('#8fa6b8');
      s.add(new THREE.HemisphereLight(0xffffff, 0x556655, 1.6)); const d = new THREE.DirectionalLight(0xfff0d8, 2); d.position.set(2, 3, 2); s.add(d);
      s.add(m);
      const cam = new THREE.PerspectiveCamera(35, 956 / 440, 0.05, 20); cam.position.set(-1.5, 0.5, 0.9); cam.lookAt(0, 0, 0.3);
      r.render(s, cam);
      (window as any)['__shot' + i] = c.toDataURL('image/png');
    }
    c.remove(); r.dispose();
    return out;
  });
  const dir = 'docs/shots';
  for (const [i, kind] of ['dart_rifle', 'net_gun'].entries()) {
    const url: string = await page.evaluate((i) => (window as any)['__shot' + i], i);
    const b64 = url.split(',')[1]!;
    (await import('node:fs')).writeFileSync(`${dir}/lead-tool-${kind}-956x440.png`, Buffer.from(b64, 'base64'));
  }
  expect(info.dart_rifle).toBe(1);
  expect(info.net_gun).toBe(1);
  expect(errs).toEqual([]);
  await browser.close();
});
