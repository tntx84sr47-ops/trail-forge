/**
 * Moontrail Living World — animated water, aquatic gather, timed events,
 * naked-start natives who form villages (trade / raid / hire).
 */
(function (root) {
  let waterMeshes = [];
  let foamRings = [];
  let aquaNodes = [];
  let eventMarker = null;
  let natives = [];
  let villages = [];
  let group = null;
  let eventState = null;
  let eventTimer = 0;
  let hireJobs = [];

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
      if (k.enabledEvents[e] === undefined) k.enabledEvents[e] = d.enabledEvents[e];
    });
    k.dropRating = Math.max(1, Math.min(5, k.dropRating | 0 || 2));
    return k;
  }

  function addInv(res, n) {
    if (!n) return;
    if (window.Trailstead) {
      const h = Trailstead.ensure();
      if (!h.inv) h.inv = {};
      h.inv[res] = (h.inv[res] || 0) + n;
    } else if (typeof save !== 'undefined') {
      if (!save.pocket) save.pocket = {};
      save.pocket[res] = (save.pocket[res] || 0) + n;
    }
  }

  function takeInv(res, n) {
    if (window.Trailstead) {
      const h = Trailstead.ensure();
      if ((h.inv[res] || 0) < n) return false;
      h.inv[res] -= n;
      return true;
    }
    return false;
  }

  function hasInv(need) {
    if (!window.Trailstead) return false;
    const h = Trailstead.ensure();
    return Object.keys(need).every(function (k) {
      return (h.inv[k] || 0) >= need[k];
    });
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
    eventState = null;
    hireJobs = [];
  }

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
    m.userData.water = true;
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
    m.userData.foam = true;
    m.userData.phase = Math.random() * 6;
    foamRings.push(m);
    return nr(m);
  }

  function makeAquaNode(kind, x, z) {
    const g = new THREE.Group();
    let mesh;
    if (kind === 'fish') {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 8, 6),
        new THREE.MeshLambertMaterial({ color: 0x6ab0c8, emissive: 0x123040 })
      );
      mesh.scale.set(1.6, 0.6, 0.9);
    } else if (kind === 'reed') {
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.06, 1.4, 5),
        new THREE.MeshLambertMaterial({ color: 0x6a8a40 })
      );
      mesh.position.y = 0.5;
    } else if (kind === 'clay') {
      mesh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.35),
        new THREE.MeshLambertMaterial({ color: 0xa87848 })
      );
    } else {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 8, 6),
        new THREE.MeshLambertMaterial({ color: 0xe8d8c0, emissive: 0x332210 })
      );
    }
    g.add(mesh);
    const y = Hgt(x, z) + (kind === 'reed' ? 0.1 : 0.55);
    g.position.set(x, y, z);
    g.userData.aqua = kind;
    g.userData.phase = Math.random() * 6;
    aquaNodes.push({ g: g, kind: kind, x: x, z: z, left: 2 + ((Math.random() * 2) | 0) });
    return nr(g);
  }

  function makeNakedNative(scale) {
    const sc = scale || 1;
    const g = new THREE.Group();
    const skinC = 0xd4a070;
    const skin = new THREE.MeshLambertMaterial({ color: skinC });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * sc, 0.16 * sc, 0.48 * sc, 8), skin);
    torso.position.y = 1.05 * sc;
    g.add(torso);
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * sc, 0.14 * sc, 0.22 * sc, 8), skin);
    hips.position.y = 0.7 * sc;
    g.add(hips);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16 * sc, 10, 8), skin);
    head.position.y = 1.45 * sc;
    g.add(head);
    const arms = [];
    const legs = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * sc, 0.045 * sc, 0.45 * sc, 6), skin);
      arm.position.set(s * 0.22 * sc, 1.05 * sc, 0);
      g.add(arm);
      arms.push(arm);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * sc, 0.045 * sc, 0.55 * sc, 6), skin);
      leg.position.set(s * 0.08 * sc, 0.35 * sc, 0);
      g.add(leg);
      legs.push(leg);
    }
    // loincloth appears when clothed
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.28 * sc, 0.18 * sc, 0.12 * sc),
      new THREE.MeshLambertMaterial({ color: 0x6a4a2a })
    );
    cloth.position.y = 0.72 * sc;
    cloth.visible = false;
    g.add(cloth);
    const wrap = new THREE.Mesh(
      new THREE.BoxGeometry(0.34 * sc, 0.28 * sc, 0.22 * sc),
      new THREE.MeshLambertMaterial({ color: 0x5a6a40 })
    );
    wrap.position.y = 1.05 * sc;
    wrap.visible = false;
    g.add(wrap);
    return { g: nr(g), arms: arms, legs: legs, cloth: cloth, wrap: wrap, sc: sc };
  }

  function dressNative(n, tier) {
    if (!n.cloth) return;
    n.cloth.visible = tier >= 1;
    if (n.wrap) n.wrap.visible = tier >= 2;
  }

  function buildHut(vx, vz, tier) {
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x6a5238 });
    if (tier >= 1) {
      const fire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.55, 0.2, 8),
        new THREE.MeshLambertMaterial({ color: 0x5a5850 })
      );
      fire.position.set(1.5, 0.1, 0.8);
      g.add(fire);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.25, 0.6, 5),
        new THREE.MeshLambertMaterial({ color: 0xff8a2a, emissive: 0xaa3300 })
      );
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

  function spawnNatives(keeper) {
    natives = [];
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
        const parts = makeNakedNative(0.92 + Math.random() * 0.12);
        const ang = Math.random() * Math.PI * 2;
        const rad = 2.5 + Math.random() * 3.5;
        const n = {
          id: v.id + '_' + i,
          villageId: v.id,
          g: parts.g,
          arms: parts.arms,
          legs: parts.legs,
          cloth: parts.cloth,
          wrap: parts.wrap,
          sc: parts.sc,
          state: keeper.nativesStartNaked ? 'naked' : 'gatherer',
          xp: 0,
          ang: ang,
          rad: rad,
          spd: 0.55 + Math.random() * 0.35,
          phase: Math.random() * 6,
          homeX: v.x,
          homeZ: v.z,
          bag: {},
          hiredUntil: 0,
          hireTarget: null,
        };
        if (!keeper.nativesStartNaked) {
          n.state = 'gatherer';
          dressNative(n, 1);
        }
        group.add(n.g);
        natives.push(n);
        v.members.push(n.id);
      }
    });
  }

  function build(world) {
    clear();
    const keeper = keeperEnsure();
    if (!keeper.enabled) return;
    if (typeof M === 'undefined' || !M || M.id !== 'moontrail') return;
    group = new THREE.Group();
    group.name = 'moontrailLiving';

    // Mirror Lake water + foam
    group.add(makeWater(0, 90, 78, 68, 0x2f6f9a, 0.7));
    group.add(makeFoam(0, 90, 80));
    // river ribbon samples
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const x = -30 + t * 40;
      const z = -200 + t * 260;
      group.add(makeWater(x, z, 10 + t * 6, 7, 0x3a7aaa, 0.55));
    }
    // marsh pools
    group.add(makeWater(300, 300, 55, 48, 0x4a7a68, 0.55));
    group.add(makeFoam(300, 300, 56));

    // aquatic nodes
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = 40 + Math.random() * 30;
      group.add(makeAquaNode(i % 3 === 0 ? 'fish' : i % 3 === 1 ? 'shell' : 'reed', Math.cos(a) * r, 90 + Math.sin(a) * r * 0.65));
    }
    for (let i = 0; i < 8; i++) {
      group.add(makeAquaNode(i % 2 ? 'clay' : 'reed', 280 + Math.random() * 40, 280 + Math.random() * 40));
    }

    if (keeper.nativesEnabled) spawnNatives(keeper);

    world.add(group);
    scheduleNextEvent(true);
    try {
      window.__moontrailLiving = { water: waterMeshes.length, aqua: aquaNodes.length, natives: natives.length, villages: villages.length };
    } catch (e) {}
  }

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
    const jitter = 18;
    const x = pos[0] + (Math.random() - 0.5) * jitter;
    const z = pos[1] + (Math.random() - 0.5) * jitter;
    if (eventMarker && eventMarker.parent) eventMarker.parent.remove(eventMarker);
    const g = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.5, 6, 8),
      new THREE.MeshLambertMaterial({ color: 0xe8c56a, emissive: 0xaa7722, transparent: true, opacity: 0.75 })
    );
    beam.position.y = 3;
    beam.userData.evtBeam = true;
    g.add(beam);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.08, 8, 24),
      new THREE.MeshLambertMaterial({ color: 0xffe0a0, emissive: 0x886622 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.3;
    ring.userData.evtRing = true;
    g.add(ring);
    g.position.set(x, Hgt(x, z), z);
    if (group) group.add(nr(g));
    eventMarker = g;
    eventState = {
      def: def,
      x: x,
      z: z,
      rating: Math.max(def.rating, k.dropRating | 0),
      until: performance.now() + 45000,
      claimed: false,
    };
    toast((ru() ? 'Событие: ' : 'Event: ') + (ru() ? def.ru : def.en));
    if (typeof mmoLog === 'function') mmoLog((ru() ? def.ru : def.en), 'loot');
  }

  function claimEvent() {
    if (!eventState || eventState.claimed) return null;
    const dist = Math.hypot(eventState.x, eventState.z);
    // player is at origin looking out — approximate with look dir if available
    let px = 0,
      pz = 0;
    if (typeof yaw !== 'undefined') {
      px = Math.sin(yaw) * 8;
      pz = Math.cos(yaw) * 8;
    }
    const dLook = Math.hypot(eventState.x - px, eventState.z - pz);
    const dTower = Math.hypot(eventState.x, eventState.z);
    if (dLook > 36 && dTower > 42) {
      return { ok: false, reason: 'far' };
    }
    const def = eventState.def;
    const rating = eventState.rating;
    const got = {};
    Object.keys(def.loot).forEach(function (k) {
      const n = rollRange(def.loot[k], rating);
      if (n > 0) {
        got[k] = n;
        addInv(k, n);
      }
    });
    if (def.science && window.TrailScience) {
      const s = TrailScience.ensure();
      if (def.science.shard && Math.random() < def.science.shard * (rating / 3)) s.currencies.trace_shard += 1 + ((rating / 2) | 0);
      if (def.science.page && Math.random() < def.science.page * (rating / 3)) s.currencies.trace_page += 1;
      if (def.science.tome && Math.random() < def.science.tome * (rating / 4)) s.currencies.trace_tome += 1;
      if (typeof persist === 'function') persist();
    }
    eventState.claimed = true;
    if (eventMarker && eventMarker.parent) eventMarker.parent.remove(eventMarker);
    eventMarker = null;
    eventState = null;
    scheduleNextEvent(false);
    if (typeof persist === 'function') persist();
    return { ok: true, got: got, name: ru() ? def.ru : def.en };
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

  function villageById(id) {
    return villages.find(function (v) {
      return v.id === id;
    });
  }

  function tradeWith(n) {
    const v = villageById(n.villageId);
    if (!v) return { ok: false };
    if (performance.now() < v.hostileUntil) return { ok: false, reason: 'hostile' };
    // player pays 2 scrap OR 3 bait OR 2 fish → gets mixed goods
    let paid = null;
    if (takeInv('scrap', 2)) paid = 'scrap';
    else if (takeInv('fish', 2)) paid = 'fish';
    else if (takeInv('bait', 3)) paid = 'bait';
    else return { ok: false, reason: 'need' };
    const give = [
      ['wood', 3 + ((Math.random() * 3) | 0)],
      ['fiber', 2 + ((Math.random() * 3) | 0)],
      ['hide', Math.random() < 0.5 ? 1 : 0],
    ];
    const got = {};
    give.forEach(function (p) {
      if (p[1] > 0) {
        addInv(p[0], p[1]);
        got[p[0]] = p[1];
        v.stock[p[0]] = Math.max(0, (v.stock[p[0]] || 0) - Math.min(1, p[1]));
      }
    });
    v.stock[paid] = (v.stock[paid] || 0) + (paid === 'bait' ? 3 : 2);
    n.xp += 4;
    progressNative(n, v);
    if (typeof persist === 'function') persist();
    return { ok: true, paid: paid, got: got };
  }

  function raidVillage(n) {
    const v = villageById(n.villageId);
    if (!v) return { ok: false };
    const loot = {};
    Object.keys(v.stock).forEach(function (k) {
      const take = Math.ceil((v.stock[k] || 0) * 0.45);
      if (take > 0) {
        v.stock[k] -= take;
        addInv(k, take);
        loot[k] = take;
      }
    });
    v.hostileUntil = performance.now() + 90000;
    natives
      .filter(function (x) {
        return x.villageId === v.id;
      })
      .forEach(function (x) {
        x.state = 'hostile';
      });
    if (typeof persist === 'function') persist();
    return { ok: true, loot: loot };
  }

  function hireNative(n) {
    const v = villageById(n.villageId);
    if (!v) return { ok: false };
    if (performance.now() < v.hostileUntil) return { ok: false, reason: 'hostile' };
    const k = keeperEnsure();
    const need = v.need || { scrap: 3, bait: 4 };
    // pay first available need key
    let paid = null;
    const keys = Object.keys(need);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (takeInv(key, need[key])) {
        paid = key;
        v.stock[key] = (v.stock[key] || 0) + need[key];
        break;
      }
    }
    if (!paid) return { ok: false, reason: 'need', need: need };
    n.state = 'hired';
    n.hiredUntil = performance.now() + (k.hireDurationSec || 50) * 1000;
    n.hireTarget = { wood: true, fiber: true, fish: true, clay: true };
    hireJobs.push(n);
    dressNative(n, Math.max(1, v.tier));
    if (typeof persist === 'function') persist();
    return { ok: true, paid: paid, until: n.hiredUntil, sec: k.hireDurationSec || 50 };
  }

  function progressNative(n, v) {
    n.xp = (n.xp || 0) + 1;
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
      if (v && keeperEnsure().villageGrowth && v.tier < 3) {
        v.tier = Math.min(3, v.tier + 1);
        rebuildVillageVisual(v);
      }
    }
  }

  function updNatives(dt) {
    const now = performance.now();
    natives.forEach(function (n) {
      if (!n.g) return;
      const v = villageById(n.villageId);
      // hired: orbit near player (origin) and drip resources
      if (n.state === 'hired' && n.hiredUntil > now) {
        n.ang += dt * 0.9;
        const r = 6 + Math.sin(n.phase) * 1.5;
        const x = Math.cos(n.ang) * r;
        const z = Math.sin(n.ang) * r;
        n.g.position.set(x, Hgt(x, z), z);
        n.g.rotation.y = n.ang + Math.PI / 2;
        n.phase += dt * 4;
        const swing = Math.sin(n.phase) * 0.5;
        if (n.legs[0]) n.legs[0].rotation.x = swing;
        if (n.legs[1]) n.legs[1].rotation.x = -swing;
        // drip loot every ~2.5s
        n._acc = (n._acc || 0) + dt;
        if (n._acc > 2.5) {
          n._acc = 0;
          const picks = ['wood', 'fiber', 'fish', 'clay', 'bait'];
          const res = picks[(Math.random() * picks.length) | 0];
          addInv(res, 1);
          toast((ru() ? 'Найм: ' : 'Hire: ') + res + '+1');
        }
        return;
      }
      if (n.state === 'hired' && n.hiredUntil <= now) {
        n.state = 'villager';
        toast(ru() ? 'Найм окончен' : 'Hire ended');
      }
      if (n.state === 'hostile' && v && now > v.hostileUntil) n.state = 'villager';

      // roam around village
      const spd = n.state === 'hostile' ? 1.4 : n.spd;
      n.ang += dt * (spd / Math.max(3, n.rad)) * (n.state === 'hostile' ? -1 : 1);
      const x = n.homeX + Math.cos(n.ang) * n.rad;
      const z = n.homeZ + Math.sin(n.ang) * n.rad;
      n.g.position.set(x, Hgt(x, z), z);
      n.g.rotation.y = n.ang + Math.PI / 2;
      n.phase += dt * spd * 3;
      const swing = Math.sin(n.phase) * 0.45;
      if (n.legs[0]) n.legs[0].rotation.x = swing;
      if (n.legs[1]) n.legs[1].rotation.x = -swing;
      if (n.arms[0]) n.arms[0].rotation.x = -swing * 0.6;
      if (n.arms[1]) n.arms[1].rotation.x = swing * 0.6;

      // passive gather into village stock
      n._g = (n._g || 0) + dt;
      if (n._g > 4 && n.state !== 'hostile' && v) {
        n._g = 0;
        const table = v.zone === 'marsh' ? ['fiber', 'clay', 'bait'] : v.zone === 'shore' ? ['fish', 'bait', 'shell'] : ['wood', 'fiber', 'bait'];
        const res = table[(Math.random() * table.length) | 0];
        v.stock[res] = (v.stock[res] || 0) + 1;
        n.xp += 1;
        progressNative(n, v);
      }
    });
  }

  function upd(dt) {
    const k = keeperEnsure();
    if (!k.enabled || !group) return;
    const t = performance.now() * 0.001;
    waterMeshes.forEach(function (m) {
      m.position.y = m.userData.baseY + Math.sin(t * 1.2 + m.userData.phase) * 0.06;
      m.rotation.z = Math.sin(t * 0.4 + m.userData.phase) * 0.01;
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
      } else if (n.kind === 'reed') {
        n.g.rotation.z = Math.sin(t * 1.5 + n.g.userData.phase) * 0.08;
      }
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
    if (k.nativesEnabled) updNatives(dt);
    // flame flicker on village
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

  function tryInteract(mode) {
    const n = nearestNative();
    if (!n) return { ok: false, reason: 'none' };
    if (mode === 'trade') return tradeWith(n);
    if (mode === 'raid') return raidVillage(n);
    if (mode === 'hire') return hireNative(n);
    return { ok: false, reason: 'mode' };
  }

  function interactPrompt() {
    const n = nearestNative();
    if (!n) return null;
    const v = villageById(n.villageId);
    return {
      native: n.id,
      state: n.state,
      village: v ? (ru() ? v.ru : v.en) : '',
      hostile: v ? performance.now() < v.hostileUntil : false,
      need: v ? v.need : null,
      stock: v ? v.stock : null,
      tier: v ? v.tier : 0,
    };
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
      villages: villages.map(function (v) {
        return { id: v.id, tier: v.tier, stock: v.stock, members: v.members.length, hostile: performance.now() < v.hostileUntil };
      }),
      event: eventState
        ? { id: eventState.def.id, name: ru() ? eventState.def.ru : eventState.def.en, rating: eventState.rating, x: eventState.x, z: eventState.z }
        : null,
      nextEventIn: Math.max(0, eventTimer),
      prompt: interactPrompt(),
    };
  }

  // Force event for tests / keeper
  function forceEvent(id, nearPlayer) {
    const k = keeperEnsure();
    const def = EVENT_DEFS.find(function (e) {
      return e.id === id;
    }) || EVENT_DEFS[0];
    eventTimer = 0;
    spawnEvent();
    if (eventState) {
      eventState.def = def;
      eventState.rating = Math.max(def.rating, k.dropRating | 0);
      if (nearPlayer) {
        eventState.x = 6;
        eventState.z = 10;
        if (eventMarker) {
          eventMarker.position.set(6, Hgt(6, 10), 10);
        }
      } else {
        const pos = ZONE_POS[def.zone] || [8, 70];
        eventState.x = pos[0];
        eventState.z = pos[1];
        if (eventMarker) eventMarker.position.set(pos[0], Hgt(pos[0], pos[1]), pos[1]);
      }
    }
    return summary().event;
  }

  function debugPullNative() {
    const n = natives[0];
    if (!n || !n.g) return false;
    n.homeX = 8;
    n.homeZ = 8;
    n.rad = 3;
    n.g.position.set(8, Hgt(8, 8), 8);
    return true;
  }

  root.MoontrailLiving = {
    EVENT_DEFS: EVENT_DEFS,
    build: build,
    clear: clear,
    upd: upd,
    keeperEnsure: keeperEnsure,
    claimEvent: claimEvent,
    tryGatherAqua: tryGatherAqua,
    tryInteract: tryInteract,
    interactPrompt: interactPrompt,
    forceEvent: forceEvent,
    debugPullNative: debugPullNative,
    summary: summary,
    spawnEvent: spawnEvent,
  };
})(typeof window !== 'undefined' ? window : globalThis);
