import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G156: fauna/mobs are recognizable — no upright stick horns, no single-cylinder stick legs. */
test('G156: deer wolf fox have snout ears legs not sticks', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots/g156', { recursive: true });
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
  await page.waitForTimeout(500);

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
    if (st.story) st.story.card = null;

    const THREE = await import('/node_modules/three/build/three.module.js');
    const { createAnimalMesh } = await import('/src/actors/fauna.ts');
    const { creatureTriangles } = await import('/src/mobs/creature-view.ts');

    const report: Record<string, unknown> = {};
    for (const kind of ['deer', 'wolf', 'fox', 'boar'] as const) {
      const mesh = createAnimalMesh(kind);
      mesh.updateMatrixWorld(true);
      let legPivots = (mesh.userData.motionLegs as unknown[] | undefined)?.filter(Boolean).length ?? 0;
      let meshCount = 0;
      let maxChildH = 0;
      let uprightCone = 0;
      mesh.traverse((o: any) => {
        if (o.isMesh) {
          meshCount++;
          const box = new THREE.Box3().setFromObject(o);
          maxChildH = Math.max(maxChildH, box.max.y - box.min.y);
          // Old antlers were tall thin cones standing nearly vertical on the head
          const g = o.geometry;
          if (g?.type === 'ConeGeometry' || (g?.parameters?.radialSegments != null && g.parameters.height != null && g.parameters.radius != null)) {
            const h = g.parameters?.height ?? 0;
            const r = g.parameters?.radius ?? g.parameters?.radiusTop ?? 1;
            if (h > 0.3 && r < 0.08 && Math.abs(o.rotation.z) < 0.2) uprightCone++;
          }
        }
      });
      const box = new THREE.Box3().setFromObject(mesh);
      const size = box.getSize(new THREE.Vector3());
      report[kind] = {
        legPivots,
        meshCount,
        size: { x: +size.x.toFixed(2), y: +size.y.toFixed(2), z: +size.z.toFixed(2) },
        uprightCone,
        hasHead: !!mesh.userData.motionHead,
        hasTail: !!mesh.userData.motionTail,
      };
    }

    const tris: Record<string, number> = {};
    for (const id of ['touched_wolf', 'touched_boar', 'touched_raccoon'] as const) {
      tris[id] = creatureTriangles(id);
    }

    // Place live deer/wolf near camp for a screenshot
    const camp = st.camp;
    const kinds = ['deer', 'wolf', 'fox', 'boar'] as const;
    st.animals.length = 0;
    kinds.forEach((k, i) => {
      const x = camp.x + (i - 1.5) * 2.2;
      const z = camp.z + 3.5;
      st.animals.push({
        id: `g156_${k}`,
        kind: k,
        x,
        y: tf.game.heightAt(x, z),
        z,
        yaw: Math.PI,
        anim: 'idle',
        fear: 0,
        homeX: x,
        homeZ: z,
      });
    });
    st.player.position.x = camp.x;
    st.player.position.z = camp.z + 7.5;
    st.player.position.y = tf.game.heightAt(camp.x, camp.z + 7.5) + 1.2;
    st.player.yaw = Math.PI;
    st.walkTarget = null;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise((r) => setTimeout(r, 200));

    return { report, tris };
  });

  await page.screenshot({ path: 'docs/shots/g156/creatures-lineup-956x440.png' });

  for (const kind of ['deer', 'wolf', 'fox', 'boar'] as const) {
    const r = info.report[kind] as { legPivots: number; uprightCone: number; hasHead: boolean; hasTail: boolean; size: { y: number } };
    rec(`${kind}_4_leg_pivots`, r.legPivots === 4, JSON.stringify(r));
    rec(`${kind}_has_head_tail`, r.hasHead && r.hasTail, JSON.stringify(r));
    rec(`${kind}_no_upright_horn_sticks`, r.uprightCone === 0, JSON.stringify(r));
    rec(`${kind}_readable_height`, r.size.y >= 0.9, JSON.stringify(r.size));
  }
  for (const [id, n] of Object.entries(info.tris)) {
    rec(`${id}_tris_le_1500`, (n as number) <= 1500, String(n));
  }

  const fail = rows.filter((r) => r.status === 'FAIL');
  writeFileSync(
    'docs/qa/g156-creature-look.md',
    ['# G156 creature look', '', ...rows.map((r) => `- ${r.status} ${r.check}${r.note ? ` — ${r.note}` : ''}`), ''].join('\n'),
  );
  await browser.close();
  expect(fail, fail.map((f) => f.check).join(', ')).toEqual([]);
});
