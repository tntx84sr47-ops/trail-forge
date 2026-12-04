/* Perf pass helper: per scene-group draw calls / triangles at the five bench spots (medium tier).
 * node docs/qa/perf-offenders.cjs [url] [out.json]
 * Counts come from three's renderer.info for one render of the scene with only ONE top-level child visible,
 * so they include that group's shadow-pass draws. Frame times from SwiftShader are not reported on purpose. */
const { chromium } = require('@playwright/test');
const fs = require('fs');
const base = process.argv[2] || 'http://127.0.0.1:4851/';
const out = process.argv[3] || '/tmp/perf-offenders.json';
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.goto(`${base}?gpu=1&q=medium`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => !!window.__tf?.goCamp, null, { timeout: 180000 });
  await p.waitForTimeout(3000);
  await p.evaluate(() => {
    const g = document.getElementById('rotateGate');
    if (g) g.hidden = true;
    window.__tf.command({ type: 'setQuality', q: 'medium' });
    window.__tf.goCamp();
    document.getElementById('tutSkip')?.click();
  });
  await p.waitForTimeout(8000);
  const res = {};
  for (const spot of ['camp', 'forest', 'lake', 'village', 'hill']) {
    await p.evaluate((s) => window.__tf.shotSpot(s), spot);
    await p.waitForTimeout(6000);
    res[spot] = await p.evaluate(() => {
      const tf = window.__tf;
      const scene = tf.scene;
      const kids = scene.children;
      const vis = kids.map((c) => c.visible);
      const total = tf.sceneInfo();
      const rows = [];
      kids.forEach((c, i) => {
        kids.forEach((o, j) => (o.visible = i === j && vis[j]));
        const s = tf.sceneInfo();
        let meshes = 0;
        let instances = 0;
        c.traverse((o) => {
          if (o.isMesh) {
            meshes++;
            if (o.isInstancedMesh) instances += o.count;
          }
        });
        rows.push({ i, name: c.name || c.type, kids: c.children.length, meshes, instances, calls: s.drawCalls, tris: s.triangles });
      });
      kids.forEach((o, j) => (o.visible = vis[j]));
      return { total: { calls: total.drawCalls, tris: total.triangles, geo: total.geometries, tex: total.textures, shadows: total.shadows }, rows: rows.filter((r) => r.calls > 0).sort((a, b) => b.calls - a.calls) };
    });
  }
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  for (const [k, v] of Object.entries(res)) {
    console.log(`== ${k}: calls ${v.total.calls} tris ${v.total.tris} geo ${v.total.geo} tex ${v.total.tex} shadows ${v.total.shadows}`);
    for (const r of v.rows.slice(0, 8)) console.log(`   ${String(r.calls).padStart(4)} calls ${String(r.tris).padStart(7)} tris  ${r.name} (kids ${r.kids}, meshes ${r.meshes}, inst ${r.instances})`);
  }
  await b.close();
})();
