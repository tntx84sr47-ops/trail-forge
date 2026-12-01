/**
 * Moontrail Living World — water, events, and a native society:
 * migrants, personalities, strengths/weaknesses, gender, children → adults.
 */
(function (root) {
  let waterMeshes = [];
  let foamRings = [];
  let aquaNodes = [];
  let eventMarker = null;
  let natives = [];
  let villages = [];
  let lonerCamps = [];
  let group = null;
  let eventState = null;
  let eventTimer = 0;
  let migrantTimer = 0;
  let hireJobs = [];
  let fishSchools = [];
  let critters = [];
  let nativeSeq = 1;

  const EVENT_DEFS = [
    { id: 'fish_run', zone: 'lake', ru: 'Ход рыбы', en: 'Fish run', rating: 1, loot: { fish: [3, 7], bait: [2, 5], shell: [0, 2] } },
    { id: 'reed_bloom', zone: 'marsh', ru: 'Цветение камыша', en: 'Reed bloom', rating: 1, loot: { fiber: [4, 10], clay: [2, 6], bait: [1, 3] } },
    { id: 'howl_cache', zone: 'gorge', ru: 'Тайник у воя', en: 'Howl cache', rating: 3, loot: { scrap: [4, 12], hide: [1, 3], stone: [2, 6] }, science: { shard: 0.35, page: 0.08 } },
    { id: 'ruin_cache', zone: 'stagcrown', ru: 'Кэш руин', en: 'Ruin cache', rating: 3, loot: { scrap: [5, 14], stone: [3, 8], resin: [1, 4] }, science: { page: 0.12, tome: 0.03 } },
    { id: 'meteor_glint', zone: 'meadow', ru: 'Метеоритный блик', en: 'Meteor glint', rating: 4, loot: { scrap: [6, 16], resin: [2, 8], wood: [0, 4] }, science: { tome: 0.06, shard: 0.5 } },
  ];

  const ZONE_POS = {
    lake: [8, 70],
    shore: [40, 55],
    marsh: [300, 300],
    gorge: [-300, 25],
    stagcrown: [280, -210],
    meadow: [320, 40],
    mistpine: [-40, -300],
  };

  const VILLAGE_SEEDS = [
    { id: 'shore_clan', x: 70, z: 75, zone: 'shore', ru: 'Береговой род', en: 'Shore clan' },
    { id: 'meadow_clan', x: 360, z: 80, zone: 'meadow', ru: 'Луговой род', en: 'Meadow clan' },
    { id: 'marsh_clan', x: 250, z: 320, zone: 'marsh', ru: 'Камышовый род', en: 'Marsh clan' },
  ];

  const PERSONAS = [
    { id: 'loner', ru: 'Одиночка', en: 'Loner', socialBias: 0.15, join: false, manner: { ru: 'молчит, держит дистанцию', en: 'quiet, keeps distance' } },
    { id: 'social', ru: 'Общинный', en: 'Communal', socialBias: 0.9, join: true, manner: { ru: 'приветлив, зовёт к костру', en: 'warm, invites to the fire' } },
    { id: 'trader', ru: 'Меновщик', en: 'Trader', socialBias: 0.75, join: true, manner: { ru: 'торгуется жестами', en: 'bargains with gestures' } },
    { id: 'warrior', ru: 'Страж', en: 'Guardian', socialBias: 0.45, join: true, manner: { ru: 'жёсткий взгляд, охраняет вход', en: 'hard stare, guards the gate' } },
    { id: 'gatherer', ru: 'Собиратель', en: 'Forager', socialBias: 0.55, join: true, manner: { ru: 'вечно с корзиной', en: 'always with a basket' } },
    { id: 'builder', ru: 'Строитель', en: 'Builder', socialBias: 0.5, join: true, manner: { ru: 'стук дерева и смолы', en: 'wood and resin rhythm' } },
    { id: 'caretaker', ru: 'Хранитель очага', en: 'Caretaker', socialBias: 0.85, join: true, manner: { ru: 'мягкий голос, кормит слабых', en: 'soft voice, feeds the weak' } },
    { id: 'hunter', ru: 'Следопыт', en: 'Tracker', socialBias: 0.35, join: false, manner: { ru: 'ходит по кромке леса', en: 'walks the treeline' } },
  ];

  const STAT_KEYS = ['gather', 'combat', 'social', 'craft', 'care', 'stamina'];
  const STAT_RU = { gather: 'добыча', combat: 'бой', social: 'общение', craft: 'ремесло', care: 'уход', stamina: 'выносливость' };
  const STAT_EN = { gather: 'gather', combat: 'combat', social: 'social', craft: 'craft', care: 'care', stamina: 'stamina' };

  const NAME_M = { ru: ['Тар', 'Орн', 'Кеш', 'Вол', 'Рун', 'Мир', 'Дан', 'Йор'], en: ['Tar', 'Orn', 'Kesh', 'Vol', 'Run', 'Mir', 'Dan', 'Yor'] };
  const NAME_F = { ru: ['Сира', 'Лея', 'Нара', 'Ива', 'Мера', 'Аша', 'Тира', 'Юна'], en: ['Sira', 'Lea', 'Nara', 'Iva', 'Mera', 'Asha', 'Tira', 'Yuna'] };

  function ru() {
    return typeof LANG !== 'undefined' && LANG === 'ru';
  }
  function L(a, b) {
    return ru() ? a : b;
  }
  function Hgt(x, z) {
    return typeof H === 'function' ? H(x, z) : 0;
  }
  function nr(m) {
    if (typeof noRayMesh === 'function') noRayMesh(m);
    return m;
  }
  function toast(msg) {
    if (typeof hsToast === 'function') hsToast(msg);
    else if (typeof mmoLog === 'function') mmoLog(msg, 'loot');
  }
  function rnd(a, b) {
    return a + Math.random() * (b - a);
  }
  function pick(arr) {
    return arr[(Math.random() * arr.length) | 0];
  }

  function defaultKeeper() {
    return {
      enabled: true,
      eventsEnabled: true,
      nativesEnabled: true,
      eventIntervalSec: 75,
      eventJitter: 35,
      dropRating: 2,
      hireDurationSec: 50,
      nativesStartNaked: true,
      villageGrowth: true,
      migrantsEnabled: true,
      migrantIntervalSec: 110,
      migrantJitter: 50,
      migrantBatch: 2,
      maxNatives: 36,
      fertilityEnabled: true,
      bondNeed: 40,
      childCareSec: 18,
      childGrowSec: 120,
      careCost: { fish: 1, bait: 1, fiber: 1 },
      enabledEvents: {
        fish_run: true,
        reed_bloom: true,
        howl_cache: true,
        ruin_cache: true,
        meteor_glint: true,
      },
    };
  }

  function keeperEnsure() {
    if (typeof save === 'undefined') return defaultKeeper();
    if (!save.moontrailKeeper || typeof save.moontrailKeeper !== 'object') save.moontrailKeeper = defaultKeeper();
    const k = save.moontrailKeeper;
    const d = defaultKeeper();
    Object.keys(d).forEach(function (key) {
      if (k[key] === undefined) k[key] = d[key];
    });
    if (!k.enabledEvents) k.enabledEvents = d.enabledEvents;
    Object.keys(d.enabledEvents).forEach(function (e) {
      if (k.enabledEvents[e] === undefined) k.enabledEvents[e] = true;
    });
    if (!k.careCost) k.careCost = d.careCost;
    k.dropRating = Math.max(1, Math.min(5, k.dropRating | 0 || 2));
    k.migrantBatch = Math.max(1, Math.min(4, k.migrantBatch | 0 || 2));
    k.maxNatives = Math.max(8, Math.min(60, k.maxNatives | 0 || 36));
    return k;
  }

  function addInv(res, n) {
    if (!n) return;
    if (window.Trailstead) {
      const h = Trailstead.ensure();
      if (!h.inv) h.inv = {};
      h.inv[res] = (h.inv[res] || 0) + n;
    }
  }
  function takeInv(res, n) {
    if (!window.Trailstead) return false;
    const h = Trailstead.ensure();
    if ((h.inv[res] || 0) < n) return false;
    h.inv[res] -= n;
    return true;
  }
  function payNeed(need) {
    const keys = Object.keys(need || {});
    for (let i = 0; i < keys.length; i++) {
      if (takeInv(keys[i], need[keys[i]])) return keys[i];
    }
    return null;
  }

  function clear() {
    if (group && group.parent) group.parent.remove(group);
    group = null;
    waterMeshes = [];
    foamRings = [];
    aquaNodes = [];
    eventMarker = null;
    natives = [];
    villages = [];
    lonerCamps = [];
    eventState = null;
    hireJobs = [];
    fishSchools = [];
    critters = [];
  }

  // —— visuals (water / aqua) ——
  function makeWater(cx, cz, rx, rz, color, opacity) {
    const geo = new THREE.CircleGeometry(1, 48);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshLambertMaterial({
      color: color || 0x3a7aaa,
      transparent: true,
      opacity: opacity == null ? 0.72 : opacity,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(rx, 1, rz);
    const y = Hgt(cx, cz) + 0.35;
    m.position.set(cx, y, cz);
    m.userData.baseY = y;
    m.userData.phase = Math.random() * 6;
    waterMeshes.push(m);
    return nr(m);
  }
  function makeFoam(cx, cz, r) {
    const geo = new THREE.RingGeometry(r * 0.92, r, 32);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd8eef8,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(cx, Hgt(cx, cz) + 0.42, cz);
    m.userData.phase = Math.random() * 6;
    foamRings.push(m);
    return nr(m);
  }
  function makeAquaNode(kind, x, z) {
    const g = new THREE.Group();
    let mesh;
    if (kind === 'fish') {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshLambertMaterial({ color: 0x6ab0c8, emissive: 0x123040 }));
      mesh.scale.set(1.6, 0.6, 0.9);
    } else if (kind === 'reed') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.4, 5), new THREE.MeshLambertMaterial({ color: 0x6a8a40 }));
      mesh.position.y = 0.5;
    } else if (kind === 'clay') {
      mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35), new THREE.MeshLambertMaterial({ color: 0xa87848 }));
    } else {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshLambertMaterial({ color: 0xe8d8c0, emissive: 0x332210 }));
    }
    g.add(mesh);
    g.position.set(x, Hgt(x, z) + (kind === 'reed' ? 0.1 : 0.55), z);
    g.userData.phase = Math.random() * 6;
    aquaNodes.push({ g: g, kind: kind, x: x, z: z, left: 2 + ((Math.random() * 2) | 0) });
    return nr(g);
  }


  const LOOK = {
    loner: { cloth: 0x4a4038, wrap: 0x3a342c, hair: 0x1a1410, accent: 0x6a5a40, prop: 'none' },
    social: { cloth: 0x7a5a38, wrap: 0xc48a4a, hair: 0x3b2a1c, accent: 0xe8c56a, prop: 'bead' },
    trader: { cloth: 0x8a6a2a, wrap: 0xd4a050, hair: 0x5a3a18, accent: 0xffd080, prop: 'pouch' },
    warrior: { cloth: 0x5a3a28, wrap: 0x3a2a20, hair: 0x1c1410, accent: 0xa04020, prop: 'spear' },
    gatherer: { cloth: 0x6a7a40, wrap: 0x8a9a50, hair: 0x4a3020, accent: 0xa8c060, prop: 'basket' },
    builder: { cloth: 0x6a5238, wrap: 0x8a6a48, hair: 0x2a1c14, accent: 0xc9a050, prop: 'mallet' },
    caretaker: { cloth: 0x6a5a8a, wrap: 0x9a8ab0, hair: 0x5a3a22, accent: 0xe0d0ff, prop: 'bundle' },
    hunter: { cloth: 0x3d5a40, wrap: 0x2a4030, hair: 0x1a1814, accent: 0x7ab06a, prop: 'bow' },
  };
  const SKINS = [0xd4a070, 0xe0b080, 0xc99a6e, 0xe8c4a0, 0xb8895a, 0xd8b090];

  function makeNativeMesh(opts) {
    const persona = opts.persona || 'social';
    const look = LOOK[persona] || LOOK.social;
    const stageMul = opts.stage === 'infant' ? 0.42 : opts.stage === 'child' ? 0.62 : opts.stage === 'teen' ? 0.84 : 1;
    const bodyVar = 0.9 + (opts.seed || Math.random()) * 0.22;
    const sc = (opts.scale || 1) * stageMul * bodyVar;
    const g = new THREE.Group();
    const skinC = SKINS[((opts.seed * 17) | 0) % SKINS.length] || (opts.gender === 'f' ? 0xe0b080 : 0xd4a070);
    const skin = new THREE.MeshLambertMaterial({ color: skinC });
    const clothM = new THREE.MeshLambertMaterial({ color: look.cloth });
    const wrapM = new THREE.MeshLambertMaterial({ color: look.wrap });
    const hairM = new THREE.MeshLambertMaterial({ color: look.hair });
    const accentM = new THREE.MeshLambertMaterial({ color: look.accent, emissive: look.accent, emissiveIntensity: 0.08 });

    // torso with slight gender shape
    const chestR = opts.gender === 'f' ? 0.15 : 0.14;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(chestR * sc, 0.16 * sc, 0.5 * sc, 10), skin);
    torso.position.y = 1.08 * sc;
    if (opts.gender === 'f') torso.scale.x = 1.08;
    g.add(torso);
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * sc, 0.14 * sc, 0.24 * sc, 10), skin);
    hips.position.y = 0.72 * sc;
    if (opts.gender === 'f') hips.scale.set(1.15, 1, 1.1);
    g.add(hips);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * sc, 0.06 * sc, 0.1 * sc, 6), skin);
    neck.position.y = 1.38 * sc;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165 * sc, 12, 10), skin);
    head.position.y = 1.52 * sc;
    head.userData.nvHead = true;
    g.add(head);
    // face
    const eyeM = new THREE.MeshLambertMaterial({ color: 0x1a1512 });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025 * sc, 6, 5), eyeM);
      eye.position.set(0.08 * sc, 1.55 * sc, s * 0.09 * sc);
      g.add(eye);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03 * sc, 6, 5), skin);
    nose.position.set(0.14 * sc, 1.5 * sc, 0);
    nose.scale.set(1, 0.8, 0.7);
    g.add(nose);

    // hair styles
    const hairStyle = opts.gender === 'f' ? (((opts.seed * 3) | 0) % 3) : (((opts.seed * 5) | 0) % 3);
    if (opts.stage !== 'infant') {
      if (opts.gender === 'f') {
        if (hairStyle === 0) {
          const hair = new THREE.Mesh(new THREE.SphereGeometry(0.18 * sc, 10, 8), hairM);
          hair.position.y = 1.58 * sc;
          hair.scale.set(1.05, 0.75, 1.15);
          g.add(hair);
          for (const s of [-1, 1]) {
            const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * sc, 0.025 * sc, 0.45 * sc, 5), hairM);
            braid.position.set(-0.02 * sc, 1.35 * sc, s * 0.14 * sc);
            braid.rotation.x = s * 0.25;
            g.add(braid);
          }
        } else if (hairStyle === 1) {
          const bun = new THREE.Mesh(new THREE.SphereGeometry(0.1 * sc, 8, 6), hairM);
          bun.position.set(-0.05 * sc, 1.68 * sc, 0);
          g.add(bun);
          const top = new THREE.Mesh(new THREE.SphereGeometry(0.17 * sc, 8, 6), hairM);
          top.position.y = 1.58 * sc;
          top.scale.set(1, 0.55, 1);
          g.add(top);
        } else {
          const long = new THREE.Mesh(new THREE.SphereGeometry(0.2 * sc, 10, 8), hairM);
          long.position.set(-0.04 * sc, 1.45 * sc, 0);
          long.scale.set(0.9, 1.3, 1.1);
          g.add(long);
        }
      } else {
        if (hairStyle === 0) {
          const crop = new THREE.Mesh(new THREE.SphereGeometry(0.17 * sc, 8, 6), hairM);
          crop.position.y = 1.58 * sc;
          crop.scale.set(1, 0.45, 1);
          g.add(crop);
        } else if (hairStyle === 1) {
          const moh = new THREE.Mesh(new THREE.BoxGeometry(0.06 * sc, 0.16 * sc, 0.22 * sc), hairM);
          moh.position.set(0, 1.68 * sc, 0);
          g.add(moh);
        } else {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.14 * sc, 0.02 * sc, 6, 12), accentM);
          band.rotation.x = Math.PI / 2;
          band.position.y = 1.58 * sc;
          g.add(band);
        }
      }
    }

    // limbs with pivots for nicer gait
    const arms = [];
    const legs = [];
    for (const s of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(s * 0.22 * sc, 1.22 * sc, 0);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * sc, 0.045 * sc, 0.48 * sc, 6), skin);
      arm.position.y = -0.24 * sc;
      shoulder.add(arm);
      g.add(shoulder);
      arms.push(shoulder);
      const hip = new THREE.Group();
      hip.position.set(s * 0.09 * sc, 0.62 * sc, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * sc, 0.045 * sc, 0.58 * sc, 6), skin);
      leg.position.y = -0.29 * sc;
      hip.add(leg);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.05 * sc, 6, 5), skin);
      foot.position.set(0.02 * sc, -0.58 * sc, 0);
      foot.scale.set(1.4, 0.5, 1);
      hip.add(foot);
      g.add(hip);
      legs.push(hip);
    }

    // loincloth always on (even "naked" start) so bodies aren't identical cylinders
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * sc, 0.18 * sc, 0.22 * sc, 10), clothM);
    cloth.position.y = 0.72 * sc;
    cloth.visible = opts.stage !== 'infant';
    g.add(cloth);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.17 * sc, 0.36 * sc, 10), wrapM);
    wrap.position.y = 1.08 * sc;
    wrap.visible = false;
    g.add(wrap);
    // persona sash — always-on identity color so roles read at a glance
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.17 * sc, 0.018 * sc, 6, 14), accentM);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 0.95 * sc;
    sash.visible = opts.stage === 'adult' || opts.stage === 'teen';
    sash.userData.nvSash = true;
    g.add(sash);
    // cheek paint / clan mark
    const paint = new THREE.Mesh(new THREE.SphereGeometry(0.035 * sc, 6, 5), accentM);
    paint.position.set(0.12 * sc, 1.52 * sc, 0.12 * sc);
    paint.visible = opts.stage !== 'infant';
    paint.userData.nvPaint = true;
    g.add(paint);

    // persona prop
    let prop = null;
    if (look.prop === 'spear') {
      prop = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015 * sc, 0.015 * sc, 1.2 * sc, 5), new THREE.MeshLambertMaterial({ color: 0x6a5238 }));
      shaft.position.y = 0.4 * sc;
      prop.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04 * sc, 0.14 * sc, 5), new THREE.MeshLambertMaterial({ color: 0xaab0b8 }));
      tip.position.y = 1.05 * sc;
      prop.add(tip);
      prop.position.set(0.28 * sc, 0.7 * sc, 0);
      prop.rotation.z = -0.25;
    } else if (look.prop === 'basket') {
      prop = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * sc, 0.1 * sc, 0.18 * sc, 8), new THREE.MeshLambertMaterial({ color: 0xb8895a }));
      prop.position.set(-0.28 * sc, 0.85 * sc, 0.05 * sc);
    } else if (look.prop === 'pouch') {
      prop = new THREE.Mesh(new THREE.SphereGeometry(0.08 * sc, 8, 6), accentM);
      prop.position.set(0.22 * sc, 0.78 * sc, 0.08 * sc);
      prop.scale.set(1, 1.2, 0.8);
    } else if (look.prop === 'mallet') {
      prop = new THREE.Group();
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * sc, 0.02 * sc, 0.55 * sc, 5), new THREE.MeshLambertMaterial({ color: 0x6a5238 }));
      prop.add(h);
      const headP = new THREE.Mesh(new THREE.BoxGeometry(0.12 * sc, 0.1 * sc, 0.1 * sc), new THREE.MeshLambertMaterial({ color: 0x8a6a48 }));
      headP.position.y = 0.28 * sc;
      prop.add(headP);
      prop.position.set(0.3 * sc, 0.9 * sc, 0);
      prop.rotation.z = 0.4;
    } else if (look.prop === 'bow') {
      prop = new THREE.Mesh(new THREE.TorusGeometry(0.28 * sc, 0.015 * sc, 6, 12, Math.PI), new THREE.MeshLambertMaterial({ color: 0x5a4030 }));
      prop.position.set(-0.25 * sc, 1.0 * sc, 0);
      prop.rotation.y = Math.PI / 2;
    } else if (look.prop === 'bundle') {
      prop = new THREE.Mesh(new THREE.SphereGeometry(0.1 * sc, 8, 6), new THREE.MeshLambertMaterial({ color: 0x7ab06a }));
      prop.position.set(-0.24 * sc, 0.9 * sc, 0);
    } else if (look.prop === 'bead') {
      prop = new THREE.Mesh(new THREE.TorusGeometry(0.12 * sc, 0.02 * sc, 6, 10), accentM);
      prop.position.set(0, 1.35 * sc, 0.12 * sc);
      prop.rotation.x = 0.4;
    }
    if (prop) {
      // props read persona even before full dress unlock
      prop.visible = opts.stage === 'adult';
      prop.userData.nvProp = true;
      g.add(prop);
    }

    return {
      g: nr(g),
      arms: arms,
      legs: legs,
      cloth: cloth,
      wrap: wrap,
      sash: sash,
      prop: prop,
      head: head,
      sc: sc,
      look: look,
    };
  }

  function dressNative(n, tier) {
    if (!n.cloth) return;
    // loincloth + persona sash/prop stay visible; wrap is the "dressed" unlock
    n.cloth.visible = n.stage !== 'infant';
    if (n.wrap) n.wrap.visible = tier >= 2 && (n.stage === 'adult' || n.stage === 'teen');
    if (n.sash) n.sash.visible = n.stage === 'adult' || n.stage === 'teen';
    if (n.prop) n.prop.visible = n.stage === 'adult';
  }

  function buildHut(vx, vz, tier) {
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x6a5238 });
    if (tier >= 1) {
      const fire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.2, 8), new THREE.MeshLambertMaterial({ color: 0x5a5850 }));
      fire.position.set(1.5, 0.1, 0.8);
      g.add(fire);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 5), new THREE.MeshLambertMaterial({ color: 0xff8a2a, emissive: 0xaa3300 }));
      flame.position.set(1.5, 0.55, 0.8);
      flame.userData.nvFlame = true;
      g.add(flame);
    }
    if (tier >= 2) {
      const hut = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.0, 5), wood);
      hut.position.set(-0.8, 1.0, -0.4);
      g.add(hut);
    }
    if (tier >= 3) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.1), wood);
        post.position.set(Math.cos(a) * 4.2, 0.5, Math.sin(a) * 4.2);
        g.add(post);
      }
    }
    g.position.set(vx, Hgt(vx, vz), vz);
    return nr(g);
  }

  function rebuildVillageVisual(v) {
    if (v.visual && v.visual.parent) v.visual.parent.remove(v.visual);
    v.visual = buildHut(v.x, v.z, v.tier);
    if (group) group.add(v.visual);
  }

  function rollStats(persona, inherit) {
    const stats = {};
    STAT_KEYS.forEach(function (k) {
      let base = 3 + Math.random() * 4;
      if (inherit && inherit[k] != null) base = inherit[k] * 0.55 + base * 0.45;
      if (persona.id === 'loner' && k === 'social') base *= 0.45;
      if (persona.id === 'social' && k === 'social') base *= 1.35;
      if (persona.id === 'warrior' && k === 'combat') base *= 1.4;
      if (persona.id === 'gatherer' && k === 'gather') base *= 1.4;
      if (persona.id === 'builder' && k === 'craft') base *= 1.4;
      if (persona.id === 'caretaker' && k === 'care') base *= 1.45;
      if (persona.id === 'hunter' && k === 'gather') base *= 1.2;
      if (persona.id === 'hunter' && k === 'combat') base *= 1.15;
      if (persona.id === 'trader' && k === 'social') base *= 1.25;
      stats[k] = Math.max(1, Math.min(10, Math.round(base * 10) / 10));
    });
    const sorted = STAT_KEYS.slice().sort(function (a, b) {
      return stats[b] - stats[a];
    });
    return {
      stats: stats,
      strengths: sorted.slice(0, 2),
      weaknesses: sorted.slice(-2),
    };
  }

  function pickPersona(forceLoner) {
    if (forceLoner) return PERSONAS.find(function (p) {
      return p.id === 'loner';
    }) || PERSONAS[0];
    return pick(PERSONAS);
  }

  function makeName(gender) {
    const pack = gender === 'f' ? NAME_F : NAME_M;
    return pick(ru() ? pack.ru : pack.en);
  }

  function createNative(opts) {
    opts = opts || {};
    const k = keeperEnsure();
    const gender = opts.gender || (Math.random() < 0.5 ? 'm' : 'f');
    const stage = opts.stage || 'adult';
    const persona = opts.persona || pickPersona(opts.loner);
    const rolled = rollStats(persona, opts.inheritStats);
    const seed = Math.random();
    const parts = makeNativeMesh({ gender: gender, stage: stage, persona: persona.id, seed: seed, scale: 0.92 + Math.random() * 0.12 });
    const id = 'n' + nativeSeq++;
    const n = {
      id: id,
      name: opts.name || makeName(gender),
      gender: gender,
      persona: persona.id,
      personaRef: persona,
      manner: persona.manner,
      stats: rolled.stats,
      strengths: rolled.strengths,
      weaknesses: rolled.weaknesses,
      stage: stage,
      ageSec: opts.ageSec || (stage === 'adult' ? 200 : 0),
      health: 100,
      parents: opts.parents || null,
      partnerId: null,
      bond: 0,
      villageId: opts.villageId || null,
      loner: !opts.villageId && (persona.join === false || opts.loner),
      g: parts.g,
      arms: parts.arms,
      legs: parts.legs,
      cloth: parts.cloth,
      wrap: parts.wrap,
      sash: parts.sash,
      prop: parts.prop,
      head: parts.head,
      seed: seed,
      sc: parts.sc,
      state: stage === 'adult' ? (k.nativesStartNaked && !opts.clothed ? 'naked' : 'gatherer') : 'child',
      xp: opts.xp || 0,
      ang: Math.random() * Math.PI * 2,
      rad: opts.rad != null ? opts.rad : 2.5 + Math.random() * 3.5,
      spd: 0.45 + (rolled.stats.stamina / 10) * 0.5,
      phase: Math.random() * 6,
      homeX: opts.x || 0,
      homeZ: opts.z || 0,
      hiredUntil: 0,
      careDue: 0,
      migrant: !!opts.migrant,
      role: null,
    };
    if (n.state !== 'naked' && n.stage === 'adult') dressNative(n, 1);
    if (n.stage === 'infant' || n.stage === 'child') dressNative(n, 0);
    if (group) group.add(n.g);
    n.g.position.set(n.homeX, Hgt(n.homeX, n.homeZ), n.homeZ);
    natives.push(n);
    return n;
  }

  function villageById(id) {
    return villages.find(function (v) {
      return v.id === id;
    });
  }
  function nativeById(id) {
    return natives.find(function (n) {
      return n.id === id;
    });
  }

  function assignRole(n) {
    const top = n.strengths[0];
    const map = { gather: 'forager', combat: 'guard', social: 'speaker', craft: 'crafter', care: 'nurse', stamina: 'runner' };
    n.role = map[top] || 'helper';
    if (n.persona === 'loner' || n.persona === 'hunter') n.loner = true;
  }

  function spawnNatives(keeper) {
    natives = [];
    lonerCamps = [];
    villages = VILLAGE_SEEDS.map(function (s) {
      return {
        id: s.id,
        x: s.x,
        z: s.z,
        zone: s.zone,
        ru: s.ru,
        en: s.en,
        tier: 0,
        stock: { wood: 2, fiber: 2, bait: 1, scrap: 0, hide: 0, fish: 0, clay: 0 },
        hostileUntil: 0,
        members: [],
        need: { scrap: 3, fish: 2, bait: 4 },
        visual: null,
      };
    });
    villages.forEach(function (v) {
      rebuildVillageVisual(v);
      const count = 3 + ((Math.random() * 2) | 0);
      for (let i = 0; i < count; i++) {
        const gender = i % 2 === 0 ? 'm' : 'f';
        const persona = pickPersona(false);
        const preferJoin = persona.join;
        const n = createNative({
          gender: gender,
          persona: preferJoin ? persona : pick(PERSONAS.filter(function (p) {
            return p.join;
          })),
          villageId: v.id,
          x: v.x,
          z: v.z,
          clothed: !keeper.nativesStartNaked,
        });
        if (!keeper.nativesStartNaked) {
          n.state = 'gatherer';
          dressNative(n, 1);
        }
        v.members.push(n.id);
      }
    });
    // a couple of starting loners
    for (let i = 0; i < 2; i++) {
      const ang = Math.random() * Math.PI * 2;
      const x = Math.cos(ang) * (120 + Math.random() * 80);
      const z = Math.sin(ang) * (120 + Math.random() * 80);
      const n = createNative({ loner: true, persona: pickPersona(true), x: x, z: z, rad: 4 });
      lonerCamps.push({ x: x, z: z, owner: n.id });
    }
  }

  function scheduleMigrant(immediate) {
    const k = keeperEnsure();
    migrantTimer = immediate ? 8 : (k.migrantIntervalSec || 110) + Math.random() * (k.migrantJitter || 50);
  }

  function spawnMigrants() {
    const k = keeperEnsure();
    if (!k.migrantsEnabled || !k.nativesEnabled) return;
    if (natives.length >= k.maxNatives) return;
    const batch = Math.min(k.migrantBatch || 2, k.maxNatives - natives.length);
    for (let i = 0; i < batch; i++) {
      const edge = pick([
        [rnd(-380, 380), -380],
        [rnd(-380, 380), 380],
        [-380, rnd(-380, 380)],
        [380, rnd(-380, 380)],
      ]);
      const lonerChance = Math.random() < 0.35;
      const persona = pickPersona(lonerChance);
      const n = createNative({
        migrant: true,
        loner: !persona.join || lonerChance,
        persona: persona,
        gender: Math.random() < 0.5 ? 'm' : 'f',
        x: edge[0],
        z: edge[1],
        rad: 5,
        clothed: false,
      });
      // walk toward a target: village if social, else stay near edge camp
      if (!n.loner) {
        const v = pick(villages);
        n.targetVillage = v.id;
        n.homeX = edge[0];
        n.homeZ = edge[1];
        n.migrating = true;
        n.destX = v.x + rnd(-6, 6);
        n.destZ = v.z + rnd(-6, 6);
      } else {
        lonerCamps.push({ x: edge[0], z: edge[1], owner: n.id });
        n.homeX = edge[0];
        n.homeZ = edge[1];
      }
      toast((ru() ? 'Пришелец: ' : 'Migrant: ') + n.name + ' · ' + (ru() ? n.personaRef.ru : n.personaRef.en));
    }
  }

  function tryConceive(a, b) {
    const k = keeperEnsure();
    if (!k.fertilityEnabled) return null;
    if (a.stage !== 'adult' || b.stage !== 'adult') return null;
    if (a.gender === b.gender) return null;
    if (a.villageId && b.villageId && a.villageId !== b.villageId) return null;
    if (a.loner && b.loner && Math.hypot(a.homeX - b.homeX, a.homeZ - b.homeZ) > 20) return null;
    if ((a.stats.social + b.stats.social) / 2 < 3.5 && (a.persona === 'loner' || b.persona === 'loner')) return null;
    a.partnerId = b.id;
    b.partnerId = a.id;
    a.bond = (a.bond || 0) + 1;
    b.bond = (b.bond || 0) + 1;
    if (a.bond < (k.bondNeed || 40) && b.bond < (k.bondNeed || 40)) return { ok: false, reason: 'bonding', bond: Math.max(a.bond, b.bond) };
    if (natives.length >= k.maxNatives) return { ok: false, reason: 'cap' };
    // birth cost from village stock or player if near — use village
    const v = villageById(a.villageId || b.villageId);
    const cost = { fish: 2, fiber: 2, bait: 1 };
    let paid = false;
    if (v) {
      paid = Object.keys(cost).every(function (key) {
        return (v.stock[key] || 0) >= cost[key];
      });
      if (paid) {
        Object.keys(cost).forEach(function (key) {
          v.stock[key] -= cost[key];
        });
      }
    }
    if (!paid) {
      // player can sponsor if they have resources
      paid = Object.keys(cost).every(function (key) {
        return takeInv(key, cost[key]);
      });
      if (!paid) {
        // refund partial — skip for simplicity
        return { ok: false, reason: 'need', cost: cost };
      }
    }
    a.bond = 0;
    b.bond = 0;
    const inherit = {};
    STAT_KEYS.forEach(function (key) {
      inherit[key] = (a.stats[key] + b.stats[key]) / 2 + rnd(-1, 1);
    });
    const childPersona = Math.random() < 0.5 ? a.personaRef : b.personaRef;
    const child = createNative({
      stage: 'infant',
      gender: Math.random() < 0.5 ? 'm' : 'f',
      persona: childPersona,
      parents: [a.id, b.id],
      inheritStats: inherit,
      villageId: a.villageId || b.villageId,
      x: (a.homeX + b.homeX) / 2,
      z: (a.homeZ + b.homeZ) / 2,
      rad: 1.2,
      ageSec: 0,
    });
    child.state = 'child';
    child.careDue = k.childCareSec || 18;
    if (child.villageId) {
      const vv = villageById(child.villageId);
      if (vv) vv.members.push(child.id);
    }
    toast((ru() ? 'Родился ребёнок: ' : 'Child born: ') + child.name);
    if (typeof persist === 'function') persist();
    return { ok: true, child: child };
  }

  function careChild(n) {
    if (!n || (n.stage !== 'infant' && n.stage !== 'child' && n.stage !== 'teen')) return { ok: false, reason: 'notchild' };
    const k = keeperEnsure();
    const cost = k.careCost || { fish: 1, bait: 1, fiber: 1 };
    const keys = Object.keys(cost);
    let paidAll = keys.every(function (key) {
      return window.Trailstead && (Trailstead.ensure().inv[key] || 0) >= cost[key];
    });
    if (paidAll) {
      keys.forEach(function (key) {
        takeInv(key, cost[key]);
      });
    } else {
      // try village stock
      const v = villageById(n.villageId);
      if (v) {
        let ok = keys.every(function (key) {
          return (v.stock[key] || 0) >= cost[key];
        });
        if (ok) {
          keys.forEach(function (key) {
            v.stock[key] -= cost[key];
          });
        } else return { ok: false, reason: 'need', cost: cost };
      } else return { ok: false, reason: 'need', cost: cost };
    }
    n.health = Math.min(100, n.health + 20);
    n.careDue = k.childCareSec || 18;
    n.ageSec += (k.childGrowSec || 120) * 0.12;
    growCheck(n);
    if (typeof persist === 'function') persist();
    return { ok: true, stage: n.stage, health: n.health };
  }

  function growCheck(n) {
    const k = keeperEnsure();
    const grow = k.childGrowSec || 120;
    if (n.stage === 'infant' && n.ageSec >= grow * 0.2) {
      n.stage = 'child';
      // rebuild mesh scale roughly by recreating — keep id
      refreshMesh(n);
      toast(n.name + (ru() ? ' уже ходит' : ' is toddling'));
    } else if (n.stage === 'child' && n.ageSec >= grow * 0.5) {
      n.stage = 'teen';
      refreshMesh(n);
      dressNative(n, 1);
      toast(n.name + (ru() ? ' подросток' : ' is a teen'));
    } else if ((n.stage === 'teen' || n.stage === 'child') && n.ageSec >= grow) {
      n.stage = 'adult';
      n.state = 'gatherer';
      assignRole(n);
      refreshMesh(n);
      dressNative(n, 2);
      // place on map by role
      placeAdult(n);
      toast(n.name + (ru() ? ' вырос(а) · ' : ' grew up · ') + (n.role || ''));
    }
  }

  function refreshMesh(n) {
    if (n.g && n.g.parent) n.g.parent.remove(n.g);
    const parts = makeNativeMesh({ gender: n.gender, stage: n.stage, persona: n.persona, seed: n.seed || Math.random() });
    n.g = parts.g;
    n.arms = parts.arms;
    n.legs = parts.legs;
    n.cloth = parts.cloth;
    n.wrap = parts.wrap;
    n.sash = parts.sash;
    n.prop = parts.prop;
    n.head = parts.head;
    n.sc = parts.sc;
    if (group) group.add(n.g);
    n.g.position.set(n.homeX, Hgt(n.homeX, n.homeZ), n.homeZ);
  }

  function placeAdult(n) {
    if (n.loner || n.persona === 'loner' || n.persona === 'hunter' || n.role === 'runner') {
      n.loner = true;
      n.villageId = null;
      const ang = Math.random() * Math.PI * 2;
      n.homeX = Math.cos(ang) * (90 + Math.random() * 140);
      n.homeZ = Math.sin(ang) * (90 + Math.random() * 140);
      lonerCamps.push({ x: n.homeX, z: n.homeZ, owner: n.id });
    } else if (n.villageId) {
      const v = villageById(n.villageId);
      if (v) {
        n.homeX = v.x;
        n.homeZ = v.z;
        if (n.role === 'guard') v.tier = Math.max(v.tier, 1);
        if (n.role === 'crafter') v.tier = Math.max(v.tier, Math.min(3, v.tier + 1));
        rebuildVillageVisual(v);
      }
    } else {
      const v = pick(villages);
      n.villageId = v.id;
      v.members.push(n.id);
      n.homeX = v.x;
      n.homeZ = v.z;
      n.loner = false;
    }
  }

  function progressNative(n, v) {
    if (n.stage !== 'adult') return;
    n.xp = (n.xp || 0) + 1 + (n.stats.craft || 0) * 0.05;
    if (n.state === 'naked' && n.xp >= 3) {
      n.state = 'gatherer';
      dressNative(n, 1);
    } else if (n.state === 'gatherer' && n.xp >= 10) {
      n.state = 'builder';
      dressNative(n, 2);
      if (v && v.tier < 1) {
        v.tier = 1;
        rebuildVillageVisual(v);
      }
    } else if ((n.state === 'builder' || n.state === 'villager') && n.xp >= 22) {
      n.state = 'villager';
      dressNative(n, 2);
      assignRole(n);
      if (v && keeperEnsure().villageGrowth && v.tier < 3 && n.stats.craft >= 6) {
        v.tier = Math.min(3, v.tier + 1);
        rebuildVillageVisual(v);
      }
    }
  }

  // —— events (same as before) ——
  function scheduleNextEvent(immediate) {
    const k = keeperEnsure();
    const base = (k.eventIntervalSec || 75) + Math.random() * (k.eventJitter || 35);
    eventTimer = immediate ? Math.min(12, base * 0.15) : base;
  }
  function rollRange(arr, rating) {
    const a = arr[0] | 0;
    const b = arr[1] | 0;
    const base = a + ((Math.random() * (b - a + 1)) | 0);
    return Math.max(1, Math.round(base * (0.65 + rating * 0.35)));
  }
  function spawnEvent() {
    const k = keeperEnsure();
    if (!k.eventsEnabled) return;
    const pool = EVENT_DEFS.filter(function (e) {
      return k.enabledEvents[e.id] !== false;
    });
    if (!pool.length) return;
    const def = pool[(Math.random() * pool.length) | 0];
    const pos = ZONE_POS[def.zone] || [0, 80];
    const x = pos[0] + (Math.random() - 0.5) * 18;
    const z = pos[1] + (Math.random() - 0.5) * 18;
    if (eventMarker && eventMarker.parent) eventMarker.parent.remove(eventMarker);
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.5, 6, 8), new THREE.MeshLambertMaterial({ color: 0xe8c56a, emissive: 0xaa7722, transparent: true, opacity: 0.75 }));
    beam.position.y = 3;
    beam.userData.evtBeam = true;
    g.add(beam);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.08, 8, 24), new THREE.MeshLambertMaterial({ color: 0xffe0a0, emissive: 0x886622 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.3;
    ring.userData.evtRing = true;
    g.add(ring);
    g.position.set(x, Hgt(x, z), z);
    if (group) group.add(nr(g));
    eventMarker = g;
    eventState = { def: def, x: x, z: z, rating: Math.max(def.rating, k.dropRating | 0), until: performance.now() + 45000, claimed: false };
    toast((ru() ? 'Событие: ' : 'Event: ') + (ru() ? def.ru : def.en));
  }
  function claimEvent() {
    if (!eventState || eventState.claimed) return null;
    let px = 0,
      pz = 0;
    if (typeof yaw !== 'undefined') {
      px = Math.sin(yaw) * 8;
      pz = Math.cos(yaw) * 8;
    }
    const dLook = Math.hypot(eventState.x - px, eventState.z - pz);
    const dTower = Math.hypot(eventState.x, eventState.z);
    if (dLook > 36 && dTower > 42) return { ok: false, reason: 'far' };
    const def = eventState.def;
    const rating = eventState.rating;
    const got = {};
    Object.keys(def.loot).forEach(function (key) {
      const n = rollRange(def.loot[key], rating);
      if (n > 0) {
        got[key] = n;
        addInv(key, n);
      }
    });
    if (def.science && window.TrailScience) {
      const s = TrailScience.ensure();
      if (def.science.shard && Math.random() < def.science.shard * (rating / 3)) s.currencies.trace_shard += 1 + ((rating / 2) | 0);
      if (def.science.page && Math.random() < def.science.page * (rating / 3)) s.currencies.trace_page += 1;
      if (def.science.tome && Math.random() < def.science.tome * (rating / 4)) s.currencies.trace_tome += 1;
    }
    eventState.claimed = true;
    if (eventMarker && eventMarker.parent) eventMarker.parent.remove(eventMarker);
    eventMarker = null;
    eventState = null;
    scheduleNextEvent(false);
    if (typeof persist === 'function') persist();
    return { ok: true, got: got, name: ru() ? def.ru : def.en };
  }
  function forceEvent(id, nearPlayer) {
    const def = EVENT_DEFS.find(function (e) {
      return e.id === id;
    }) || EVENT_DEFS[0];
    eventTimer = 0;
    spawnEvent();
    if (eventState) {
      eventState.def = def;
      eventState.rating = Math.max(def.rating, keeperEnsure().dropRating | 0);
      if (nearPlayer) {
        eventState.x = 6;
        eventState.z = 10;
        if (eventMarker) eventMarker.position.set(6, Hgt(6, 10), 10);
      }
    }
    return summary().event;
  }

  function tryGatherAqua() {
    let best = null;
    let bd = 14;
    let px = 0,
      pz = 0;
    if (typeof yaw !== 'undefined') {
      px = Math.sin(yaw) * 12;
      pz = Math.cos(yaw) * 12;
    }
    aquaNodes.forEach(function (n) {
      if (n.left <= 0) return;
      const d = Math.hypot(n.x - px, n.z - pz);
      if (d < bd) {
        bd = d;
        best = n;
      }
    });
    if (!best) return null;
    best.left -= 1;
    const map = { fish: 'fish', reed: 'fiber', clay: 'clay', shell: 'shell' };
    const res = map[best.kind] || 'bait';
    const amt = 1 + ((Math.random() * 2) | 0);
    addInv(res, amt);
    if (best.kind === 'fish') addInv('bait', 1);
    if (best.left <= 0 && best.g) best.g.visible = false;
    if (typeof persist === 'function') persist();
    return { kind: best.kind, res: res, amt: amt };
  }

  function nearestNative() {
    let best = null;
    let bd = 16;
    natives.forEach(function (n) {
      if (!n.g) return;
      const d = Math.hypot(n.g.position.x, n.g.position.z);
      if (d < bd) {
        bd = d;
        best = n;
      }
    });
    return best;
  }

  function tradeWith(n) {
    if (n.stage !== 'adult') return { ok: false, reason: 'child' };
    const v = villageById(n.villageId);
    if (v && performance.now() < v.hostileUntil) return { ok: false, reason: 'hostile' };
    if (n.stats.social < 3 && n.persona === 'loner') return { ok: false, reason: 'unsocial' };
    let paid = null;
    if (takeInv('scrap', 2)) paid = 'scrap';
    else if (takeInv('fish', 2)) paid = 'fish';
    else if (takeInv('bait', 3)) paid = 'bait';
    else return { ok: false, reason: 'need' };
    const mul = 1 + (n.stats.social - 5) * 0.08 + (n.persona === 'trader' ? 0.25 : 0);
    const got = { wood: Math.max(1, Math.round((3 + ((Math.random() * 3) | 0)) * mul)), fiber: Math.max(1, Math.round((2 + ((Math.random() * 2) | 0)) * mul)) };
    if (Math.random() < 0.45) got.hide = 1;
    Object.keys(got).forEach(function (key) {
      addInv(key, got[key]);
      if (v) v.stock[key] = Math.max(0, (v.stock[key] || 0) - 1);
    });
    if (v) v.stock[paid] = (v.stock[paid] || 0) + 2;
    n.xp += 4;
    progressNative(n, v);
    if (typeof persist === 'function') persist();
    return { ok: true, paid: paid, got: got, who: describeNative(n) };
  }

  function raidVillage(n) {
    const v = villageById(n.villageId);
    if (!v) {
      // raid loner bag — small
      addInv('fiber', 1);
      n.state = 'hostile';
      return { ok: true, loot: { fiber: 1 } };
    }
    const loot = {};
    Object.keys(v.stock).forEach(function (key) {
      const take = Math.ceil((v.stock[key] || 0) * 0.45);
      if (take > 0) {
        v.stock[key] -= take;
        addInv(key, take);
        loot[key] = take;
      }
    });
    v.hostileUntil = performance.now() + 90000;
    natives.forEach(function (x) {
      if (x.villageId === v.id && x.stage === 'adult') x.state = 'hostile';
    });
    if (typeof persist === 'function') persist();
    return { ok: true, loot: loot };
  }

  function hireNative(n) {
    if (n.stage !== 'adult') return { ok: false, reason: 'child' };
    const v = villageById(n.villageId);
    if (v && performance.now() < v.hostileUntil) return { ok: false, reason: 'hostile' };
    const k = keeperEnsure();
    const need = v ? v.need : { bait: 3, fish: 2 };
    const paid = payNeed(need);
    if (!paid && v) {
      return { ok: false, reason: 'need', need: need };
    }
    if (!paid && !v) {
      if (!takeInv('bait', 3)) return { ok: false, reason: 'need', need: { bait: 3 } };
    }
    if (v && paid) v.stock[paid] = (v.stock[paid] || 0) + (need[paid] || 1);
    n.state = 'hired';
    const dur = (k.hireDurationSec || 50) * (0.8 + n.stats.stamina * 0.04);
    n.hiredUntil = performance.now() + dur * 1000;
    dressNative(n, Math.max(1, v ? v.tier : 1));
    if (typeof persist === 'function') persist();
    return { ok: true, paid: paid || 'bait', until: n.hiredUntil, sec: Math.round(dur), who: describeNative(n) };
  }

  function encourageBond() {
    const near = natives
      .filter(function (n) {
        return n.g && Math.hypot(n.g.position.x, n.g.position.z) < 22 && n.stage === 'adult';
      })
      .slice(0, 8);
    let male = near.find(function (n) {
      return n.gender === 'm';
    });
    let female = near.find(function (n) {
      return n.gender === 'f';
    });
    if (!male || !female) {
      // also try same village members
      const n0 = nearestNative();
      if (!n0 || !n0.villageId) return { ok: false, reason: 'pair' };
      const mem = natives.filter(function (n) {
        return n.villageId === n0.villageId && n.stage === 'adult';
      });
      male = mem.find(function (n) {
        return n.gender === 'm';
      });
      female = mem.find(function (n) {
        return n.gender === 'f';
      });
    }
    if (!male || !female) return { ok: false, reason: 'pair' };
    male.bond = (male.bond || 0) + 12 + male.stats.social;
    female.bond = (female.bond || 0) + 12 + female.stats.social;
    const r = tryConceive(male, female);
    return r || { ok: false, reason: 'bonding', bond: Math.max(male.bond, female.bond), pair: [male.name, female.name] };
  }

  function describeNative(n) {
    const st = ru() ? STAT_RU : STAT_EN;
    return {
      id: n.id,
      name: n.name,
      gender: n.gender,
      stage: n.stage,
      persona: ru() ? n.personaRef.ru : n.personaRef.en,
      manner: ru() ? n.manner.ru : n.manner.en,
      strengths: n.strengths.map(function (s) {
        return st[s];
      }),
      weaknesses: n.weaknesses.map(function (s) {
        return st[s];
      }),
      role: n.role,
      loner: !!n.loner,
      migrant: !!n.migrant,
      stats: n.stats,
      bond: n.bond || 0,
      health: n.health,
    };
  }

  function interactPrompt() {
    const n = nearestNative();
    if (!n) return null;
    const v = villageById(n.villageId);
    return Object.assign(describeNative(n), {
      village: v ? (ru() ? v.ru : v.en) : n.loner ? L('Одинокий стан', 'Loner camp') : '',
      hostile: v ? performance.now() < v.hostileUntil : n.state === 'hostile',
      need: v ? v.need : { bait: 3 },
      stock: v ? v.stock : null,
      tier: v ? v.tier : 0,
      canCare: n.stage === 'infant' || n.stage === 'child' || n.stage === 'teen',
      canBond: n.stage === 'adult',
    });
  }

  function tryInteract(mode) {
    if (mode === 'bond') return encourageBond();
    const n = nearestNative();
    if (!n) return { ok: false, reason: 'none' };
    if (mode === 'care') return careChild(n);
    if (mode === 'trade') return tradeWith(n);
    if (mode === 'raid') return raidVillage(n);
    if (mode === 'hire') return hireNative(n);
    return { ok: false, reason: 'mode' };
  }

  function animNativeGait(n, dt, spdMul) {
    const spd = (spdMul || 1) * (n.spd || 0.6);
    n.phase = (n.phase || 0) + dt * spd * 3.4;
    const swing = Math.sin(n.phase) * (0.42 + (n.stats && n.stats.stamina ? n.stats.stamina * 0.02 : 0));
    const bob = Math.abs(Math.sin(n.phase)) * 0.04 * (n.sc || 1);
    if (n.legs && n.legs[0]) n.legs[0].rotation.x = swing;
    if (n.legs && n.legs[1]) n.legs[1].rotation.x = -swing;
    if (n.arms && n.arms[0]) n.arms[0].rotation.x = -swing * (n.persona === 'warrior' ? 0.35 : 0.75);
    if (n.arms && n.arms[1]) n.arms[1].rotation.x = swing * (n.persona === 'warrior' ? 0.35 : 0.75);
    if (n.head) n.head.rotation.y = Math.sin(n.phase * 0.5) * 0.12;
    if (n.g) n.g.position.y = Hgt(n.g.position.x, n.g.position.z) + bob;
    if (n.prop && n.prop.visible && n.persona === 'builder') n.prop.rotation.z = 0.4 + Math.sin(n.phase) * 0.15;
  }

  function updNatives(dt) {
    const now = performance.now();
    const k = keeperEnsure();
    natives.forEach(function (n) {
      if (!n.g) return;

      // migration walk
      if (n.migrating && n.destX != null) {
        const dx = n.destX - n.g.position.x;
        const dz = n.destZ - n.g.position.z;
        const dist = Math.hypot(dx, dz) || 1;
        const step = dt * (1.2 + n.stats.stamina * 0.08);
        if (dist < 2) {
          n.migrating = false;
          n.homeX = n.destX;
          n.homeZ = n.destZ;
          if (n.targetVillage && !n.loner) {
            n.villageId = n.targetVillage;
            const v = villageById(n.villageId);
            if (v && v.members.indexOf(n.id) < 0) v.members.push(n.id);
            toast(n.name + (ru() ? ' вступил(а) в род' : ' joined a clan'));
          }
        } else {
          n.g.position.x += (dx / dist) * step;
          n.g.position.z += (dz / dist) * step;
          n.g.position.y = Hgt(n.g.position.x, n.g.position.z);
          n.g.rotation.y = Math.atan2(dx, dz);
          animNativeGait(n, dt, 1.3);
        }
        return;
      }

      // children aging / care decay
      if (n.stage !== 'adult') {
        n.ageSec += dt;
        n.careDue -= dt;
        if (n.careDue <= 0) {
          n.health -= dt * 2;
          if (n.health < 30 && Math.random() < 0.01) {
            // village caretaker auto-helps
            const carers = natives.filter(function (x) {
              return x.villageId === n.villageId && x.stage === 'adult' && (x.persona === 'caretaker' || x.strengths[0] === 'care');
            });
            if (carers.length) {
              const v = villageById(n.villageId);
              if (v && (v.stock.fish || 0) > 0) {
                v.stock.fish -= 1;
                n.health = Math.min(100, n.health + 25);
                n.careDue = k.childCareSec || 18;
              }
            }
          }
          if (n.health <= 0) {
            // remove neglected child
            if (n.g.parent) n.g.parent.remove(n.g);
            natives = natives.filter(function (x) {
              return x.id !== n.id;
            });
            toast((ru() ? 'Ребёнок потерян без ухода: ' : 'Child lost without care: ') + n.name);
            return;
          }
        }
        growCheck(n);
        // toddlers stay near home
        n.ang += dt * 0.4;
        const x = n.homeX + Math.cos(n.ang) * Math.min(2, n.rad);
        const z = n.homeZ + Math.sin(n.ang) * Math.min(2, n.rad);
        n.g.position.set(x, Hgt(x, z), z);
        return;
      }

      if (n.state === 'hired' && n.hiredUntil > now) {
        n.ang += dt * 0.9;
        const r = 6 + Math.sin(n.phase) * 1.5;
        const x = Math.cos(n.ang) * r;
        const z = Math.sin(n.ang) * r;
        n.g.position.set(x, Hgt(x, z), z);
        n.g.rotation.y = n.ang + Math.PI / 2;
        animNativeGait(n, dt, 1.2);
        n._acc = (n._acc || 0) + dt;
        if (n._acc > 2.2) {
          n._acc = 0;
          const picks = n.strengths[0] === 'gather' ? ['wood', 'fiber', 'fish', 'clay'] : ['wood', 'fiber', 'bait', 'fish', 'clay'];
          const res = picks[(Math.random() * picks.length) | 0];
          const amt = 1 + (n.stats.gather >= 7 ? 1 : 0);
          addInv(res, amt);
          toast((ru() ? 'Найм: ' : 'Hire: ') + res + '+' + amt);
        }
        return;
      }
      if (n.state === 'hired' && n.hiredUntil <= now) {
        n.state = 'villager';
        toast((ru() ? 'Найм окончен: ' : 'Hire ended: ') + n.name);
      }

      const v = villageById(n.villageId);
      if (n.state === 'hostile' && v && now > v.hostileUntil) n.state = 'villager';

      // natural bonding tick for village pairs
      if (k.fertilityEnabled && v && Math.random() < 0.002 * (n.stats.social / 10)) {
        const mate = natives.find(function (o) {
          return o.villageId === n.villageId && o.stage === 'adult' && o.gender !== n.gender && o.id !== n.id;
        });
        if (mate) {
          n.bond = (n.bond || 0) + 0.5 * n.stats.social;
          mate.bond = (mate.bond || 0) + 0.5 * mate.stats.social;
          if (n.bond >= (k.bondNeed || 40) && mate.bond >= (k.bondNeed || 40) * 0.8) tryConceive(n, mate);
        }
      }

      const spd = n.state === 'hostile' ? 1.4 : n.spd;
      n.ang += dt * (spd / Math.max(3, n.rad)) * (n.state === 'hostile' ? -1 : 1);
      const x = n.homeX + Math.cos(n.ang) * n.rad;
      const z = n.homeZ + Math.sin(n.ang) * n.rad;
      n.g.position.set(x, Hgt(x, z), z);
      n.g.rotation.y = n.ang + Math.PI / 2;
      animNativeGait(n, dt, spd);

      n._g = (n._g || 0) + dt * (0.7 + n.stats.gather * 0.08);
      if (n._g > 4 && n.state !== 'hostile' && v) {
        n._g = 0;
        const table = v.zone === 'marsh' ? ['fiber', 'clay', 'bait'] : v.zone === 'shore' ? ['fish', 'bait', 'shell'] : ['wood', 'fiber', 'bait'];
        const res = table[(Math.random() * table.length) | 0];
        const amt = 1 + (n.stats.gather >= 8 ? 1 : 0);
        v.stock[res] = (v.stock[res] || 0) + amt;
        n.xp += 1;
        progressNative(n, v);
      } else if (n._g > 4 && n.loner) {
        n._g = 0;
        // loners stash invisible — drip tiny world flavor only
        n.xp += 1;
        progressNative(n, null);
      }
    });
  }


  function spawnFishSchools() {
    fishSchools = [];
    function school(cx, cz, count, color) {
      const members = [];
      for (let i = 0; i < count; i++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 8, 6),
          new THREE.MeshLambertMaterial({ color: color, emissive: color, emissiveIntensity: 0.12 })
        );
        body.scale.set(1.8, 0.7, 0.9);
        g.add(body);
        const tail = new THREE.Mesh(
          new THREE.ConeGeometry(0.1, 0.2, 4),
          new THREE.MeshLambertMaterial({ color: color })
        );
        tail.rotation.z = Math.PI / 2;
        tail.position.x = -0.28;
        g.add(tail);
        const fin = new THREE.Mesh(
          new THREE.ConeGeometry(0.06, 0.12, 4),
          new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })
        );
        fin.position.y = 0.1;
        g.add(fin);
        nr(g);
        group.add(g);
        members.push({
          g: g,
          phase: Math.random() * 6,
          orbit: 8 + Math.random() * 22,
          ang: Math.random() * 6,
          spd: 0.55 + Math.random() * 0.55,
          depth: 0.35 + Math.random() * 0.45,
        });
      }
      fishSchools.push({ cx: cx, cz: cz, members: members });
    }
    school(0, 90, save && save.gfx === 'low' ? 6 : 12, 0x5aa8c8);
    school(12, 70, save && save.gfx === 'low' ? 4 : 8, 0x3a8aaa);
    school(300, 300, save && save.gfx === 'low' ? 5 : 10, 0x4a9a78);
  }

  function spawnCritters() {
    critters = [];
    const kinds = [
      { name: 'rabbit', color: 0xcfc0a8, scale: 0.55 },
      { name: 'fox', color: 0xc46a2a, scale: 0.7 },
      { name: 'squirrel', color: 0x8a5a32, scale: 0.4 },
    ];
    const n = save && save.gfx === 'low' ? 4 : 9;
    for (let i = 0; i < n; i++) {
      const kind = kinds[i % kinds.length];
      const g = new THREE.Group();
      const fur = new THREE.MeshLambertMaterial({ color: kind.color });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), fur);
      body.scale.set(1.3, 0.9, 1);
      body.position.y = 0.28;
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), fur);
      head.position.set(0.22, 0.38, 0);
      g.add(head);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 5), fur);
        ear.position.set(0.18, 0.52, s * 0.07);
        ear.userData.nvEar = true;
        g.add(ear);
      }
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), fur);
      tail.position.set(-0.28, 0.32, 0);
      tail.scale.set(0.8, 0.8, 1.4);
      tail.userData.nvTail = true;
      g.add(tail);
      nr(g);
      const ang = Math.random() * 6;
      const rad = 40 + Math.random() * 160;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      g.position.set(x, Hgt(x, z), z);
      g.scale.setScalar(kind.scale);
      group.add(g);
      critters.push({ g: g, kind: kind.name, ang: ang, rad: rad, spd: 0.25 + Math.random() * 0.35, phase: Math.random() * 6, homeX: x, homeZ: z });
    }
  }

  function updFishAndCritters(dt) {
    const t = performance.now() * 0.001;
    fishSchools.forEach(function (sch) {
      sch.members.forEach(function (f) {
        f.ang += dt * f.spd * 0.35;
        f.phase += dt * 6;
        const x = sch.cx + Math.cos(f.ang) * f.orbit + Math.sin(f.phase) * 0.4;
        const z = sch.cz + Math.sin(f.ang) * f.orbit * 0.75 + Math.cos(f.phase * 0.7) * 0.3;
        const y = Hgt(x, z) + f.depth + Math.sin(f.phase) * 0.08;
        f.g.position.set(x, y, z);
        f.g.rotation.y = f.ang + Math.PI / 2;
        f.g.rotation.z = Math.sin(f.phase) * 0.25;
        f.g.scale.y = 0.85 + Math.sin(f.phase * 2) * 0.08;
      });
    });
    critters.forEach(function (c) {
      c.ang += dt * c.spd * 0.15;
      c.phase += dt * (c.kind === 'squirrel' ? 7 : 5);
      const hopR = c.kind === 'rabbit' ? 6 : c.kind === 'fox' ? 12 : 8;
      const x = c.homeX + Math.cos(c.ang) * hopR;
      const z = c.homeZ + Math.sin(c.ang) * hopR;
      c.g.position.set(x, Hgt(x, z), z);
      c.g.rotation.y = c.ang + Math.PI / 2;
      const hop = Math.max(0, Math.sin(c.phase)) * (c.kind === 'rabbit' ? 0.18 : 0.08);
      c.g.position.y += hop;
      c.g.traverse(function (o) {
        if (o.userData.nvEar) o.rotation.z = Math.sin(c.phase * 1.3) * 0.2;
        if (o.userData.nvTail) o.rotation.y = Math.sin(c.phase * 2) * 0.5;
      });
    });
  }

  function build(world) {
    clear();
    const keeper = keeperEnsure();
    if (!keeper.enabled) return;
    if (typeof M === 'undefined' || !M || M.id !== 'moontrail') return;
    group = new THREE.Group();
    group.name = 'moontrailLiving';

    group.add(makeWater(0, 90, 78, 68, 0x2f6f9a, 0.7));
    group.add(makeFoam(0, 90, 80));
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      group.add(makeWater(-30 + t * 40, -200 + t * 260, 10 + t * 6, 7, 0x3a7aaa, 0.55));
    }
    group.add(makeWater(300, 300, 55, 48, 0x4a7a68, 0.55));
    group.add(makeFoam(300, 300, 56));

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = 40 + Math.random() * 30;
      group.add(makeAquaNode(i % 3 === 0 ? 'fish' : i % 3 === 1 ? 'shell' : 'reed', Math.cos(a) * r, 90 + Math.sin(a) * r * 0.65));
    }
    for (let i = 0; i < 8; i++) {
      group.add(makeAquaNode(i % 2 ? 'clay' : 'reed', 280 + Math.random() * 40, 280 + Math.random() * 40));
    }

    // swimming fish schools (lake + marsh)
    spawnFishSchools();
    spawnCritters();

    if (keeper.nativesEnabled) {
      spawnNatives(keeper);
      scheduleMigrant(true);
    }
    scheduleNextEvent(true);
    world.add(group);
    try {
      window.__moontrailLiving = { water: waterMeshes.length, aqua: aquaNodes.length, natives: natives.length, villages: villages.length, fish: fishSchools.reduce(function(s,x){return s+x.members.length;},0), critters: critters.length };
    } catch (e) {}
  }

  function upd(dt) {
    const k = keeperEnsure();
    if (!k.enabled || !group) return;
    const t = performance.now() * 0.001;
    waterMeshes.forEach(function (m) {
      m.position.y = m.userData.baseY + Math.sin(t * 1.2 + m.userData.phase) * 0.06;
      if (m.material) m.material.opacity = 0.62 + Math.sin(t * 0.9 + m.userData.phase) * 0.08;
    });
    foamRings.forEach(function (m) {
      m.scale.setScalar(1 + Math.sin(t * 0.8 + m.userData.phase) * 0.03);
      m.material.opacity = 0.15 + Math.sin(t * 1.1 + m.userData.phase) * 0.08;
    });
    aquaNodes.forEach(function (n) {
      if (!n.g || !n.g.visible) return;
      if (n.kind === 'fish') {
        n.g.position.y = Hgt(n.x, n.z) + 0.45 + Math.sin(t * 2 + n.g.userData.phase) * 0.12;
        n.g.rotation.y += dt * 1.2;
      } else if (n.kind === 'reed') n.g.rotation.z = Math.sin(t * 1.5 + n.g.userData.phase) * 0.08;
    });
    if (eventMarker) {
      eventMarker.children.forEach(function (c) {
        if (c.userData.evtBeam) c.material.opacity = 0.45 + Math.sin(t * 3) * 0.3;
        if (c.userData.evtRing) c.rotation.z += dt * 1.5;
      });
      if (eventState && performance.now() > eventState.until) {
        if (eventMarker.parent) eventMarker.parent.remove(eventMarker);
        eventMarker = null;
        eventState = null;
        scheduleNextEvent(false);
      }
    }
    if (k.eventsEnabled) {
      eventTimer -= dt;
      if (eventTimer <= 0) {
        spawnEvent();
        scheduleNextEvent(false);
      }
    }
    if (k.nativesEnabled && k.migrantsEnabled) {
      migrantTimer -= dt;
      if (migrantTimer <= 0) {
        spawnMigrants();
        scheduleMigrant(false);
      }
    }
    updFishAndCritters(dt);
    if (k.nativesEnabled) updNatives(dt);
    villages.forEach(function (v) {
      if (!v.visual) return;
      v.visual.traverse(function (c) {
        if (c.userData.nvFlame) {
          c.scale.y = 0.85 + Math.sin(t * 8) * 0.2;
          c.rotation.y += dt * 2;
        }
      });
    });
  }

  function summary() {
    const k = keeperEnsure();
    return {
      keeper: k,
      water: waterMeshes.length,
      aqua: aquaNodes.filter(function (n) {
        return n.left > 0;
      }).length,
      natives: natives.length,
      adults: natives.filter(function (n) {
        return n.stage === 'adult';
      }).length,
      children: natives.filter(function (n) {
        return n.stage !== 'adult';
      }).length,
      migrants: natives.filter(function (n) {
        return n.migrant;
      }).length,
      loners: natives.filter(function (n) {
        return n.loner;
      }).length,
      villages: villages.map(function (v) {
        return { id: v.id, tier: v.tier, stock: v.stock, members: v.members.length, hostile: performance.now() < v.hostileUntil };
      }),
      event: eventState
        ? { id: eventState.def.id, name: ru() ? eventState.def.ru : eventState.def.en, rating: eventState.rating, x: eventState.x, z: eventState.z }
        : null,
      nextEventIn: Math.max(0, eventTimer),
      nextMigrantIn: Math.max(0, migrantTimer),
      prompt: interactPrompt(),
      roster: natives.slice(0, 24).map(describeNative),
    };
  }

  function debugPullNative() {
    const n = natives.find(function (x) {
      return x.stage === 'adult';
    }) || natives[0];
    if (!n || !n.g) return false;
    n.homeX = 8;
    n.homeZ = 8;
    n.rad = 3;
    n.migrating = false;
    n.g.position.set(8, Hgt(8, 8), 8);
    return true;
  }

  function debugPullPair() {
    const m = natives.find(function (x) {
      return x.stage === 'adult' && x.gender === 'm';
    });
    const f = natives.find(function (x) {
      return x.stage === 'adult' && x.gender === 'f';
    });
    if (!m || !f) return false;
    [m, f].forEach(function (n, i) {
      n.homeX = 6 + i * 3;
      n.homeZ = 8;
      n.rad = 2;
      n.migrating = false;
      n.villageId = n.villageId || villages[0].id;
      if (villages[0].members.indexOf(n.id) < 0) villages[0].members.push(n.id);
      n.loner = false;
      n.g.position.set(n.homeX, Hgt(n.homeX, n.homeZ), n.homeZ);
      n.bond = (keeperEnsure().bondNeed || 40) - 5;
    });
    return true;
  }

  root.MoontrailLiving = {
    EVENT_DEFS: EVENT_DEFS,
    PERSONAS: PERSONAS,
    build: build,
    clear: clear,
    upd: upd,
    keeperEnsure: keeperEnsure,
    claimEvent: claimEvent,
    tryGatherAqua: tryGatherAqua,
    tryInteract: tryInteract,
    interactPrompt: interactPrompt,
    forceEvent: forceEvent,
    spawnMigrants: spawnMigrants,
    careChild: careChild,
    encourageBond: encourageBond,
    summary: summary,
    spawnEvent: spawnEvent,
    debugPullNative: debugPullNative,
    debugPullPair: debugPullPair,
    describeNative: describeNative,
  };
})(typeof window !== 'undefined' ? window : globalThis);
