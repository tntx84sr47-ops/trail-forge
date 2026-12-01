/**
 * Moontrail Preserve — living landmarks + ambient motion (MMO-grade density).
 * Call MoontrailLife.buildMoontrailLife(world, rng, SH) when M.id==='moontrail'.
 */
(function (root) {
  let mtLandmarks = [];
  let mtExtras = [];

  function clearMoontrailLife() {
    mtLandmarks.forEach(function (g) {
      if (g && g.parent) g.parent.remove(g);
    });
    mtExtras.forEach(function (g) {
      if (g && g.parent) g.parent.remove(g);
    });
    mtLandmarks = [];
    mtExtras = [];
  }

  function woodMat(hex) {
    return new THREE.MeshLambertMaterial({ color: hex || 0x8a6a48 });
  }
  function stoneMat(hex) {
    return new THREE.MeshLambertMaterial({ color: hex || 0x7a7870 });
  }
  function placeY(g, x, z, yOff) {
    g.position.set(x, H(x, z) + (yOff || 0), z);
  }
  function nr(g) {
    if (typeof noRayMesh === "function") noRayMesh(g);
    return g;
  }

  function buildCabin(x, z, yaw, SH) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 3.2), woodMat(0x7a5a3a));
    body.position.y = 1.2;
    body.castShadow = !!SH;
    g.add(body);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(3.4, 1.4, 4),
      new THREE.MeshLambertMaterial({ color: 0x4a3a2a })
    );
    roof.position.y = 3.0;
    roof.rotation.y = Math.PI / 4;
    g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.4, 0.12), woodMat(0x3a2a1a));
    door.position.set(0, 0.7, 1.65);
    g.add(door);
    const win = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.45, 0.08),
      new THREE.MeshLambertMaterial({ color: 0xc8e4ff, emissive: 0x223344 })
    );
    win.position.set(1.4, 1.35, 1.62);
    g.add(win);
    g.rotation.y = yaw || 0;
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildRuinArch(x, z, SH) {
    const g = new THREE.Group();
    const mat = stoneMat(0x8a8578);
    const L = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4.2, 0.7), mat);
    L.position.set(-1.6, 2.1, 0);
    const R = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4.2, 0.7), mat);
    R.position.set(1.6, 2.1, 0);
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 0.8), mat);
    top.position.set(0, 4.3, 0);
    const rubble = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.9), mat);
    rubble.position.set(2.4, 0.25, 0.4);
    rubble.rotation.y = 0.4;
    g.add(L, R, top, rubble);
    L.castShadow = R.castShadow = top.castShadow = !!SH;
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildBlind(x, z, SH) {
    const g = new THREE.Group();
    const posts = woodMat(0x5a4a32);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.2, 0.15), posts);
        p.position.set(sx * 1.1, 1.1, sz * 0.9);
        g.add(p);
      }
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 2.2), woodMat(0x3a4a2a));
    roof.position.y = 2.25;
    g.add(roof);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.08), woodMat(0x6a5a40));
    wall.position.set(0, 1.2, -0.95);
    g.add(wall);
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildBridge(x, z, yaw, SH) {
    const g = new THREE.Group();
    const plank = new THREE.Mesh(new THREE.BoxGeometry(8, 0.18, 1.4), woodMat(0x6a5438));
    plank.position.y = 1.6;
    plank.castShadow = !!SH;
    g.add(plank);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(8, 0.12, 0.08), woodMat(0x4a3a28));
      rail.position.set(0, 2.2, s * 0.65);
      g.add(rail);
      for (let i = -3; i <= 3; i++) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), woodMat(0x4a3a28));
        post.position.set(i * 1.1, 1.85, s * 0.65);
        g.add(post);
      }
    }
    g.rotation.y = yaw || 0;
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildShrine(x, z, SH) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.4, 10), stoneMat(0x6a6860));
    base.position.y = 0.2;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.4, 8), stoneMat(0x8a8880));
    pillar.position.y = 1.5;
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 12, 10),
      new THREE.MeshLambertMaterial({ color: 0xc8e0ff, emissive: 0x334466 })
    );
    orb.position.y = 2.9;
    orb.userData.moontrailOrb = true;
    mtExtras.push(orb);
    g.add(base, pillar, orb);
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildCrates(x, z, SH) {
    const g = new THREE.Group();
    const mat = woodMat(0x6a5238);
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.7), mat);
      c.position.set((i - 1) * 0.75, 0.28, i % 2 ? 0.2 : -0.15);
      c.rotation.y = i * 0.4;
      c.castShadow = !!SH;
      g.add(c);
    }
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildTotem(x, z, SH) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 3.2, 8), woodMat(0x5a4030));
    pole.position.y = 1.6;
    pole.castShadow = !!SH;
    g.add(pole);
    const ant = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.06, 6, 16, Math.PI),
      stoneMat(0xc8b090)
    );
    ant.position.y = 3.1;
    ant.rotation.x = Math.PI / 2;
    g.add(ant);
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildFlag(x, z, SH) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 5, 6), woodMat(0x5a4a32));
    pole.position.y = 2.5;
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.9),
      new THREE.MeshLambertMaterial({ color: 0x3a6ea5, side: THREE.DoubleSide })
    );
    flag.position.set(0.85, 4.4, 0);
    flag.userData.moontrailFlag = true;
    mtExtras.push(flag);
    g.add(pole, flag);
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildSign(x, z, yaw, SH) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.8, 0.1), woodMat(0x5a4a32));
    post.position.y = 0.9;
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.08), woodMat(0x8a6a40));
    board.position.y = 1.55;
    g.add(post, board);
    g.rotation.y = yaw || 0;
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildLantern(x, z, SH) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 6), woodMat(0x3a3228));
    pole.position.y = 1.2;
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshLambertMaterial({ color: 0xffd090, emissive: 0xaa6622 })
    );
    lamp.position.y = 2.45;
    lamp.userData.moontrailLamp = true;
    mtExtras.push(lamp);
    g.add(pole, lamp);
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildBoardwalk(x, z, yaw, SH) {
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.85), woodMat(0x6a5a40));
      plank.position.set(0, 0.35 + i * 0.01, i * 0.95);
      plank.castShadow = !!SH;
      g.add(plank);
    }
    g.rotation.y = yaw || 0;
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildReedClump(x, z, rng) {
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0x6a8a48, side: THREE.DoubleSide });
    const n = 5 + ((rng * 7) | 0);
    for (let i = 0; i < n; i++) {
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 1.2 + rng * 0.8), mat);
      blade.position.set((rng - 0.5) * 1.2, 0.7, (Math.random() - 0.5) * 1.2);
      blade.rotation.y = Math.random() * 6;
      g.add(blade);
    }
    placeY(g, x, z, 0);
    return nr(g);
  }

  function buildMoontrailLife(world, rng, SH) {
    clearMoontrailLife();
    const R = function () {
      return rng();
    };
    const pieces = [
      buildCabin(18, -12, 0.4, SH),
      buildCabin(340, 50, -0.6, SH),
      buildRuinArch(280, -210, SH),
      buildBlind(300, 300, SH),
      buildBridge(-300, 15, 0.2, SH),
      buildShrine(-20, -340, SH),
      buildFlag(8, 6, SH),
      buildCrates(-10, 8, SH),
      buildTotem(280, -200, SH),
      buildSign(25, 8, -0.5, SH),
      buildSign(-40, -180, 0.3, SH),
      buildSign(200, 40, 1.1, SH),
      buildLantern(12, -8, SH),
      buildLantern(-8, 10, SH),
      buildLantern(330, 45, SH),
      buildBoardwalk(290, 285, 0.6, SH),
    ];

    // Dock at lake
    (function () {
      const g = new THREE.Group();
      const dock = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 8), woodMat(0x6a5a40));
      dock.position.set(0, 0.45, 0);
      g.add(dock);
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 6), woodMat(0x5a4a32));
        p.position.set(s * 0.9, 0.2, 3.5);
        g.add(p);
      }
      placeY(g, 12, 58, 0);
      g.position.y -= 0.9;
      g.rotation.x = 0.06;
      pieces.push(nr(g));
    })();

    // Windmill ruin
    (function () {
      const g = new THREE.Group();
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 5.5, 8), stoneMat(0x9a8a70));
      tower.position.y = 2.75;
      tower.castShadow = !!SH;
      g.add(tower);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.2, 0.35), woodMat(0x5a4030));
      blade.position.y = 5.2;
      blade.userData.moontrailMill = true;
      mtExtras.push(blade);
      g.add(blade);
      placeY(g, 380, 20, 0);
      pieces.push(nr(g));
    })();

    // Reed clumps around lake + marsh
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rad = 78 + R() * 18;
      pieces.push(buildReedClump(Math.cos(a) * rad, 90 + Math.sin(a) * rad * 0.7, R()));
    }
    for (let i = 0; i < 10; i++) {
      pieces.push(buildReedClump(280 + R() * 50, 280 + R() * 50, R()));
    }

    // Path lanterns along watchroad samples
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rad = 210;
      pieces.push(
        buildLantern(Math.cos(a) * rad, Math.sin(a) * rad * 0.9 + 25, SH)
      );
    }

    pieces.forEach(function (g) {
      world.add(g);
      mtLandmarks.push(g);
    });

    try {
      window.__moontrailLife = { landmarks: mtLandmarks.length, built: true };
    } catch (e) {}
    return mtLandmarks.length;
  }

  function updMoontrailLife(dt) {
    const t = performance.now() * 0.001;
    mtExtras.forEach(function (o) {
      if (o.userData.moontrailFlag) {
        o.rotation.y = Math.sin(t * 1.6) * 0.25;
        o.rotation.z = Math.sin(t * 2.1) * 0.08;
      }
      if (o.userData.moontrailMill) o.rotation.z += dt * 0.35;
      if (o.userData.moontrailOrb) {
        o.position.y = 2.9 + Math.sin(t * 2) * 0.08;
        o.material.emissiveIntensity = 0.6 + Math.sin(t * 3) * 0.3;
      }
      if (o.userData.moontrailLamp) {
        o.material.emissiveIntensity = 0.5 + Math.sin(t * 4 + o.id) * 0.2;
      }
    });
  }

  root.MoontrailLife = {
    buildMoontrailLife: buildMoontrailLife,
    updMoontrailLife: updMoontrailLife,
    clearMoontrailLife: clearMoontrailLife,
  };
})(typeof window !== "undefined" ? window : globalThis);
