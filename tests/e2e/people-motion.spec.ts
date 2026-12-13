/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * People motion + villager variety at the phone viewport.
 * Studio lineup (not the full world): idle, walk with planted feet, dialogue gesture.
 * SHOT=before|after picks the filename. The after run also checks triangle budget,
 * arm opposition and that one foot stays put while the body walks.
 */
const SHOT = process.env.SHOT ?? 'after';

test('people: varied villagers, gait, talk, foot plant, triangle budget', async ({}, testInfo) => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const report = await page.evaluate(async () => {
    const THREE: any = await import('/node_modules/.vite/deps/three.js').catch(() => import('three' as any));
    const F: any = await import('/src/actors/fauna.ts');
    const Look: any = await import('/src/actors/npc-look.ts');
    const Life: any = await import('/src/actors/npc-life.ts');
    const Ground: any = await import('/src/actors/grounding.ts');
    const Hero: any = await import('/src/actors/character.ts');
    Ground.setAnimationGround({ heightAt: () => 0 });
    const canvas = document.createElement('canvas');
    canvas.width = 956;
    canvas.height = 440;
    Object.assign(canvas.style, { position: 'fixed', left: '0', top: '0', width: '956px', height: '440px', zIndex: '99999' });
    document.body.appendChild(canvas);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#c5d4c4');
    scene.add(new THREE.HemisphereLight('#f4f7ff', '#6a5a40', 1.15));
    const sun = new THREE.DirectionalLight('#fff4e0', 1.8);
    sun.position.set(6, 10, 8);
    scene.add(sun);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(12, 40), new THREE.MeshStandardMaterial({ color: '#8d7a58', roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
    const cam = new THREE.PerspectiveCamera(46, 956 / 440, 0.1, 80);
    cam.position.set(0, 1.5, 6.6);
    cam.lookAt(-0.2, 1.02, 0);
    const base = { mood: 'idle', homeX: 0, homeZ: 0, villageId: 'lab', job: 'idle', jobT: 0, tx: 0, tz: 0, age: 30, cool: 0, hp: 10, maxHp: 10, hostile: false, hiredT: 0, taskTargetId: null, knockedOutT: 0, y: 0, z: 0, yaw: 0, cargo: null };
    const cast = [
      { id: 'p-elder', role: 'elder', gender: 'm', palette: 2, profession: 'elder', anim: 'idle', taskKind: 'idle' },
      { id: 'p-smith', role: 'migrant', gender: 'm', palette: 0, profession: 'builder', anim: 'idle', taskKind: 'idle' },
      { id: 'p-herbal', role: 'migrant', gender: 'f', palette: 1, profession: 'forager', anim: 'idle', taskKind: 'idle' },
      { id: 'p-fisher', role: 'migrant', gender: 'm', palette: 3, profession: 'fisher', anim: 'idle', taskKind: 'idle' },
      { id: 'p-trader', role: 'trader', gender: 'f', palette: 2, profession: 'trader', anim: 'idle', taskKind: 'idle' },
      { id: 'p-child', role: 'child', gender: 'f', palette: 1, profession: 'child', anim: 'idle', taskKind: 'idle' },
    ].map((c, i) => ({ ...base, ...c, x: (i - 2.2) * 0.92 }));
    const meshes = cast.map((n) => {
      const m = F.createNpcMesh(n);
      m.position.set(n.x, 0, 0);
      m.rotation.y = 0;
      scene.add(m);
      return m;
    });
    const hero = Hero.createHeroStylized();
    hero.root.position.set(-2.55, 0, 0);
    hero.setAnim('idle');
    scene.add(hero.root);
    const count = (m: any) => {
      let calls = 0;
      let tris = 0;
      m.traverseVisible((o: any) => {
        if (!o.isMesh || !o.layers.isEnabled(0)) return;
        calls++;
        const g = o.geometry;
        tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      });
      return { calls, tris: Math.round(tris) };
    };
    const stats = meshes.map(count);
    const farStats = count(Look.createVillager(cast[1], true, 'far'));
    const step = (dt: number) => {
      for (let i = 0; i < cast.length; i++) {
        const n = cast[i]!;
        const m = meshes[i]!;
        m.userData.poser.setAnim(n.anim);
        m.userData.poser.update(dt);
        Life.npcLife(m, n, n.anim, dt, { x: 0, y: 1.5, z: 6 });
      }
      hero.update(dt);
    };
    const breath: number[] = [];
    const sway: number[] = [];
    for (let k = 0; k < 140; k++) {
      step(1 / 30);
      breath.push(meshes[1].userData.joints.torso.position.y);
      sway.push(meshes[1].userData.joints.torso.rotation.z);
    }
    renderer.render(scene, cam);
    (window as any).__people = { THREE, scene, cam, renderer, cast, meshes, hero, step, count };
    const span = (xs: number[]) => Math.max(...xs) - Math.min(...xs);
    return {
      stats,
      breath: span(breath),
      sway: span(sway),
      hasFoot: meshes.every((m) => !!m.userData.joints.legL.foot && !!m.userData.joints.legR.foot),
      far: farStats,
    };
  });
  await page.screenshot({ path: `docs/shots/people-npc-idle-${SHOT}-956x440.png` });

  const walk = await page.evaluate(async () => {
    const L = (window as any).__people;
    const THREE = L.THREE;
    for (const n of L.cast) n.anim = 'walk';
    L.hero.setAnim('walk');
    const footL = L.meshes[2].userData.joints.legL.foot;
    const footR = L.meshes[2].userData.joints.legR.foot;
    const prevL = new THREE.Vector3();
    const prevR = new THREE.Vector3();
    const nowL = new THREE.Vector3();
    const nowR = new THREE.Vector3();
    const horiz = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z);
    const mins: number[] = [];
    let opposed = 0;
    for (let k = 0; k < 100; k++) {
      if (footL && footR) { footL.getWorldPosition(prevL); footR.getWorldPosition(prevR); }
      for (const m of L.meshes) m.position.z += 1.35 / 30;
      L.hero.root.position.z += 1.5 / 30;
      L.step(1 / 30);
      if (footL && footR) {
        const dL = horiz(footL.getWorldPosition(nowL), prevL);
        const dR = horiz(footR.getWorldPosition(nowR), prevR);
        mins.push(Math.min(dL, dR));
      }
      const sL = L.meshes[2].userData.joints.armL.shoulder.rotation.x;
      const sR = L.meshes[2].userData.joints.armR.shoulder.rotation.x;
      if (Math.abs(sL) > 0.35 && Math.abs(sR) > 0.35 && Math.sign(sL) !== Math.sign(sR)) opposed++;
    }
    // Freeze where the arms are clearly opposite, so the still shows the swing.
    let posed = false;
    for (let k = 0; k < 40 && !posed; k++) {
      for (const m of L.meshes) m.position.z += 1.35 / 30;
      L.hero.root.position.z += 1.5 / 30;
      L.step(1 / 30);
      const sL = L.meshes[2].userData.joints.armL.shoulder.rotation.x;
      const sR = L.meshes[2].userData.joints.armR.shoulder.rotation.x;
      if (sL > 0.65 && sR < -0.65) posed = true;
    }
    const z = L.meshes[2].position.z;
    L.cam.position.set(0, 1.35, z + 6.6);
    L.cam.lookAt(0, 1.05, z);
    L.renderer.render(L.scene, L.cam);
    const tail = mins.slice(20);
    const mean = tail.length ? tail.reduce((s: number, v: number) => s + v, 0) / tail.length : 1;
    return { meanMinFoot: mean, opposed, heroCalls: L.count(L.hero.root) };
  });
  await page.screenshot({ path: `docs/shots/people-npc-walk-${SHOT}-956x440.png` });

  const talk = await page.evaluate(async () => {
    const L = (window as any).__people;
    for (const n of L.cast) { n.anim = 'talk'; n.taskKind = 'idle'; }
    L.hero.setAnim('talk');
    for (const m of L.meshes) m.position.z = 0;
    L.hero.root.position.set(-2.55, 0, 0);
    let arm = 0;
    let head = 0;
    for (let k = 0; k < 200; k++) {
      L.step(1 / 30);
      const j = L.meshes[1].userData.joints;
      const a = Math.abs(j.armR.shoulder.rotation.x) + Math.abs(j.armR.shoulder.rotation.z);
      const h = Math.abs(j.head.rotation.x);
      if (a + h > arm + head) { arm = a; head = h; }
      if (j.armR.shoulder.rotation.x < -1.15 && Math.abs(j.armL.shoulder.rotation.x) < 0.7) break;
    }
    L.cam.position.set(0.2, 1.35, 4.3);
    L.cam.lookAt(0.2, 1.25, 0);
    L.renderer.render(L.scene, L.cam);
    return { arm, head };
  });
  await page.screenshot({ path: `docs/shots/people-npc-talk-${SHOT}-956x440.png` });
  await browser.close();

  const maxTris = Math.max(...report.stats.map((s) => s.tris));
  const maxCalls = Math.max(...report.stats.map((s) => s.calls));
  testInfo.annotations.push({
    type: 'people',
    description: JSON.stringify({
      shot: SHOT,
      perVillager: report.stats,
    far: report.far,
      maxTris,
      maxCalls,
      breath: +report.breath.toFixed(4),
      sway: +report.sway.toFixed(4),
      foot: +walk.meanMinFoot.toFixed(4),
      opposed: walk.opposed,
      talkArm: +talk.arm.toFixed(3),
      talkHead: +talk.head.toFixed(3),
    }),
  });
  console.log(JSON.stringify({
    shot: SHOT,
    perVillager: report.stats,
    far: report.far,
    maxTris: Math.max(...report.stats.map((s) => s.tris)),
    maxCalls: Math.max(...report.stats.map((s) => s.calls)),
    breath: +report.breath.toFixed(4),
    sway: +report.sway.toFixed(4),
    foot: +walk.meanMinFoot.toFixed(4),
    opposed: walk.opposed,
    talkArm: +talk.arm.toFixed(3),
    talkHead: +talk.head.toFixed(3),
  }));
  if (SHOT === 'before') return;
  expect(report.hasFoot).toBe(true);
  expect(maxCalls).toBeLessThanOrEqual(6);
  expect(maxTris).toBeLessThanOrEqual(7200);
  expect(report.breath).toBeGreaterThan(0.012);
  expect(report.sway).toBeGreaterThan(0.06);
  expect(walk.opposed).toBeGreaterThan(8);
  expect(walk.meanMinFoot).toBeLessThan(0.025);
  expect(talk.arm + talk.head).toBeGreaterThan(0.45);
});
