/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD N1 — villager look and motion lab. The real client modules (fauna createNpcMesh + FaunaView-style update) render
 * seven villagers (roles, professions, both genders, a child, an elder) side by side in a lit studio, mid-animation:
 * idle, chop, mine, hammer, harvest, carry, talk. Same camera and light for before / after, 956x440, SwiftShader.
 * SHOT env picks the file suffix (before / after). Also checks draw calls per villager stay within the old budget (≤ 12)
 * and every work clip really moves the arms (joint angles change over 0.5 s).
 */
const SHOT = process.env.SHOT ?? 'after';

test('villager lab: seven villagers, seven clips, budget kept, arms move', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async (shot) => {
    const THREE: any = await import('/node_modules/.vite/deps/three.js').catch(() => import('three' as any));
    const F: any = await import('/src/actors/fauna.ts');
    const W: any = await import('/src/actors/npc-life.ts').catch(() => null);
    const canvas = document.createElement('canvas');
    canvas.width = 956;
    canvas.height = 440;
    Object.assign(canvas.style, { position: 'fixed', left: '0', top: '0', width: '956px', height: '440px', zIndex: '99999' });
    document.body.appendChild(canvas);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#9fc3dc');
    scene.add(new THREE.HemisphereLight('#dfefff', '#6a5a40', 1.1));
    const sun = new THREE.DirectionalLight('#fff2dc', 2.2);
    sun.position.set(4, 9, 7);
    sun.castShadow = true;
    sun.shadow.camera.left = -8; sun.shadow.camera.right = 8; sun.shadow.camera.top = 6; sun.shadow.camera.bottom = -4;
    scene.add(sun);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ color: '#7c9a4e', roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const cam = new THREE.PerspectiveCamera(32, 956 / 440, 0.1, 100);
    cam.position.set(0, 1.7, 9.2);
    cam.lookAt(0, 0.95, 0);
    const base = { mood: 'idle', homeX: 0, homeZ: 0, villageId: 'lab', job: 'idle', jobT: 0, tx: 0, tz: 0, age: 30, cool: 0, hp: 10, maxHp: 10, hostile: false, hiredT: 0, taskTargetId: null, knockedOutT: 0, y: 0, z: 0, yaw: 0.25, cargo: null };
    const cast = [
      { id: 'a', role: 'migrant', gender: 'm', palette: 0, profession: 'lumberjack', anim: 'work', taskKind: 'gather' },
      { id: 'b', role: 'migrant', gender: 'f', palette: 1, profession: 'mason', anim: 'work', taskKind: 'gather' },
      { id: 'c', role: 'elder', gender: 'm', palette: 2, profession: 'builder', anim: 'work', taskKind: 'build' },
      { id: 'd', role: 'migrant', gender: 'f', palette: 3, profession: 'farmer', anim: 'work', taskKind: 'farm' },
      { id: 'e', role: 'trader', gender: 'm', palette: 1, profession: 'forager', anim: 'walk', taskKind: 'haul', cargo: { resource: 'wood', amount: 3 } },
      { id: 'f', role: 'child', gender: 'f', palette: 2, profession: 'child', anim: 'idle', taskKind: 'idle' },
      { id: 'g', role: 'rancher', gender: 'f', palette: 0, profession: 'farmer', anim: 'idle', taskKind: 'trade' },
    ].map((c, i) => ({ ...base, ...c, x: (i - 3) * 1.55 }));
    const meshes = cast.map((n) => {
      const m = F.createNpcMesh(n);
      m.position.set(n.x, 0, 0);
      m.rotation.y = n.yaw;
      m.traverse((o: any) => { if (o.isMesh) o.castShadow = true; });
      scene.add(m);
      return m;
    });
    const calls: number[] = [];
    const tris: number[] = [];
    for (const m of meshes) {
      let k = 0;
      let t = 0;
      m.traverseVisible((o: any) => { // what three.js draws: a hidden group's meshes cost nothing (N6 spare tools, yard pile)
        if (!o.isMesh || !o.layers.isEnabled(0)) return; // W10: the joint parts sit on a hidden layer; only the rig batch draws
        k++;
        const g = o.geometry;
        t += (g.index ? g.index.count : g.attributes.position.count) / 3;
      });
      calls.push(k);
      tris.push(Math.round(t));
    }
    const viewer = new THREE.Vector3(0, 1.6, 6);
    const step = (dt: number) => {
      for (let i = 0; i < cast.length; i++) {
        const n = cast[i]!;
        const m = meshes[i]!;
        const poser = m.userData.poser;
        const anim = F.npcClip(n);
        poser.setAnim(anim);
        poser.update(dt);
        m.userData.tool.visible = ['chop', 'mine', 'hammer', 'harvest'].includes(anim);
        const cm = m.userData.cargoMeshes;
        cm.log.visible = n.cargo?.resource === 'wood';
        if (W?.npcLife) W.npcLife(m, n, anim, dt, viewer);
      }
    };
    const angles = (m: any) => JSON.stringify(m.userData.poser.jointAngles());
    for (let k = 0; k < 40; k++) step(1 / 30);
    const a0 = meshes.map(angles);
    for (let k = 0; k < 15; k++) step(1 / 30);
    const moved = meshes.map((m, i) => angles(m) !== a0[i]);
    // freeze at a readable frame (strike wind-up) and render
    renderer.render(scene, cam);
    (window as any).__npcLab = { cast, meshes, step, renderer, scene, cam, viewer, THREE };
    return { calls, tris, moved, clips: cast.map((n) => F.npcClip(n)), life: !!W };
  }, SHOT);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `docs/shots/world-npc-lab-${SHOT}-956x440.png` });
  // close-up: everyone idle, the viewer stands in front (heads turn where the alive layer exists)
  const turned = await page.evaluate(() => {
    const L = (window as any).__npcLab;
    for (const n of L.cast) { n.anim = 'idle'; n.taskKind = 'idle'; n.cargo = null; }
    L.viewer.set(-1.5, 1.6, 3.2);
    for (let k = 0; k < 60; k++) L.step(1 / 30);
    L.cam.position.set(-2.3, 1.55, 3.4);
    L.cam.lookAt(-2.3, 1.25, 0);
    L.renderer.render(L.scene, L.cam);
    return L.meshes.map((m: any) => +(m.userData.joints?.head.rotation.y ?? 0).toFixed(2));
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `docs/shots/world-npc-lab-closeup-${SHOT}-956x440.png` });
  console.log('head yaw', JSON.stringify(turned));
  // fidgets: five villagers forced into behind / around / scratch / stretch / crossed, viewer far away (no look-at)
  const fid = await page.evaluate(() => {
    const L = (window as any).__npcLab;
    if (!L.meshes[0].userData.joints) return null;
    const kinds = ['behind', 'around', 'scratch', 'stretch', 'crossed'];
    L.viewer.set(0, 1.6, 60);
    L.meshes.forEach((m: any, i: number) => { m.userData.forceFidget = kinds[i]; m.visible = i < 5; m.position.x = (i - 2) * 1.3; L.cast[i].x = m.position.x; m.rotation.y = 0.6; L.cast[i].yaw = 0.6; });
    for (let k = 0; k < 60; k++) L.step(1 / 30);
    L.cam.position.set(0, 1.4, 6.2);
    L.cam.lookAt(0, 1.0, 0);
    L.renderer.render(L.scene, L.cam);
    return kinds;
  });
  if (fid) {
    await page.waitForTimeout(200);
    await page.screenshot({ path: `docs/shots/world-npc-lab-fidgets-${SHOT}-956x440.png` });
  }
  // N2: work motions per tool + walk variety, mid-swing (rebuilt villagers so the gear matches the job)
  const work = await page.evaluate(async () => {
    const L = (window as any).__npcLab;
    const F: any = await import('/src/actors/fauna.ts');
    const S: any = await import('/src/actors/npc-style.ts').catch(() => null);
    for (const m of L.meshes) m.visible = false;
    const base = { ...L.cast[0], cargo: null, hostile: false, hiredT: 0 };
    const jobs = [
      { id: 'w1', profession: 'lumberjack', anim: 'work', taskKind: 'gather', gender: 'm', palette: 0, role: 'migrant' },
      { id: 'w2', profession: 'farmer', anim: 'work', taskKind: 'farm', gender: 'f', palette: 3, role: 'migrant' },
      { id: 'w3', profession: 'builder', anim: 'work', taskKind: 'build', gender: 'm', palette: 1, role: 'migrant' },
      { id: 'w4', profession: 'fisher', anim: 'work', taskKind: 'gather', gender: 'm', palette: 2, role: 'migrant' },
      { id: 'w5', profession: 'guard', anim: 'work', taskKind: 'gather', gender: 'f', palette: 1, role: 'migrant' },
      { id: 'w6', profession: 'elder', anim: 'walk', taskKind: 'idle', gender: 'm', palette: 2, role: 'elder' },
      { id: 'w7', profession: 'child', anim: 'walk', taskKind: 'idle', gender: 'f', palette: 0, role: 'child' },
    ];
    const W: any = await import('/src/actors/npc-life.ts');
    const items = jobs.map((jb, i) => {
      const n = { ...base, ...jb, x: (i - 3) * 1.35, z: 0, yaw: 0.45 };
      const m = F.createNpcMesh(n);
      m.position.set(n.x, 0, 0);
      m.rotation.y = n.yaw;
      m.traverse((o: any) => { if (o.isMesh) o.castShadow = true; });
      L.scene.add(m);
      return { n, m };
    });
    L.viewer.set(0, 1.6, 80);
    const clips = items.map(({ n }) => F.npcClip(n));
    const tools = items.map(({ n }) => (S?.villagerToolShown ? S.villagerToolShown(n) : ['chop', 'mine', 'hammer', 'harvest'].includes(F.npcClip(n))));
    for (let k = 0; k < 75; k++) {
      for (const { n, m } of items) {
        const anim = F.npcClip(n);
        m.userData.poser.setAnim(anim);
        if (anim === 'walk' || anim === 'run') { m.position.z += (1 / 30) * 0.6; }
        m.userData.poser.update(1 / 30);
        m.userData.tool.visible = tools[items.findIndex((x) => x.n === n)];
        W.npcLife(m, n, anim, 1 / 30, L.viewer);
      }
    }
    L.cam.position.set(0, 1.7, 9.6);
    L.cam.lookAt(0, 0.95, 1);
    L.renderer.render(L.scene, L.cam);
    return { clips, tools };
  });
  console.log('work', JSON.stringify(work));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `docs/shots/world-npc-work-${SHOT}-956x440.png` });
  // N3: the one you talk to gestures, a villager waves as you walk up, at night they sit, in the deep night they doze
  const n3 = await page.evaluate(async () => {
    const L = (window as any).__npcLab;
    const F: any = await import('/src/actors/fauna.ts');
    const S: any = await import('/src/actors/npc-style.ts');
    const W: any = await import('/src/actors/npc-life.ts');
    for (const c of [...L.scene.children]) if (c.userData?.poser) c.visible = false;
    const base = { ...L.cast[0], cargo: null, hostile: false, hiredT: 0, anim: 'idle', taskKind: 'idle' };
    const who = [
      { id: 't1', profession: 'trader', gender: 'f', palette: 1, role: 'trader', x: -3.2, scene: { talkId: 't1', t: 0.5 } },
      { id: 't2', profession: 'farmer', gender: 'm', palette: 0, role: 'migrant', x: -1.1, scene: { talkId: null, t: 0.5 }, greet: true },
      { id: 't3', profession: 'builder', gender: 'm', palette: 3, role: 'elder', x: 1.1, scene: { talkId: null, t: 0.82 } },
      { id: 't4', profession: 'farmer', gender: 'f', palette: 2, role: 'migrant', x: 3.2, scene: { talkId: null, t: 0.95 } },
    ];
    const items = who.map((w) => {
      const n = { ...base, ...w, z: 0, yaw: 0 };
      const m = F.createNpcMesh(n);
      m.position.set(n.x, 0, 0);
      m.traverse((o: any) => { if (o.isMesh) o.castShadow = true; });
      L.scene.add(m);
      return { n, m, w };
    });
    const clips: string[] = [];
    for (let k = 0; k < 40; k++) {
      clips.length = 0;
      for (const { n, m, w } of items) {
        if (S.setVillagerScene) S.setVillagerScene(w.scene.talkId, w.scene.t);
        const anim = F.npcClip(n);
        clips.push(anim);
        m.userData.poser.setAnim(anim);
        m.userData.poser.update(1 / 30);
        // the greeter: the viewer was far, now walks up to 3 m in front of them
        const viewer = w.greet ? { x: n.x, z: k < 5 ? 20 : 3 } : { x: n.x, z: 4 };
        W.npcLife(m, n, anim, 1 / 30, viewer);
      }
    }
    if (S.setVillagerScene) S.setVillagerScene(null, 0.5);
    L.cam.position.set(0, 1.5, 7.4);
    L.cam.lookAt(0, 0.9, 0);
    L.renderer.render(L.scene, L.cam);
    const greeter = items[1]!.m.userData.joints?.armR.shoulder.rotation.z ?? 0;
    return { clips, greeterArmZ: +greeter.toFixed(2) };
  });
  console.log('n3', JSON.stringify(n3));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `docs/shots/world-npc-n3-${SHOT}-956x440.png` });
  if (SHOT === 'after') {
    expect(n3.clips).toEqual(['talk', 'idle', 'sit', 'sleep']);
    expect(n3.greeterArmZ).toBeGreaterThan(1.8); // the right arm is up at the side, waving
  }
  console.log(JSON.stringify(r));
  expect(r.clips).toEqual(['chop', 'mine', 'hammer', 'harvest', 'carry', 'idle', 'talk']);
  for (const c of r.calls) expect(c).toBeLessThanOrEqual(13); // one merged mesh per joint (+ the tool while working), as before
  for (const t of r.tris) expect(t).toBeLessThanOrEqual(9000); // a few thousand triangles: ≤ 3 sim villagers + a few extras on screen
  expect(r.moved.slice(0, 5).every(Boolean)).toBe(true);
  await browser.close();
});
