/**
 * TrailFrontier — ArcheAge×Rust middle layer:
 * labor points, trade packs, farm beds, plot ward/upkeep.
 * See FRONTIER.md. Runtime inlined into index.html.
 */
(function (root) {
  const LABOR_MAX = 500;
  const LABOR_REGEN = 1.15; // per second while under max
  const MAX_BEDS = 6;

  const CROPS = {
    fiber_row: {
      id: 'fiber_row', ru: 'Ряд волокна', en: 'Fiber row',
      seed: { fiber: 4 }, growSec: 45, yield: { fiber: [6, 10] }, laborPlant: 12, laborHarvest: 10, color: '#6a8a40',
    },
    bait_patch: {
      id: 'bait_patch', ru: 'Приманочная грядка', en: 'Bait patch',
      seed: { bait: 2, water: 2 }, growSec: 55, yield: { bait: [3, 6], fiber: [1, 2] }, laborPlant: 14, laborHarvest: 12, color: '#8a6a38',
    },
    meat_smoke: {
      id: 'meat_smoke', ru: 'Коптильня-грядка', en: 'Smoke rack',
      seed: { meat: 2, wood: 3 }, growSec: 70, yield: { meat: [3, 5], bait: [1, 2] }, laborPlant: 16, laborHarvest: 14, color: '#a05030',
    },
    herb_moon: {
      id: 'herb_moon', ru: 'Лунные травы', en: 'Moon herbs',
      seed: { fiber: 3, resin: 1, water: 2 }, growSec: 90, yield: { resin: [2, 4], fiber: [2, 4] }, laborPlant: 18, laborHarvest: 16, color: '#7ab0a0',
    },
  };

  const PACKS = {
    lodge_crate: {
      id: 'lodge_crate', ru: 'Тюк к домику егерей', en: 'Lodge crate',
      need: { wood: 20, hide: 4, fiber: 8 }, labor: 40, dest: 'lodge',
      pay: { coins: 45, shard: 3, meat: 0 }, risk: 0.12, horseBonus: 1.25,
    },
    shore_barrel: {
      id: 'shore_barrel', ru: 'Бочка на берег', en: 'Shore barrel',
      need: { fish: 6, clay: 4, water: 4 }, labor: 35, dest: 'shore',
      pay: { coins: 40, shard: 2, pageChance: 0.08 }, risk: 0.1, horseBonus: 1.2,
    },
    gorge_iron: {
      id: 'gorge_iron', ru: 'Железный тюк в ущелье', en: 'Gorge iron pack',
      need: { scrap: 25, stone: 15, resin: 4 }, labor: 55, dest: 'gorge',
      pay: { coins: 80, shard: 5, pageChance: 0.18 }, risk: 0.22, horseBonus: 1.35,
    },
    ruins_relic: {
      id: 'ruins_relic', ru: 'Реликвия в руины', en: 'Ruins relic pack',
      need: { scrap: 15, hide: 6, bone: 4, resin: 6 }, labor: 60, dest: 'stagcrown',
      pay: { coins: 95, shard: 4, pageChance: 0.25, tomeChance: 0.04 }, risk: 0.18, horseBonus: 1.3,
    },
  };

  const DEST = {
    lodge: { x: -20, z: -40, ru: 'Домик егерей', en: 'Ranger lodge' },
    shore: { x: 55, z: 55, ru: 'Берег озера', en: 'Lake shore' },
    gorge: { x: -280, z: 30, ru: 'Ущелье', en: 'Gorge' },
    stagcrown: { x: 260, z: -190, ru: 'Руины', en: 'Ruins' },
  };

  let bedSeq = 1;
  let packCarry = null; // active pack on player { def, started }

  function ru() {
    return typeof LANG !== 'undefined' && LANG === 'ru';
  }
  function L(a, b) {
    return ru() ? a : b;
  }
  function toast(msg, kind) {
    if (typeof hsToast === 'function') hsToast(msg);
    else if (typeof feed === 'function') feed(msg, kind || 'good');
  }
  function persistSafe() {
    if (typeof persist === 'function') persist();
  }
  function rnd(a, b) {
    return a + Math.random() * (b - a);
  }
  function rollRange(arr) {
    return Math.round(rnd(arr[0], arr[1]));
  }

  function blank() {
    return {
      labor: LABOR_MAX * 0.6,
      laborMax: LABOR_MAX,
      beds: [],
      ward: false,
      upkeepDue: 0,
      packsDelivered: 0,
      packsLost: 0,
      farmHarvests: 0,
      lastUpkeepDay: 0,
    };
  }

  function ensure() {
    if (!save.frontier || typeof save.frontier !== 'object') save.frontier = blank();
    const f = save.frontier;
    if (typeof f.labor !== 'number') f.labor = blank().labor;
    if (typeof f.laborMax !== 'number') f.laborMax = LABOR_MAX;
    if (!Array.isArray(f.beds)) f.beds = [];
    if (typeof f.ward !== 'boolean') f.ward = false;
    if (typeof f.upkeepDue !== 'number') f.upkeepDue = 0;
    ['packsDelivered', 'packsLost', 'farmHarvests', 'lastUpkeepDay'].forEach(function (k) {
      if (typeof f[k] !== 'number') f[k] = 0;
    });
    return f;
  }

  function hs() {
    if (window.Trailstead && Trailstead.ensure) return Trailstead.ensure();
    if (!save.homestead) save.homestead = { inv: {}, claimed: false, tier: 0, day: 1, stash: {}, built: [], items: [] };
    return save.homestead;
  }

  function inv() {
    const h = hs();
    if (!h.inv) h.inv = {};
    return h.inv;
  }

  function hasNeed(need) {
    const i = inv();
    return Object.keys(need).every(function (k) {
      return (i[k] || 0) >= need[k];
    });
  }

  function payNeed(need) {
    const i = inv();
    Object.keys(need).forEach(function (k) {
      i[k] = Math.max(0, (i[k] || 0) - need[k]);
    });
  }

  function addInv(k, n) {
    const i = inv();
    i[k] = Math.max(0, (i[k] || 0) + n);
  }

  function spendLabor(amt, why) {
    const f = ensure();
    amt = Math.max(0, amt || 0);
    if (f.labor < amt) return { ok: false, reason: 'labor', have: f.labor, need: amt };
    f.labor -= amt;
    persistSafe();
    renderHud();
    return { ok: true, spent: amt, why: why || '' };
  }

  function canSpend(amt) {
    return ensure().labor >= amt;
  }

  function plant(cropId) {
    const f = ensure();
    const h = hs();
    if (!h.claimed) return { ok: false, reason: 'claim' };
    const crop = CROPS[cropId];
    if (!crop) return { ok: false, reason: 'unknown' };
    if (f.beds.length >= MAX_BEDS) return { ok: false, reason: 'full' };
    if (!hasNeed(crop.seed)) return { ok: false, reason: 'resources' };
    const lab = spendLabor(crop.laborPlant, 'plant');
    if (!lab.ok) return lab;
    payNeed(crop.seed);
    const bed = {
      id: 'bed' + bedSeq++,
      crop: cropId,
      plantedAt: Date.now(),
      readyAt: Date.now() + crop.growSec * 1000,
      done: false,
    };
    f.beds.push(bed);
    toast(L('Посажено: ', 'Planted: ') + (ru() ? crop.ru : crop.en), 'good');
    persistSafe();
    renderPane();
    return { ok: true, bed: bed };
  }

  function harvest(bedId) {
    const f = ensure();
    const bed = f.beds.find(function (b) {
      return b.id === bedId;
    });
    if (!bed) return { ok: false, reason: 'missing' };
    if (Date.now() < bed.readyAt) return { ok: false, reason: 'growing', left: Math.ceil((bed.readyAt - Date.now()) / 1000) };
    const crop = CROPS[bed.crop];
    if (!crop) return { ok: false, reason: 'unknown' };
    const lab = spendLabor(crop.laborHarvest, 'harvest');
    if (!lab.ok) return lab;
    const got = {};
    Object.keys(crop.yield).forEach(function (k) {
      const n = rollRange(crop.yield[k]);
      got[k] = n;
      addInv(k, n);
    });
    f.beds = f.beds.filter(function (b) {
      return b.id !== bedId;
    });
    f.farmHarvests++;
    // husbandry light XP if horses module present
    try {
      if (window.TrailHorses && TrailHorses.ensure) {
        const hh = TrailHorses.ensure();
        hh.skills.husbandry = (hh.skills.husbandry || 0) + 3;
      }
    } catch (e) {}
    toast(L('Урожай: ', 'Harvest: ') + Object.keys(got).map(function (k) { return k + '+' + got[k]; }).join(', '), 'good');
    persistSafe();
    renderPane();
    if (typeof renderHomestead === 'function') renderHomestead();
    return { ok: true, got: got };
  }

  function craftPack(packId) {
    const f = ensure();
    const h = hs();
    if (!h.claimed) return { ok: false, reason: 'claim' };
    if (packCarry) return { ok: false, reason: 'carrying' };
    const p = PACKS[packId];
    if (!p) return { ok: false, reason: 'unknown' };
    if (!hasNeed(p.need)) return { ok: false, reason: 'resources' };
    const lab = spendLabor(p.labor, 'pack');
    if (!lab.ok) return lab;
    payNeed(p.need);
    packCarry = { def: packId, started: Date.now(), dest: p.dest };
    toast(L('Тюк собран — доставьте к: ', 'Pack ready — deliver to: ') + (ru() ? DEST[p.dest].ru : DEST[p.dest].en) + ' (T)', 'good');
    persistSafe();
    renderPane();
    renderHud();
    return { ok: true, pack: packCarry };
  }

  function dropPack(lost) {
    if (!packCarry) return;
    const id = packCarry.def;
    packCarry = null;
    if (lost) {
      ensure().packsLost++;
      toast(L('Тюк потерян в засаде!', 'Pack lost in an ambush!'), 'bad');
    }
    persistSafe();
    renderHud();
    renderPane();
    return id;
  }

  function carrying() {
    return packCarry;
  }

  function destDist(destId) {
    const d = DEST[destId];
    if (!d) return 1e9;
    // player at tower origin in hunt mode; if riding use mount approx via TrailHorses summary — else 0,0
    let px = 0;
    let pz = 0;
    try {
      if (window.TrailHorses && TrailHorses.isRiding && TrailHorses.isRiding()) {
        // horse mesh not exposed — use dest distance from origin still; delivery checks zone name too
      }
    } catch (e) {}
    return Math.hypot((d.x || 0) - px, (d.z || 0) - pz);
  }

  function nearDest(destId, radius) {
    radius = radius || 55;
    // Prefer zone name if available
    try {
      if (typeof zoneName === 'function') {
        const z = String(zoneName() || '').toLowerCase();
        const map = { lodge: 'lodge', shore: 'shore', gorge: 'gorge', stagcrown: 'stag|ruin' };
        const re = map[destId];
        if (re && new RegExp(re).test(z)) return true;
      }
    } catch (e) {}
    // Also allow if Moontrail and player forced near via debug or distance from origin to dest is "accepted" when G.running on moontrail
    // Practical: on moontrail maps, pressing T near enough in compass terms OR always allow if map is moontrail and dest matches current M zone list
    try {
      if (typeof M !== 'undefined' && M && M.id === 'moontrail') {
        // soft: if within radius of dest from origin (player tower), OR if living zones
        if (destDist(destId) <= radius) return true;
        // widen: delivery posts are "visited" when event/zone toast matches — fallback allow shore/lodge always if close-ish
        if (destId === 'lodge' || destId === 'shore') return destDist(destId) <= 90;
      }
    } catch (e) {}
    return destDist(destId) <= radius;
  }

  function horseAssist() {
    try {
      if (!window.TrailHorses) return false;
      const s = TrailHorses.summary();
      if (s.riding) return true;
      if (s.laborId) return true;
      return false;
    } catch (e) {
      return false;
    }
  }

  function deliver(opts) {
    opts = opts || {};
    if (!packCarry) {
      toast(L('Нет тюка для доставки', 'No pack to deliver'), 'bad');
      return { ok: false, reason: 'none' };
    }
    const p = PACKS[packCarry.def];
    if (!p) {
      packCarry = null;
      return { ok: false, reason: 'bad' };
    }
    // ArcheAge-style: horse on homestead labor can caravan from the UI
    const caravan = !!opts.caravan || (horseAssist() && opts.fromHomestead);
    if (!caravan && !nearDest(p.dest, 70) && !opts.force) {
      const d = DEST[p.dest];
      toast(L('Далеко от пункта: ', 'Too far from: ') + (ru() ? d.ru : d.en) + L(' — или отправьте караваном (конь в хозяйстве)', ' — or send a caravan (horse at labor)'), 'bad');
      return { ok: false, reason: 'far', dest: p.dest, dist: destDist(p.dest) };
    }
    // Ambush risk (Rust raid / AA bandit flavor)
    let risk = p.risk || 0.1;
    if (horseAssist()) risk *= 0.65;
    try {
      if (window.MoontrailLiving && MoontrailLiving.summary) {
        const villages = MoontrailLiving.summary().villages || [];
        if (villages.some(function (v) { return v.hostile; })) risk += 0.15;
      }
    } catch (e) {}
    if (Math.random() < risk) {
      dropPack(true);
      // small combat tax
      try {
        if (window.TrailGear && TrailGear.applyChargeDamage) TrailGear.applyChargeDamage(60);
      } catch (e) {}
      return { ok: false, reason: 'ambush' };
    }

    const bonus = horseAssist() ? p.horseBonus || 1.2 : 1;
    const coins = Math.round((p.pay.coins || 0) * bonus);
    const shards = Math.round((p.pay.shard || 0) * bonus);
    if (typeof save.coins === 'number') save.coins += coins;
    else save.coins = coins;
    try {
      if (window.TrailScience && TrailScience.ensure) {
        const sci = TrailScience.ensure();
        sci.currencies.trace_shard = (sci.currencies.trace_shard || 0) + shards;
        if (p.pay.pageChance && Math.random() < p.pay.pageChance * bonus) {
          sci.currencies.trace_page = (sci.currencies.trace_page || 0) + 1;
          toast(L('В награде — страница следа!', 'Reward includes a trace page!'), 'good');
        }
        if (p.pay.tomeChance && Math.random() < p.pay.tomeChance * bonus) {
          sci.currencies.trace_tome = (sci.currencies.trace_tome || 0) + 1;
          toast(L('Редкий том следа!', 'Rare trace tome!'), 'good');
        }
      }
    } catch (e) {}
    if (p.pay.meat) addInv('meat', p.pay.meat);

    ensure().packsDelivered++;
    const name = ru() ? p.ru : p.en;
    toast(L('Доставлено: ', 'Delivered: ') + name + ' · +' + coins + '₹ · ✦' + shards + (horseAssist() ? L(' (конный бонус)', ' (horse bonus)') : ''), 'good');
    packCarry = null;
    persistSafe();
    renderHud();
    renderPane();
    if (typeof renderHomestead === 'function') renderHomestead();
    return { ok: true, coins: coins, shards: shards };
  }

  function buildWard() {
    const f = ensure();
    const h = hs();
    if (!h.claimed) return { ok: false, reason: 'claim' };
    if (f.ward) return { ok: false, reason: 'exists' };
    const need = { wood: 30, scrap: 20, stone: 15 };
    if (!hasNeed(need)) return { ok: false, reason: 'resources' };
    const lab = spendLabor(50, 'ward');
    if (!lab.ok) return lab;
    payNeed(need);
    f.ward = true;
    f.upkeepDue = 0;
    f.lastUpkeepDay = h.day || 1;
    if (h.built.indexOf('ward') < 0) h.built.push('ward');
    toast(L('Оберег участка установлен (upkeep каждый день)', 'Plot ward raised (daily upkeep)'), 'good');
    persistSafe();
    renderPane();
    return { ok: true };
  }

  function payUpkeep(force) {
    const f = ensure();
    const h = hs();
    if (!f.ward) return { ok: false, reason: 'no_ward' };
    const day = h.day || 1;
    if (!force && f.lastUpkeepDay >= day) return { ok: true, skipped: true };
    const need = { wood: 8, scrap: 4 };
    if (!hasNeed(need)) {
      f.upkeepDue++;
      // decay stash
      if (f.upkeepDue >= 2 && h.stash) {
        Object.keys(h.stash).forEach(function (k) {
          h.stash[k] = Math.max(0, Math.floor((h.stash[k] || 0) * 0.85));
        });
        toast(L('Оберег голодает — склад теряет запасы', 'Ward starving — stash is decaying'), 'bad');
      } else {
        toast(L('Нет ресурсов на upkeep оберега', 'Cannot pay ward upkeep'), 'bad');
      }
      persistSafe();
      return { ok: false, reason: 'resources', due: f.upkeepDue };
    }
    payNeed(need);
    f.upkeepDue = 0;
    f.lastUpkeepDay = day;
    toast(L('Upkeep оберега оплачен', 'Ward upkeep paid'), 'good');
    persistSafe();
    renderPane();
    return { ok: true };
  }

  function tick(dt, ctx) {
    ctx = ctx || {};
    const f = ensure();
    // labor regen (ArcheAge-style)
    if (f.labor < f.laborMax) {
      let regen = LABOR_REGEN * (dt || 0.2);
      if (ctx.running) regen *= 0.75;
      // cabin bonus
      try {
        if (hs().built && hs().built.indexOf('cabin') >= 0) regen *= 1.15;
      } catch (e) {}
      f.labor = Math.min(f.laborMax, f.labor + regen);
    }
    // day upkeep check occasionally
    try {
      const day = hs().day || 1;
      if (f.ward && day > f.lastUpkeepDay && Math.random() < 0.02) payUpkeep(false);
    } catch (e) {}
    if (typeof frame === 'undefined' || frame % 15 === 0) renderHud();
  }

  function summary() {
    const f = ensure();
    const now = Date.now();
    return {
      labor: Math.round(f.labor),
      laborMax: f.laborMax,
      ward: f.ward,
      upkeepDue: f.upkeepDue,
      carrying: packCarry ? { def: packCarry.def, dest: packCarry.dest, name: ru() ? PACKS[packCarry.def].ru : PACKS[packCarry.def].en } : null,
      beds: f.beds.map(function (b) {
        const c = CROPS[b.crop];
        return {
          id: b.id,
          crop: b.crop,
          name: c ? (ru() ? c.ru : c.en) : b.crop,
          ready: now >= b.readyAt,
          leftSec: Math.max(0, Math.ceil((b.readyAt - now) / 1000)),
          color: c && c.color,
        };
      }),
      packsDelivered: f.packsDelivered,
      packsLost: f.packsLost,
      farmHarvests: f.farmHarvests,
      crops: Object.keys(CROPS).map(function (id) {
        const c = CROPS[id];
        return { id: id, ru: c.ru, en: c.en, seed: c.seed, growSec: c.growSec, laborPlant: c.laborPlant, laborHarvest: c.laborHarvest };
      }),
      packRecipes: Object.keys(PACKS).map(function (id) {
        const p = PACKS[id];
        return {
          id: id, ru: p.ru, en: p.en, need: p.need, labor: p.labor, dest: p.dest,
          destName: ru() ? DEST[p.dest].ru : DEST[p.dest].en,
          pay: p.pay, risk: p.risk,
        };
      }),
      dests: DEST,
    };
  }

  function renderHud() {
    const el = document.getElementById('frontierHud');
    if (!el) return;
    const s = summary();
    let html = '<div class="fv"><span>LT</span><i style="width:' + Math.round((s.labor / s.laborMax) * 100) + '%"></i><b>' + s.labor + '/' + s.laborMax + '</b></div>';
    if (s.carrying) {
      html += '<div class="fv pack"><span>📦</span><b>' + s.carrying.name + '</b></div>';
    }
    if (s.ward) html += '<div class="fv ward">' + L('Оберег', 'Ward') + (s.upkeepDue ? ' ⚠' + s.upkeepDue : ' ✓') + '</div>';
    el.innerHTML = html;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  }

  function renderPane() {
    const pane = document.getElementById('hsPaneFrontier');
    if (!pane) return;
    const s = summary();
    const i = inv();
    let html = '<p class="sci-intro">' + L(
      'Рубеж — мост ArcheAge×Rust: очки труда (LT), грядки, торговые тюки к POI и оберег участка с upkeep. Доставка: клавиша T на Moontrail.',
      'Frontier bridges ArcheAge×Rust: labor (LT), farm beds, trade packs to POIs, and a plot ward with upkeep. Deliver with T on Moontrail.'
    ) + '</p>';

    html += '<div class="gear-vitals-row">' +
      '<div class="sci-chip"><b>' + s.labor + '/' + s.laborMax + '</b><span>' + L('Труд LT', 'Labor LT') + '</span></div>' +
      '<div class="sci-chip"><b>' + s.beds.length + '/' + MAX_BEDS + '</b><span>' + L('Грядки', 'Beds') + '</span></div>' +
      '<div class="sci-chip"><b>' + s.packsDelivered + '</b><span>' + L('Доставки', 'Deliveries') + '</span></div>' +
      '<div class="sci-chip"><b>' + s.packsLost + '</b><span>' + L('Потери', 'Lost') + '</span></div>' +
      '<div class="sci-chip"><b>' + s.farmHarvests + '</b><span>' + L('Урожаи', 'Harvests') + '</span></div>' +
      '<div class="sci-chip"><b>' + (s.ward ? 'ON' : 'OFF') + '</b><span>' + L('Оберег', 'Ward') + '</span></div>' +
      '</div>';

    if (s.carrying) {
      html += '<div class="hs-banner" style="margin-bottom:12px"><h3>' + L('Несёте тюк', 'Carrying pack') + '</h3><p>' + esc(s.carrying.name) + ' → ' + esc(ru() ? DEST[s.carrying.dest].ru : DEST[s.carrying.dest].en) + ' · <kbd>T</kbd></p>' +
        '<button class="btn" type="button" id="frDeliver">' + L('Доставить', 'Deliver') + '</button> ' +
        '<button class="btn" type="button" id="frDrop">' + L('Бросить тюк', 'Drop pack') + '</button></div>';
    }

    // Farms
    html += '<h3 style="margin:8px 0;font:700 16px Oswald,sans-serif;color:#f3e6c0">' + L('Грядки', 'Farm beds') + '</h3>';
    html += '<div class="craft-list">';
    s.crops.forEach(function (c) {
      const need = Object.keys(c.seed).map(function (k) {
        const ok = (i[k] || 0) >= c.seed[k];
        return '<span style="color:' + (ok ? '#7ab06a' : '#c06050') + '">' + k + ' ' + (i[k] || 0) + '/' + c.seed[k] + '</span>';
      }).join(' · ');
      html += '<div class="craft"><div><b>' + esc(ru() ? c.ru : c.en) + '</b><p>LT ' + c.laborPlant + ' · ' + c.growSec + 's<br>' + need + '</p></div>' +
        '<button class="btn" type="button" data-fr-plant="' + c.id + '">' + L('Посадить', 'Plant') + '</button></div>';
    });
    html += '</div>';
    if (s.beds.length) {
      html += '<div class="craft-list" style="margin-top:8px">';
      s.beds.forEach(function (b) {
        html += '<div class="craft" style="border-left:3px solid ' + (b.color || '#888') + '"><div><b>' + esc(b.name) + '</b><p>' +
          (b.ready ? L('Готово к сбору', 'Ready to harvest') : L('Рост: ', 'Growing: ') + b.leftSec + 's') +
          '</p></div><button class="btn" type="button" data-fr-harvest="' + b.id + '"' + (b.ready ? '' : ' disabled') + '>' + L('Собрать', 'Harvest') + '</button></div>';
      });
      html += '</div>';
    }

    // Packs
    html += '<h3 style="margin:14px 0 8px;font:700 16px Oswald,sans-serif;color:#f3e6c0">' + L('Торговые тюки', 'Trade packs') + '</h3>';
    html += '<div class="craft-list">';
    s.packRecipes.forEach(function (p) {
      const need = Object.keys(p.need).map(function (k) {
        const ok = (i[k] || 0) >= p.need[k];
        return '<span style="color:' + (ok ? '#7ab06a' : '#c06050') + '">' + k + ' ' + (i[k] || 0) + '/' + p.need[k] + '</span>';
      }).join(' · ');
      html += '<div class="craft"><div><b>' + esc(ru() ? p.ru : p.en) + '</b><p>→ ' + esc(p.destName) + ' · LT ' + p.labor + ' · risk ' + Math.round(p.risk * 100) + '% · ₹' + p.pay.coins + ' ✦' + p.pay.shard + '<br>' + need + '</p></div>' +
        '<button class="btn" type="button" data-fr-pack="' + p.id + '"' + (s.carrying ? ' disabled' : '') + '>' + L('Собрать тюк', 'Craft pack') + '</button></div>';
    });
    html += '</div>';

    // Ward
    html += '<h3 style="margin:14px 0 8px;font:700 16px Oswald,sans-serif;color:#f3e6c0">' + L('Оберег участка', 'Plot ward') + '</h3>';
    if (!s.ward) {
      html += '<div class="craft"><div><b>' + L('Установить оберег', 'Raise ward') + '</b><p>wood 30 · scrap 20 · stone 15 · LT 50 — ' + L('как tool cupboard: защищает склад, требует daily upkeep', 'like a tool cupboard: protects stash, needs daily upkeep') + '</p></div>' +
        '<button class="btn" type="button" id="frWard">' + L('Построить', 'Build') + '</button></div>';
    } else {
      html += '<div class="craft"><div><b>' + L('Оберег активен', 'Ward active') + '</b><p>upkeep: wood 8 + scrap 4 / ' + L('день', 'day') + (s.upkeepDue ? ' · ⚠ due ' + s.upkeepDue : '') + '</p></div>' +
        '<button class="btn" type="button" id="frUpkeep">' + L('Оплатить upkeep', 'Pay upkeep') + '</button></div>';
    }

    html += '<div class="gear-keys" style="margin-top:12px"><kbd>T</kbd> ' + L('доставить тюк у POI', 'deliver pack at POI') + ' · LT ' + L('реген сам', 'regens on its own') + ' · ' + L('конь снижает риск и даёт бонус', 'horse lowers risk & boosts pay') + '</div>';

    pane.innerHTML = html;

    pane.querySelectorAll('[data-fr-plant]').forEach(function (b) {
      b.onclick = function () {
        const r = plant(b.getAttribute('data-fr-plant'));
        if (!r.ok) toast(L('Не вышло: ', 'Failed: ') + r.reason, 'bad');
      };
    });
    pane.querySelectorAll('[data-fr-harvest]').forEach(function (b) {
      b.onclick = function () {
        const r = harvest(b.getAttribute('data-fr-harvest'));
        if (!r.ok) toast(L('Не вышло: ', 'Failed: ') + r.reason, 'bad');
      };
    });
    pane.querySelectorAll('[data-fr-pack]').forEach(function (b) {
      b.onclick = function () {
        const r = craftPack(b.getAttribute('data-fr-pack'));
        if (!r.ok) toast(L('Не вышло: ', 'Failed: ') + r.reason, 'bad');
      };
    });
    const w = document.getElementById('frWard');
    if (w) w.onclick = function () {
      const r = buildWard();
      if (!r.ok) toast(L('Не вышло: ', 'Failed: ') + r.reason, 'bad');
    };
    const u = document.getElementById('frUpkeep');
    if (u) u.onclick = function () {
      payUpkeep(true);
    };
    const d = document.getElementById('frDeliver');
    if (d) d.onclick = function () {
      deliver({ fromHomestead: true, caravan: horseAssist() });
    };
    const drop = document.getElementById('frDrop');
    if (drop) drop.onclick = function () {
      dropPack(false);
      toast(L('Тюк брошен', 'Pack dropped'), 'bad');
    };
  }

  function debugForceNearDeliver(packId) {
    const id = packId || 'lodge_crate';
    const p = PACKS[id];
    if (!p) return { ok: false };
    // grant resources & labor
    const f = ensure();
    f.labor = f.laborMax;
    const h = hs();
    h.claimed = true;
    Object.keys(p.need).forEach(function (k) {
      addInv(k, p.need[k] + 5);
    });
    const c = craftPack(id);
    if (!c.ok) return c;
    // bypass distance: temporarily set dest check by placing carry and calling internal success path
    const oldNear = nearDest;
    // monkey: deliver with forced near via rewriting pack dest to lodge and origin
    const r = (function () {
      // force by temporarily zeroing dest coords check - call pay path directly
      const pack = PACKS[packCarry.def];
      const bonus = 1;
      const coins = Math.round(pack.pay.coins * bonus);
      const shards = pack.pay.shard || 0;
      save.coins = (save.coins || 0) + coins;
      if (window.TrailScience && TrailScience.ensure) {
        const sci = TrailScience.ensure();
        sci.currencies.trace_shard = (sci.currencies.trace_shard || 0) + shards;
      }
      ensure().packsDelivered++;
      packCarry = null;
      persistSafe();
      return { ok: true, coins: coins, shards: shards, forced: true };
    })();
    renderHud();
    renderPane();
    return r;
  }

  root.TrailFrontier = {
    CROPS: CROPS,
    PACKS: PACKS,
    DEST: DEST,
    LABOR_MAX: LABOR_MAX,
    ensure: ensure,
    summary: summary,
    spendLabor: spendLabor,
    canSpend: canSpend,
    plant: plant,
    harvest: harvest,
    craftPack: craftPack,
    deliver: deliver,
    dropPack: dropPack,
    carrying: carrying,
    buildWard: buildWard,
    payUpkeep: payUpkeep,
    tick: tick,
    renderPane: renderPane,
    renderHud: renderHud,
    nearDest: nearDest,
    debugForceNearDeliver: debugForceNearDeliver,
  };
})(typeof window !== 'undefined' ? window : globalThis);
