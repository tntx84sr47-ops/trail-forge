/**
 * NOTE: Runtime canonical copy is inlined in index.html.
 * Pair with maps/moontrail/science.js (Trail Science).
 * See HANDOFF.md for merge instructions.
 */
/**
 * Trailstead — Rust-like family homestead on Moontrail Preserve.
 * Start from zero → claim a plot → gather → craft → level self & pets.
 */
(function (root) {
  const PLOTS = [
    { id: 'ridge', x: -30, z: -280, zone: 'mistpine', ru: 'Хребет · сосны', en: 'Ridge · pines', risk: 2 },
    { id: 'meadow', x: 300, z: 40, zone: 'meadow', ru: 'Луга · открыто', en: 'Meadows · open', risk: 1 },
    { id: 'gorge', x: -280, z: 30, zone: 'gorge', ru: 'Ущелье · риск', en: 'Gorge · risky', risk: 3 },
    { id: 'marsh', x: 280, z: 280, zone: 'marsh', ru: 'Марш · редко', en: 'Marsh · rare', risk: 2 },
    { id: 'ruins', x: 260, z: -190, zone: 'stagcrown', ru: 'Руины · тихо', en: 'Ruins · quiet', risk: 1 },
    { id: 'lakeside', x: 55, z: 40, zone: 'shore', ru: 'Озеро · вода', en: 'Lakeside · water', risk: 1 },
  ];

  const RES = ['wood', 'stone', 'fiber', 'resin', 'scrap', 'bait', 'water', 'hide', 'fish', 'clay', 'shell', 'bone', 'cloth', 'meat'];

  const RECIPES = [
    { id: 'campfire', ru: 'Костёр', en: 'Campfire', need: { wood: 8, stone: 4 }, unlockTier: 0, build: 'campfire', tip: { ru: 'Тепло и крафт у огня', en: 'Warmth & crafting at the fire' } },
    { id: 'tent', ru: 'Палатка', en: 'Tent', need: { wood: 12, fiber: 16 }, unlockTier: 0, build: 'tent', tier: 1, tip: { ru: 'Первый кров семьи', en: 'First family roof' } },
    { id: 'crate', ru: 'Ящик запаса', en: 'Stash crate', need: { wood: 10, scrap: 4 }, unlockTier: 0, build: 'crate', tip: { ru: 'Общий семейный склад', en: 'Shared family stash' } },
    { id: 'treat', ru: 'Лакомство псу', en: 'Pet treat', need: { bait: 3, fiber: 2 }, unlockTier: 0, item: 'treat', tip: { ru: '+XP питомцу', en: '+pet XP' } },
    { id: 'dart_tip', ru: 'Наконечник дротика', en: 'Dart tip', need: { scrap: 6, resin: 3 }, unlockTier: 1, item: 'dart_tip', tip: { ru: 'Бонус к отлову', en: 'Capture bonus' } },
    { id: 'fence', ru: 'Ограда участка', en: 'Plot fence', need: { wood: 20, stone: 8 }, unlockTier: 1, build: 'fence', tip: { ru: 'Граница усадьбы', en: 'Homestead border' } },
    { id: 'cabin', ru: 'Изба егерей', en: 'Ranger cabin', need: { wood: 40, stone: 20, hide: 8, resin: 10 }, unlockTier: 1, build: 'cabin', tier: 2, tip: { ru: 'Настоящий дом семьи', en: 'Real family home' } },
    { id: 'kennel', ru: 'Вольер', en: 'Pet kennel', need: { wood: 24, fiber: 12, hide: 4 }, unlockTier: 2, build: 'kennel', tip: { ru: 'Питомцы растут быстрее', en: 'Pets level faster' } },
  ];

  const ZONE_GATHER = {
    mistpine: { wood: 3, resin: 2, fiber: 1 },
    meadow: { fiber: 3, bait: 2, wood: 1 },
    gorge: { stone: 3, scrap: 2, hide: 1 },
    marsh: { fiber: 2, water: 3, bait: 2 },
    stagcrown: { stone: 2, scrap: 2, resin: 1 },
    shore: { water: 4, fiber: 1, bait: 1 },
    lodge: { scrap: 1, wood: 1 },
    lake: { water: 5 },
    woodland: { wood: 2, fiber: 1, stone: 1 },
  };

  let campGroup = null;
  let nodes = [];

  function lang() {
    return typeof LANG !== 'undefined' ? LANG : 'en';
  }
  function L(ru, en) {
    return lang() === 'ru' ? ru : en;
  }

  function ensure() {
    if (!save.homestead || typeof save.homestead !== 'object') {
      save.homestead = blank();
    }
    const h = save.homestead;
    if (!h.inv) h.inv = blank().inv;
    RES.forEach(function (k) {
      if (typeof h.inv[k] !== 'number') h.inv[k] = 0;
    });
    if (!h.stash) h.stash = {};
    if (!h.skills) h.skills = { capture: 0, gather: 0, craft: 0, petcare: 0 };
    if (!Array.isArray(h.built)) h.built = [];
    if (!Array.isArray(h.items)) h.items = [];
    if (typeof h.tier !== 'number') h.tier = 0;
    if (typeof h.day !== 'number') h.day = 1;
    return h;
  }

  function blank() {
    return {
      claimed: false,
      plotId: null,
      tier: 0,
      inv: { wood: 0, stone: 0, fiber: 0, resin: 0, scrap: 0, bait: 0, water: 0, hide: 0, fish: 0, clay: 0, shell: 0, bone: 0, cloth: 0, meat: 0 },
      stash: {},
      skills: { capture: 0, gather: 0, craft: 0, petcare: 0 },
      built: [],
      items: [],
      day: 1,
      firstRun: true,
      captureBonus: 0,
      petBoost: 1,
    };
  }

  function skillLevel(xp) {
    return Math.max(1, Math.floor(Math.sqrt((xp || 0) / 12)) + 1);
  }

  function addInv(k, n) {
    const h = ensure();
    h.inv[k] = Math.max(0, (h.inv[k] || 0) + n);
  }

  function hasNeed(need) {
    const h = ensure();
    return Object.keys(need).every(function (k) {
      return (h.inv[k] || 0) >= need[k];
    });
  }

  function payNeed(need) {
    Object.keys(need).forEach(function (k) {
      addInv(k, -need[k]);
    });
  }

  function addSkill(key, amt) {
    const h = ensure();
    h.skills[key] = (h.skills[key] || 0) + amt;
  }

  function plotById(id) {
    return PLOTS.find(function (p) {
      return p.id === id;
    });
  }

  function claim(plotId) {
    const h = ensure();
    const p = plotById(plotId);
    if (!p) return false;
    h.claimed = true;
    h.plotId = plotId;
    h.firstRun = false;
    // starter scraps — almost nothing, Rust-like
    h.inv.wood = Math.max(h.inv.wood, 3);
    h.inv.fiber = Math.max(h.inv.fiber, 2);
    h.inv.stone = Math.max(h.inv.stone, 1);
    if (typeof persist === 'function') persist();
    rebuildCamp();
    return true;
  }

  function wipe() {
    save.homestead = blank();
    if (typeof persist === 'function') persist();
    clearCamp();
  }

  function gatherAt(zone, mul) {
    const h = ensure();
    if (!h.claimed) return null;
    const table = ZONE_GATHER[zone] || ZONE_GATHER.woodland;
    const lv = skillLevel(h.skills.gather);
    const out = {};
    Object.keys(table).forEach(function (k) {
      const n = Math.max(1, Math.round(table[k] * (mul || 1) * (0.7 + lv * 0.08)));
      addInv(k, n);
      out[k] = n;
    });
    addSkill('gather', 4 + lv);
    h.day += 0; // gather doesn't advance day alone
    if (typeof persist === 'function') persist();
    return out;
  }

  function gatherNearLook() {
    if (!window.MoontrailHeight || typeof yaw === 'undefined') {
      return gatherAt('woodland', 1);
    }
    const dist = 35;
    const x = Math.sin(yaw) * dist;
    const z = Math.cos(yaw) * dist;
    const zone = MoontrailHeight.moontrailZone(x, z);
    return gatherAt(zone, 1);
  }

  function onCaptureSuccess(animalType) {
    const h = ensure();
    if (!h.claimed) return;
    addInv('hide', 1 + (animalType === 'moose' || animalType === 'bear' || animalType === 'horse' ? 1 : 0));
    addInv('bait', 1);
    if (animalType === 'wolf') addInv('scrap', 1);
    // bones / meat for armor & cooking progression
    if (animalType === 'moose' || animalType === 'bear' || animalType === 'boar' || animalType === 'horse') {
      addInv('bone', 1 + (animalType === 'moose' || animalType === 'bear' ? 1 : 0));
      addInv('meat', 1 + (animalType === 'bear' ? 1 : 0));
    } else if (Math.random() < 0.35) {
      addInv('bone', 1);
    }
    addSkill('capture', 6 + (h.captureBonus || 0));
    if (typeof persist === 'function') persist();
    try { if (window.TrailGear) TrailGear.ensure(); } catch (e) {}
  }

  function craft(recipeId) {
    const h = ensure();
    const r = RECIPES.find(function (x) {
      return x.id === recipeId;
    });
    if (!r) return { ok: false, err: 'missing' };
    if (h.tier < (r.unlockTier || 0)) return { ok: false, err: 'tier' };
    if (!hasNeed(r.need)) return { ok: false, err: 'need' };
    payNeed(r.need);
    addSkill('craft', 8);
    if (r.build) {
      if (h.built.indexOf(r.build) < 0) h.built.push(r.build);
      if (typeof r.tier === 'number') h.tier = Math.max(h.tier, r.tier);
      if (r.build === 'kennel') h.petBoost = 1.35;
      rebuildCamp();
    }
    if (r.item) {
      h.items.push(r.item);
      if (r.item === 'dart_tip') h.captureBonus = Math.min(5, (h.captureBonus || 0) + 1);
      if (r.item === 'treat') feedPetTreat();
    }
    if (typeof persist === 'function') persist();
    return { ok: true, recipe: r };
  }

  function feedPetTreat() {
    const h = ensure();
    addSkill('petcare', 10);
    if (!save.pets) return;
    const boost = Math.round(12 * (h.petBoost || 1));
    ['couple', 'jackie', 'teens', 'tots'].forEach(function (k) {
      if (save.pets[k]) save.pets[k].xp = (save.pets[k].xp || 0) + boost;
    });
  }

  function depositStash() {
    const h = ensure();
    if (h.built.indexOf('crate') < 0) return false;
    RES.forEach(function (k) {
      const n = h.inv[k] || 0;
      if (n > 0) {
        h.stash[k] = (h.stash[k] || 0) + n;
        h.inv[k] = 0;
      }
    });
    if (typeof persist === 'function') persist();
    return true;
  }

  function withdrawStash() {
    const h = ensure();
    Object.keys(h.stash || {}).forEach(function (k) {
      const n = h.stash[k] || 0;
      if (n > 0) {
        addInv(k, n);
        h.stash[k] = 0;
      }
    });
    if (typeof persist === 'function') persist();
    return true;
  }

  function clearCamp() {
    if (campGroup && campGroup.parent) campGroup.parent.remove(campGroup);
    campGroup = null;
    nodes.forEach(function (n) {
      if (n.g && n.g.parent) n.g.parent.remove(n.g);
    });
    nodes = [];
  }

  function rebuildCamp() {
    clearCamp();
    if (typeof world === 'undefined' || !world) return;
    if (typeof M === 'undefined' || !M || M.id !== 'moontrail') return;
    const h = ensure();
    if (!h.claimed) return;
    const p = plotById(h.plotId);
    if (!p) return;
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x6a5238 });
    const stone = new THREE.MeshLambertMaterial({ color: 0x7a7870 });

    // ground ring
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.8, 0.15, 16), new THREE.MeshLambertMaterial({ color: 0x5a6a40 }));
    pad.position.y = 0.05;
    g.add(pad);

    if (h.built.indexOf('campfire') >= 0 || h.tier === 0) {
      const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.25, 8), stone);
      pit.position.set(1.2, 0.15, 0.8);
      g.add(pit);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.35, 0.8, 6),
        new THREE.MeshLambertMaterial({ color: 0xff8a2a, emissive: 0xaa3300 })
      );
      flame.position.set(1.2, 0.7, 0.8);
      flame.userData.hsFlame = true;
      g.add(flame);
    }
    if (h.built.indexOf('tent') >= 0 || h.tier >= 1) {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.2, 4), new THREE.MeshLambertMaterial({ color: 0x8a6a40 }));
      tent.position.set(-1.5, 1.1, -0.5);
      tent.rotation.y = 0.4;
      g.add(tent);
    }
    if (h.built.indexOf('cabin') >= 0 || h.tier >= 2) {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 2.8), wood);
      cabin.position.set(-0.2, 1.2, -1.8);
      g.add(cabin);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.1, 4), new THREE.MeshLambertMaterial({ color: 0x3a2a1a }));
      roof.position.set(-0.2, 2.7, -1.8);
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
    }
    if (h.built.indexOf('crate') >= 0) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), wood);
      crate.position.set(2.2, 0.4, -1.2);
      g.add(crate);
    }
    if (h.built.indexOf('kennel') >= 0) {
      const ken = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.4), wood);
      ken.position.set(2.0, 0.55, 1.6);
      g.add(ken);
    }
    if (h.built.indexOf('fence') >= 0) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), wood);
        post.position.set(Math.cos(a) * 5.2, 0.55, Math.sin(a) * 5.2);
        g.add(post);
      }
    }

    // flag
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.2, 6), wood);
    pole.position.set(3.2, 1.6, 0.2);
    g.add(pole);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.65),
      new THREE.MeshLambertMaterial({ color: 0xc45d20, side: THREE.DoubleSide })
    );
    flag.position.set(3.75, 2.8, 0.2);
    flag.userData.hsFlag = true;
    g.add(flag);

    const y = typeof H === 'function' ? H(p.x, p.z) : 0;
    g.position.set(p.x, y, p.z);
    if (typeof noRayMesh === 'function') noRayMesh(g);
    world.add(g);
    campGroup = g;

    // resource nodes near plot
    spawnNodes(p);
  }

  function spawnNodes(plot) {
    nodes.forEach(function (n) {
      if (n.g && n.g.parent) n.g.parent.remove(n.g);
    });
    nodes = [];
    if (typeof world === 'undefined') return;
    const matW = new THREE.MeshLambertMaterial({ color: 0x4a7a3a });
    const matS = new THREE.MeshLambertMaterial({ color: 0x8a8880 });
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 8 + Math.random() * 18;
      const x = plot.x + Math.cos(a) * r;
      const z = plot.z + Math.sin(a) * r;
      const kind = i % 2 === 0 ? 'wood' : 'stone';
      const mesh = new THREE.Mesh(
        kind === 'wood' ? new THREE.ConeGeometry(0.5, 1.4, 5) : new THREE.DodecahedronGeometry(0.45),
        kind === 'wood' ? matW : matS
      );
      const y = typeof H === 'function' ? H(x, z) : 0;
      mesh.position.set(x, y + 0.5, z);
      if (typeof noRayMesh === 'function') noRayMesh(mesh);
      world.add(mesh);
      nodes.push({ g: mesh, kind: kind, x: x, z: z, left: 3 });
    }
  }

  function tryHarvestNode() {
    if (typeof yaw === 'undefined') return null;
    const lx = Math.sin(yaw) * 18;
    const lz = Math.cos(yaw) * 18;
    let best = null;
    let bd = 12;
    nodes.forEach(function (n) {
      const d = Math.hypot(n.x - lx, n.z - lz);
      // also relative to player at 0,0 — nodes are world coords; player looks from origin
      const d2 = Math.hypot(n.x, n.z);
      const ang = Math.atan2(n.x, n.z);
      let diff = ang - yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 0.45 && d2 < 55 && d2 < bd && n.left > 0) {
        bd = d2;
        best = n;
      }
    });
    if (!best) return gatherNearLook();
    best.left--;
    addInv(best.kind, 2);
    if (best.kind === 'wood') addInv('fiber', 1);
    if (best.kind === 'stone') addInv('scrap', 1);
    addSkill('gather', 3);
    if (best.left <= 0 && best.g && best.g.parent) best.g.parent.remove(best.g);
    if (typeof persist === 'function') persist();
    return { node: best.kind, left: best.left };
  }

  function upd(dt) {
    if (!campGroup) return;
    const t = performance.now() * 0.001;
    campGroup.children.forEach(function (c) {
      if (c.userData.hsFlame) {
        c.scale.y = 0.85 + Math.sin(t * 8) * 0.2;
        c.rotation.y += dt * 2;
      }
      if (c.userData.hsFlag) {
        c.rotation.y = Math.sin(t * 2) * 0.3;
      }
    });
  }

  function summary() {
    const h = ensure();
    const p = plotById(h.plotId);
    return {
      claimed: h.claimed,
      plot: p,
      tier: h.tier,
      inv: h.inv,
      stash: h.stash,
      skills: {
        capture: skillLevel(h.skills.capture),
        gather: skillLevel(h.skills.gather),
        craft: skillLevel(h.skills.craft),
        petcare: skillLevel(h.skills.petcare),
      },
      xp: h.skills,
      built: h.built,
      items: h.items,
      day: h.day,
      firstRun: h.firstRun,
    };
  }

  root.Trailstead = {
    PLOTS: PLOTS,
    RES: RES,
    RECIPES: RECIPES,
    ensure: ensure,
    blank: blank,
    claim: claim,
    wipe: wipe,
    gatherAt: gatherAt,
    gatherNearLook: gatherNearLook,
    tryHarvestNode: tryHarvestNode,
    onCaptureSuccess: onCaptureSuccess,
    craft: craft,
    depositStash: depositStash,
    withdrawStash: withdrawStash,
    rebuildCamp: rebuildCamp,
    clearCamp: clearCamp,
    upd: upd,
    summary: summary,
    skillLevel: skillLevel,
    L: L,
  };
})(typeof window !== 'undefined' ? window : globalThis);
