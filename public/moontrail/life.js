/**
 * Moontrail Preserve — living layer (landmarks, authored NPC routes, ambient flocks).
 * Call buildMoontrailLife(world, rng, SH) after the shared yard/NPC pass when M.id==='moontrail'.
 * Depends on: THREE, H(x,z), noRayMesh (or local), save.gfx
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
    g.rotation.y = yaw || 0;
    placeY(g, x, z, 0);
    if (typeof noRayMesh === "function") noRayMesh(g);
    return g;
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
    g.add(L, R, top);
    L.castShadow = R.castShadow = top.castShadow = !!SH;
    placeY(g, x, z, 0);
    if (typeof noRayMesh === "function") noRayMesh(g);
    return g;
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
    if (typeof noRayMesh === "function") noRayMesh(g);
    return g;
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
    }
    g.rotation.y = yaw || 0;
    placeY(g, x, z, 0);
    if (typeof noRayMesh === "function") noRayMesh(g);
    return g;
  }

  function buildShrine(x, z, SH) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.4, 10), stoneMat(0x6a6860));
    base.position.y = 0.2;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.4, 8), stoneMat(0x8a8880));
    pillar.position.y = 1.5;
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 12, 10),
      new THREE.MeshLambertMaterial({ color: 0xc8e0ff, emissive: 0x223344 })
    );
    orb.position.y = 2.9;
    g.add(base, pillar, orb);
    placeY(g, x, z, 0);
    if (typeof noRayMesh === "function") noRayMesh(g);
    return g;
  }

  
  function buildCrates(x,z,SH){
    const g=new THREE.Group();
    const mat=woodMat(0x6a5238);
    for(let i=0;i<3;i++){
      const c=new THREE.Mesh(new THREE.BoxGeometry(.7,.55,.7),mat);
      c.position.set((i-1)*.75,.28,i%2?0.2:-0.15);c.rotation.y=i*.4;c.castShadow=!!SH;g.add(c);
    }
    placeY(g,x,z,0);if(typeof noRayMesh==='function')noRayMesh(g);return g;
  }
  function buildTotem(x,z,SH){
    const g=new THREE.Group();
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,3.2,8),woodMat(0x5a4030));
    pole.position.y=1.6;pole.castShadow=!!SH;g.add(pole);
    const ant=new THREE.Mesh(new THREE.TorusGeometry(.55,.06,6,16,Math.PI),stoneMat(0xc8b090));
    ant.position.y=3.1;ant.rotation.x=Math.PI/2;g.add(ant);
    placeY(g,x,z,0);if(typeof noRayMesh==='function')noRayMesh(g);return g;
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
    g.add(pole, flag);
    placeY(g, x, z, 0);
    mtExtras.push(flag);
    flag.userData.moontrailFlag = true;
    if (typeof noRayMesh === "function") noRayMesh(g);
    return g;
  }

  function buildMoontrailLife(world, rng, SH) {
    clearMoontrailLife();
    if (!world || !(typeof M !== "undefined" && M && M.id === "moontrail")) {
      // still allow explicit call when map already set
    }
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
    ];
    // Dock ruin at lake
    (function () {
      const g = new THREE.Group();
      const dock = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 7), woodMat(0x6a5a40));
      dock.position.set(0, 0.4, 0);
      g.add(dock);
      placeY(g, 12, 55, 0);
      // sink toward lake
      g.position.y -= 0.8;
      g.rotation.x = 0.08;
      if (typeof noRayMesh === "function") noRayMesh(g);
      pieces.push(g);
    })();
    // Windmill ruin in meadow
    (function () {
      const g = new THREE.Group();
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 5.5, 8), stoneMat(0x9a8a70));
      tower.position.y = 2.75;
      tower.castShadow = !!SH;
      g.add(tower);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.2, 0.35), woodMat(0x5a4030));
      blade.position.y = 5.2;
      g.add(blade);
      blade.userData.moontrailMill = true;
      mtExtras.push(blade);
      placeY(g, 380, 20, 0);
      if (typeof noRayMesh === "function") noRayMesh(g);
      pieces.push(g);
    })();

    pieces.forEach(function (g) {
      world.add(g);
      mtLandmarks.push(g);
    });

    try {
      window.__moontrailLife = {
        landmarks: mtLandmarks.length,
        built: true,
      };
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
      if (o.userData.moontrailMill) {
        o.rotation.z += dt * 0.35;
      }
    });
  }

  root.MoontrailLife = {
    buildMoontrailLife: buildMoontrailLife,
    updMoontrailLife: updMoontrailLife,
    clearMoontrailLife: clearMoontrailLife,
  };
})(typeof window !== "undefined" ? window : globalThis);
