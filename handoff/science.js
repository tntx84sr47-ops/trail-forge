/**
 * Trail Science — blueprints, workbench tech trees, research, discoveries,
 * craft queue, archive, soft/hard season wipe.
 * Depends on Trailstead / save.homestead
 */
(function (root) {
  const TREE = [
    { id: 'primitive_dart', branch: 'capture', tier: 1, requires: [], cost: { trace_shard: 1 }, recipe: 'primitive_dart', rarity: 'common', ru: 'Примитивный дротик', en: 'Primitive dart', effect: { captureBonus: 1 } },
    { id: 'tracker_tag', branch: 'capture', tier: 1, requires: ['primitive_dart'], cost: { trace_shard: 1 }, recipe: 'tracker_tag', rarity: 'common', ru: 'Метка-трекер', en: 'Tracker tag' },
    { id: 'tranq_1', branch: 'capture', tier: 1, requires: ['tracker_tag'], cost: { trace_shard: 1 }, recipe: 'tranq_1', rarity: 'uncommon', ru: 'Транквилизатор I', en: 'Tranq I', effect: { captureBonus: 1 } },
    { id: 'bait_bag', branch: 'capture', tier: 1, requires: ['primitive_dart'], cost: { trace_shard: 1 }, recipe: 'bait_bag', rarity: 'common', ru: 'Мешок приманки', en: 'Bait bag', effect: { baitBonus: 1 } },
    { id: 'tranq_2', branch: 'capture', tier: 2, requires: ['tranq_1'], cost: { trace_page: 1 }, recipe: 'tranq_2', rarity: 'rare', ru: 'Транквилизатор II', en: 'Tranq II', effect: { captureBonus: 2 } },
    { id: 'boar_net', branch: 'capture', tier: 2, requires: ['tranq_1'], cost: { trace_page: 1 }, recipe: 'boar_net', rarity: 'rare', ru: 'Сеть на кабана', en: 'Boar net' },
    { id: 'wolf_pheromone', branch: 'capture', tier: 2, requires: ['bait_bag'], cost: { trace_page: 1 }, recipe: 'wolf_pheromone', rarity: 'rare', ru: 'Феромон волка', en: 'Wolf pheromone', discoveryGate: 'disc_gorge_echo' },
    { id: 'license_kit', branch: 'capture', tier: 3, requires: ['tranq_2', 'wolf_pheromone'], cost: { trace_tome: 1 }, recipe: 'license_kit', rarity: 'very_rare', ru: 'Лицензионный набор', en: 'License kit', effect: { scoreMul: 1.15 } },

    { id: 'crate_node', branch: 'camp', tier: 1, requires: [], cost: { trace_shard: 1 }, recipe: 'crate', rarity: 'common', ru: 'Ящик запаса', en: 'Stash crate', syncBuild: 'crate' },
    { id: 'fence_node', branch: 'camp', tier: 1, requires: ['crate_node'], cost: { trace_shard: 1 }, recipe: 'fence', rarity: 'common', ru: 'Ограда', en: 'Fence', syncBuild: 'fence' },
    { id: 'tent_node', branch: 'camp', tier: 1, requires: [], cost: { trace_shard: 1 }, recipe: 'tent', rarity: 'common', ru: 'Палатка', en: 'Tent', syncBuild: 'tent' },
    { id: 'cabin_node', branch: 'camp', tier: 2, requires: ['tent_node', 'fence_node'], cost: { trace_page: 1 }, recipe: 'cabin', rarity: 'rare', ru: 'Изба', en: 'Cabin', syncBuild: 'cabin' },
    { id: 'stash_2', branch: 'camp', tier: 2, requires: ['cabin_node'], cost: { trace_page: 1 }, recipe: 'stash_2', rarity: 'uncommon', ru: 'Склад II', en: 'Stash II', syncBuild: 'archive' },
    { id: 'lookout', branch: 'camp', tier: 3, requires: ['stash_2'], cost: { trace_tome: 1 }, recipe: 'lookout', rarity: 'rare', ru: 'Смотровая', en: 'Lookout', syncBuild: 'lookout' },

    { id: 'collar', branch: 'pets', tier: 1, requires: [], cost: { trace_shard: 1 }, recipe: 'collar', rarity: 'common', ru: 'Ошейник', en: 'Collar' },
    { id: 'treat_1', branch: 'pets', tier: 1, requires: ['collar'], cost: { trace_shard: 1 }, recipe: 'treat', rarity: 'common', ru: 'Лакомство I', en: 'Treat I' },
    { id: 'treat_2', branch: 'pets', tier: 2, requires: ['treat_1'], cost: { trace_page: 1 }, recipe: 'treat_2', rarity: 'uncommon', ru: 'Лакомство II', en: 'Treat II', effect: { petBoost: 1.2 } },
    { id: 'kennel_node', branch: 'pets', tier: 2, requires: ['treat_2'], cost: { trace_page: 1 }, recipe: 'kennel', rarity: 'rare', ru: 'Вольер', en: 'Kennel', syncBuild: 'kennel' },
    { id: 'pet_medkit', branch: 'pets', tier: 3, requires: ['kennel_node'], cost: { trace_tome: 1 }, recipe: 'pet_medkit', rarity: 'rare', ru: 'Аптечка пса', en: 'Pet medkit' },

    { id: 'field_journal', branch: 'field', tier: 1, requires: [], cost: { trace_shard: 1 }, recipe: 'field_journal', rarity: 'common', ru: 'Журнал следопыта', en: 'Field journal' },
    { id: 'zone_map', branch: 'field', tier: 1, requires: ['field_journal'], cost: { trace_shard: 1 }, recipe: 'zone_map', rarity: 'uncommon', ru: 'Карта зон', en: 'Zone map', effect: { minimapPoi: true } },
    { id: 'hide_analysis', branch: 'field', tier: 2, requires: ['field_journal'], cost: { trace_page: 1 }, recipe: 'hide_analysis', rarity: 'uncommon', ru: 'Анализ шкуры', en: 'Hide analysis', effect: { hideMul: 1.25 } },
    { id: 'research_table', branch: 'field', tier: 2, requires: ['zone_map', 'hide_analysis'], cost: { trace_page: 1 }, recipe: 'research_table', rarity: 'rare', ru: 'Стол исследования', en: 'Research table' },
    { id: 'bp_press', branch: 'field', tier: 3, requires: ['research_table'], cost: { trace_tome: 1 }, recipe: 'bp_press', rarity: 'very_rare', ru: 'Печать чертежей', en: 'Blueprint press' },
  ];

  const BRANCHES = [
    { id: 'capture', ru: 'Отлов', en: 'Capture', color: '#e8a04a' },
    { id: 'camp', ru: 'Лагерь', en: 'Camp', color: '#7ab06a' },
    { id: 'pets', ru: 'Питомцы', en: 'Pets', color: '#6aa0e8' },
    { id: 'field', ru: 'Наука', en: 'Field', color: '#c9a6ff' },
  ];

  const DISCOVERIES = [
    { id: 'disc_first_claim', ru: 'Первый участок', en: 'First claim', desc: { ru: 'Заявите усадьбу на Лунном следе', en: 'Claim a plot on Moontrail' }, reward: { trace_shard: 3 }, softKeep: true },
    { id: 'disc_lake_herd', ru: 'Стадо у озера', en: 'Lake herd', desc: { ru: '3 оленя у Зеркального озера', en: '3 deer at Mirror Lake' }, need: 'deerLake', softKeep: true },
    { id: 'disc_gorge_echo', ru: 'Эхо ущелья', en: 'Gorge echo', desc: { ru: 'Отловите волка в ущелье', en: 'Catch a wolf in the gorge' }, need: 'wolfGorge', softKeep: true },
    { id: 'disc_marsh_silver', ru: 'Серебряный час', en: 'Silver hour', desc: { ru: 'Лось на марше', en: 'Moose on the marsh' }, need: 'mooseMarsh', reward: { tomeChance: 0.08 }, softKeep: true },
    { id: 'disc_stag_mosaic', ru: 'Мозаика оленя', en: 'Stag mosaic', desc: { ru: 'Посетите руины со журналом', en: 'Visit ruins with a field journal' }, need: 'ruinsJournal', softKeep: true },
    { id: 'disc_family_bond', ru: 'Семейная связь', en: 'Family bond', desc: { ru: 'Оба профиля сыграли раунд', en: 'Both family profiles played' }, need: 'bothPlay', softKeep: true },
  ];

  const RESEARCH_SCRAP = { common: 20, uncommon: 40, rare: 100, very_rare: 300 };

  const RESEARCHABLE = [
    { id: 'sample_tranq_1', recipe: 'tranq_1', rarity: 'uncommon', ru: 'Образец транка I', en: 'Tranq I sample', node: 'tranq_1' },
    { id: 'sample_boar_net', recipe: 'boar_net', rarity: 'rare', ru: 'Образец сети', en: 'Net sample', node: 'boar_net' },
    { id: 'sample_treat_2', recipe: 'treat_2', rarity: 'uncommon', ru: 'Редкий корм', en: 'Rare treat', node: 'treat_2' },
    { id: 'sample_license', recipe: 'license_kit', rarity: 'very_rare', ru: 'Обломок лицензии', en: 'License fragment', node: 'license_kit' },
  ];

  /** Craftable items unlocked via science (queued craft) */
  const SCIENCE_RECIPES = [
    { id: 'primitive_dart', node: 'primitive_dart', need: { scrap: 4, resin: 1 }, craftTime: 4, ru: 'Примитивный дротик', en: 'Primitive dart', item: 'primitive_dart' },
    { id: 'tracker_tag', node: 'tracker_tag', need: { scrap: 3, fiber: 4 }, craftTime: 5, ru: 'Метка-трекер', en: 'Tracker tag', item: 'tracker_tag' },
    { id: 'tranq_1', node: 'tranq_1', need: { scrap: 8, resin: 4, bait: 2 }, craftTime: 8, ru: 'Транквилизатор I', en: 'Tranq I', item: 'tranq_1' },
    { id: 'bait_bag', node: 'bait_bag', need: { fiber: 10, bait: 6 }, craftTime: 6, ru: 'Мешок приманки', en: 'Bait bag', item: 'bait_bag' },
    { id: 'tranq_2', node: 'tranq_2', need: { scrap: 20, resin: 10, hide: 4 }, craftTime: 16, ru: 'Транквилизатор II', en: 'Tranq II', item: 'tranq_2' },
    { id: 'boar_net', node: 'boar_net', need: { fiber: 24, scrap: 10 }, craftTime: 14, ru: 'Сеть на кабана', en: 'Boar net', item: 'boar_net' },
    { id: 'wolf_pheromone', node: 'wolf_pheromone', need: { bait: 12, resin: 6 }, craftTime: 18, ru: 'Феромон волка', en: 'Wolf pheromone', item: 'wolf_pheromone' },
    { id: 'license_kit', node: 'license_kit', need: { scrap: 40, hide: 10, resin: 12 }, craftTime: 35, ru: 'Лицензионный набор', en: 'License kit', item: 'license_kit' },
    { id: 'treat_2', node: 'treat_2', need: { bait: 8, hide: 2, fiber: 4 }, craftTime: 10, ru: 'Лакомство II', en: 'Treat II', item: 'treat_2' },
    { id: 'pet_medkit', node: 'pet_medkit', need: { fiber: 12, resin: 8, scrap: 6 }, craftTime: 20, ru: 'Аптечка пса', en: 'Pet medkit', item: 'pet_medkit' },
    { id: 'field_journal', node: 'field_journal', need: { fiber: 8, resin: 2 }, craftTime: 5, ru: 'Журнал следопыта', en: 'Field journal', item: 'field_journal' },
  ];

  function ru() {
    return typeof LANG !== 'undefined' && LANG === 'ru';
  }
  function L(a, b) {
    return ru() ? a : b;
  }

  function blankScience() {
    return {
      season: 1,
      wipeMode: 'soft',
      learned: ['campfire_basic'],
      discoveries: {},
      currencies: { trace_shard: 2, trace_page: 0, trace_tome: 0 },
      blueprints: [],
      samples: [],
      archive: [],
      craftQueue: [],
      workbench: 0,
      researchUnlocked: false,
      flags: { strictTree: false, salvageChance: 0.2, prototype: false },
      _deerLake: 0,
      _profilesPlayed: {},
    };
  }

  function ensure() {
    if (!window.Trailstead) return null;
    const h = Trailstead.ensure();
    if (!h.science || typeof h.science !== 'object') h.science = blankScience();
    const s = h.science;
    if (!s.learned) s.learned = ['campfire_basic'];
    if (!s.discoveries) s.discoveries = {};
    if (!s.currencies) s.currencies = { trace_shard: 0, trace_page: 0, trace_tome: 0 };
    ['trace_shard', 'trace_page', 'trace_tome'].forEach(function (k) {
      if (typeof s.currencies[k] !== 'number') s.currencies[k] = 0;
    });
    if (!Array.isArray(s.blueprints)) s.blueprints = [];
    if (!Array.isArray(s.samples)) s.samples = [];
    if (!Array.isArray(s.archive)) s.archive = [];
    if (!Array.isArray(s.craftQueue)) s.craftQueue = [];
    if (typeof s.workbench !== 'number') s.workbench = 0;
    if (typeof s.season !== 'number') s.season = 1;
    if (!s.flags) s.flags = { strictTree: false, salvageChance: 0.2, prototype: false };
    if (!s._profilesPlayed) s._profilesPlayed = {};
    // soft-cap tomes in pocket → archive if built
    if (s.currencies.trace_tome > 3) {
      const extra = s.currencies.trace_tome - 3;
      s.currencies.trace_tome = 3;
      if (hasArchive()) {
        for (let i = 0; i < extra && s.archive.length < 20; i++) s.archive.push({ kind: 'tome', id: 'tome_' + Date.now() + '_' + i });
      }
    }
    return s;
  }

  function hasArchive() {
    const h = Trailstead.ensure();
    return h.built.indexOf('archive') >= 0 || isLearned('stash_2');
  }

  function nodeById(id) {
    return TREE.find(function (n) {
      return n.id === id;
    });
  }

  function isLearned(id) {
    const s = ensure();
    return s && s.learned.indexOf(id) >= 0;
  }

  function hasDiscovery(id) {
    const s = ensure();
    return s && !!s.discoveries[id];
  }

  function applyNodeEffects(node) {
    if (!node || !node.effect) return;
    const h = Trailstead.ensure();
    const e = node.effect;
    if (e.captureBonus) h.captureBonus = Math.min(8, (h.captureBonus || 0) + e.captureBonus);
    if (e.petBoost) h.petBoost = Math.max(h.petBoost || 1, e.petBoost);
    if (e.baitBonus) h.baitBonus = (h.baitBonus || 0) + e.baitBonus;
    if (e.hideMul) h.hideMul = Math.max(h.hideMul || 1, e.hideMul);
    if (e.scoreMul) h.scoreMul = Math.max(h.scoreMul || 1, e.scoreMul);
  }

  function recomputeEffects() {
    const h = Trailstead.ensure();
    h.captureBonus = 0;
    h.baitBonus = 0;
    h.hideMul = 1;
    h.scoreMul = 1;
    h.petBoost = h.built.indexOf('kennel') >= 0 ? 1.35 : 1;
    const s = ensure();
    (s.learned || []).forEach(function (id) {
      applyNodeEffects(nodeById(id));
    });
  }

  function canUnlock(node) {
    const s = ensure();
    if (!s || isLearned(node.id)) return { ok: false, reason: 'done' };
    if ((s.workbench || 0) < node.tier) return { ok: false, reason: 'wb' };
    for (let i = 0; i < node.requires.length; i++) {
      if (!isLearned(node.requires[i])) return { ok: false, reason: 'prereq' };
    }
    if (node.discoveryGate && !hasDiscovery(node.discoveryGate)) return { ok: false, reason: 'discovery' };
    const cur = s.currencies;
    const c = node.cost || {};
    if (c.trace_shard && cur.trace_shard < c.trace_shard) return { ok: false, reason: 'shard' };
    if (c.trace_page && cur.trace_page < c.trace_page) return { ok: false, reason: 'page' };
    if (c.trace_tome && cur.trace_tome < c.trace_tome) return { ok: false, reason: 'tome' };
    return { ok: true };
  }

  function unlock(nodeId) {
    const node = nodeById(nodeId);
    if (!node) return { ok: false, reason: 'missing' };
    const check = canUnlock(node);
    if (!check.ok) return check;
    const s = ensure();
    const c = node.cost || {};
    // salvage chance: 20% refund one currency unit
    let salvaged = false;
    if (s.flags.salvageChance && Math.random() < s.flags.salvageChance) salvaged = true;
    if (c.trace_shard) s.currencies.trace_shard -= salvaged && c.trace_shard ? c.trace_shard - 1 : c.trace_shard;
    if (c.trace_page) s.currencies.trace_page -= salvaged && c.trace_page ? c.trace_page - 1 : c.trace_page;
    if (c.trace_tome) s.currencies.trace_tome -= c.trace_tome;
    s.learned.push(node.id);
    applyNodeEffects(node);
    if (node.syncBuild && window.Trailstead) {
      const h = Trailstead.ensure();
      if (h.built.indexOf(node.syncBuild) < 0) h.built.push(node.syncBuild);
      if (node.syncBuild === 'tent') h.tier = Math.max(h.tier, 1);
      if (node.syncBuild === 'cabin') h.tier = Math.max(h.tier, 2);
      if (node.syncBuild === 'kennel') h.petBoost = Math.max(h.petBoost || 1, 1.35);
      try {
        Trailstead.rebuildCamp();
      } catch (e) {}
    }
    if (node.id === 'research_table') s.researchUnlocked = true;
    if (typeof persist === 'function') persist();
    return { ok: true, node: node, salvaged: salvaged };
  }

  function craftWorkbench(tier) {
    const s = ensure();
    const h = Trailstead.ensure();
    if (tier === 1) {
      if ((h.inv.wood || 0) < 80 || (h.inv.stone || 0) < 40 || (h.inv.scrap || 0) < 50) return { ok: false, reason: 'need' };
      if ((h.tier || 0) < 1 && h.built.indexOf('tent') < 0) return { ok: false, reason: 'tent' };
      h.inv.wood -= 80;
      h.inv.stone -= 40;
      h.inv.scrap -= 50;
      s.workbench = Math.max(s.workbench, 1);
    } else if (tier === 2) {
      if (s.workbench < 1) return { ok: false, reason: 'wb' };
      if ((h.inv.scrap || 0) < 500 || (h.inv.hide || 0) < 20 || s.currencies.trace_page < 5) return { ok: false, reason: 'need' };
      h.inv.scrap -= 500;
      h.inv.hide -= 20;
      s.currencies.trace_page -= 5;
      s.workbench = Math.max(s.workbench, 2);
    } else if (tier === 3) {
      if (s.workbench < 2) return { ok: false, reason: 'wb' };
      if ((h.inv.scrap || 0) < 1250 || (h.inv.resin || 0) < 40 || s.currencies.trace_tome < 5) return { ok: false, reason: 'need' };
      h.inv.scrap -= 1250;
      h.inv.resin -= 40;
      s.currencies.trace_tome -= 5;
      s.workbench = Math.max(s.workbench, 3);
    } else return { ok: false };
    try {
      if (window.Trailstead && Trailstead.rebuildCamp) Trailstead.rebuildCamp();
    } catch (e) {}
    if (typeof persist === 'function') persist();
    return { ok: true, workbench: s.workbench };
  }

  function convertShards() {
    const s = ensure();
    if (s.currencies.trace_shard < 10) return { ok: false };
    s.currencies.trace_shard -= 10;
    s.currencies.trace_page += 1;
    if (typeof persist === 'function') persist();
    return { ok: true };
  }

  function grantDiscovery(id) {
    const s = ensure();
    if (!s || s.discoveries[id]) return false;
    const d = DISCOVERIES.find(function (x) {
      return x.id === id;
    });
    if (!d) return false;
    s.discoveries[id] = { at: Date.now() };
    if (d.reward && d.reward.trace_shard) s.currencies.trace_shard += d.reward.trace_shard;
    if (d.reward && d.reward.tomeChance && Math.random() < d.reward.tomeChance) s.currencies.trace_tome += 1;
    if (typeof persist === 'function') persist();
    return true;
  }

  function onClaimed() {
    grantDiscovery('disc_first_claim');
  }

  function onCapture(type, zone) {
    const s = ensure();
    if (!s) return;
    const h = Trailstead.ensure();
    const z = (zone || '').toLowerCase();

    // scrap/hide bonuses from science
    if (h.hideMul && h.hideMul > 1 && Math.random() < h.hideMul - 1) {
      try {
        h.inv.hide = (h.inv.hide || 0) + 1;
      } catch (e) {}
    }
    if (h.baitBonus && Math.random() < 0.35) {
      try {
        h.inv.bait = (h.inv.bait || 0) + h.baitBonus;
      } catch (e) {}
    }

    if (Math.random() < 0.08) s.currencies.trace_shard += 1;
    if (type === 'deer' || type === 'boar') {
      if (Math.random() < 0.08) s.currencies.trace_shard += 1;
    }
    if (type === 'wolf') {
      if (Math.random() < 0.12) s.currencies.trace_shard += 1;
      if (Math.random() < 0.04) s.currencies.trace_page += 1;
      if (z.indexOf('gorge') >= 0 || z.indexOf('ущел') >= 0 || !zone) grantDiscovery('disc_gorge_echo');
    }
    if (type === 'moose') {
      if (Math.random() < 0.08) s.currencies.trace_page += 1;
      if (Math.random() < 0.03) s.currencies.trace_tome += 1;
      grantDiscovery('disc_marsh_silver');
    }
    if (type === 'deer') {
      s._deerLake = (s._deerLake || 0) + 1;
      if (s._deerLake >= 3) grantDiscovery('disc_lake_herd');
    }
    if (Math.random() < 0.06) {
      const pool = RESEARCHABLE.filter(function (r) {
        return !isLearned(r.node);
      });
      if (pool.length) {
        const sample = pool[(Math.random() * pool.length) | 0];
        s.samples.push(sample.id);
      }
    }
    if (typeof persist === 'function') persist();
  }

  function onGather() {
    const s = ensure();
    if (!s) return;
    if (Math.random() < 0.05) s.currencies.trace_shard += 1;
    if (Math.random() < 0.1) {
      try {
        Trailstead.ensure().inv.scrap = (Trailstead.ensure().inv.scrap || 0) + 1;
      } catch (e) {}
    }
    if (typeof persist === 'function') persist();
  }

  /** Call when player enters a Moontrail zone name */
  function onZone(zone) {
    const s = ensure();
    if (!s || !zone) return;
    const z = String(zone).toLowerCase();
    if ((z.indexOf('ruin') >= 0 || z.indexOf('stag') >= 0 || z.indexOf('руин') >= 0) && isLearned('field_journal')) {
      grantDiscovery('disc_stag_mosaic');
    }
  }

  /** Mark a family profile played a round — unlocks family bond when ≥2 */
  function onProfilePlayed(profileId) {
    const s = ensure();
    if (!s) return;
    const id = profileId || (typeof save !== 'undefined' && save.name) || 'default';
    s._profilesPlayed[id] = true;
    if (Object.keys(s._profilesPlayed).length >= 2) grantDiscovery('disc_family_bond');
  }

  /** Ruins chest / howl event loot */
  function rollPoiLoot(kind) {
    const s = ensure();
    if (!s) return null;
    const out = { shards: 0, pages: 0, tomes: 0, scrap: 0 };
    if (kind === 'ruins') {
      out.shards = 1 + ((Math.random() * 3) | 0);
      if (Math.random() < 0.1) out.pages = 1;
      if (Math.random() < 0.03) out.tomes = 1;
      out.scrap = 5;
    } else if (kind === 'howl') {
      out.shards = 2;
      if (Math.random() < 0.15) out.pages = 1;
      if (Math.random() < 0.05) out.tomes = 1;
      out.scrap = 8;
      grantDiscovery('disc_gorge_echo');
    }
    s.currencies.trace_shard += out.shards;
    s.currencies.trace_page += out.pages;
    s.currencies.trace_tome += out.tomes;
    try {
      Trailstead.ensure().inv.scrap = (Trailstead.ensure().inv.scrap || 0) + out.scrap;
    } catch (e) {}
    if (typeof persist === 'function') persist();
    return out;
  }

  function research(sampleId) {
    const s = ensure();
    if (!s.researchUnlocked && s.learned.indexOf('research_table') < 0) return { ok: false, reason: 'table' };
    const sample = RESEARCHABLE.find(function (r) {
      return r.id === sampleId;
    });
    if (!sample) return { ok: false, reason: 'missing' };
    const idx = s.samples.indexOf(sampleId);
    if (idx < 0) return { ok: false, reason: 'nosample' };
    if (isLearned(sample.node)) return { ok: false, reason: 'done' };
    const node = nodeById(sample.node);
    const needWb = node ? node.tier : 1;
    if ((s.workbench || 0) < needWb) return { ok: false, reason: 'wb' };
    const cost = RESEARCH_SCRAP[sample.rarity] || 40;
    const h = Trailstead.ensure();
    if ((h.inv.scrap || 0) < cost) return { ok: false, reason: 'scrap' };

    // very rare fail without WB3
    if (sample.rarity === 'very_rare' && s.workbench < 3 && Math.random() < 0.15) {
      h.inv.scrap -= Math.floor(cost * 0.5);
      s.samples.splice(idx, 1);
      if (typeof persist === 'function') persist();
      return { ok: false, reason: 'fail', refund: Math.floor(cost * 0.5) };
    }

    h.inv.scrap -= cost;
    s.samples.splice(idx, 1);
    if (!isLearned(sample.node)) {
      s.learned.push(sample.node);
      applyNodeEffects(node);
    }
    s.blueprints.push('bp_' + sample.node);
    if (typeof persist === 'function') persist();
    return { ok: true, sample: sample, cost: cost };
  }

  function learnBlueprint(bpId) {
    const s = ensure();
    let i = s.blueprints.indexOf(bpId);
    let fromArchive = false;
    if (i < 0) {
      i = s.archive.findIndex(function (a) {
        return a && a.id === bpId;
      });
      if (i < 0) return { ok: false };
      fromArchive = true;
    }
    const nodeId = bpId.replace(/^bp_/, '');
    if (!isLearned(nodeId)) {
      s.learned.push(nodeId);
      applyNodeEffects(nodeById(nodeId));
    }
    if (fromArchive) s.archive.splice(i, 1);
    else s.blueprints.splice(i, 1);
    if (typeof persist === 'function') persist();
    return { ok: true, nodeId: nodeId };
  }

  /** Copy a learned recipe into a physical BP for family (needs bp_press or research table) */
  function copyBlueprint(nodeId) {
    const s = ensure();
    if (!isLearned(nodeId)) return { ok: false, reason: 'notlearned' };
    if (!s.researchUnlocked && !isLearned('bp_press') && !isLearned('research_table')) return { ok: false, reason: 'table' };
    const h = Trailstead.ensure();
    if ((h.inv.scrap || 0) < 10) return { ok: false, reason: 'scrap' };
    h.inv.scrap -= 10;
    const bp = 'bp_' + nodeId;
    if (hasArchive() && s.archive.length < 20) s.archive.push({ kind: 'bp', id: bp, recipeId: nodeId, season: s.season });
    else s.blueprints.push(bp);
    if (typeof persist === 'function') persist();
    return { ok: true, bp: bp };
  }

  function archiveBlueprint(bpId) {
    const s = ensure();
    if (!hasArchive()) return { ok: false, reason: 'noarchive' };
    if (s.archive.length >= 20) return { ok: false, reason: 'full' };
    const i = s.blueprints.indexOf(bpId);
    if (i < 0) return { ok: false, reason: 'missing' };
    s.blueprints.splice(i, 1);
    s.archive.push({ kind: 'bp', id: bpId, season: s.season });
    if (typeof persist === 'function') persist();
    return { ok: true };
  }

  function enqueueCraft(recipeId) {
    const s = ensure();
    const recipe = SCIENCE_RECIPES.find(function (r) {
      return r.id === recipeId;
    });
    if (!recipe) return { ok: false, reason: 'missing' };
    if (!isLearned(recipe.node)) return { ok: false, reason: 'locked' };
    if (s.craftQueue.length >= 3) return { ok: false, reason: 'queue' };
    const h = Trailstead.ensure();
    const need = recipe.need;
    if (!Object.keys(need).every(function (k) {
      return (h.inv[k] || 0) >= need[k];
    })) return { ok: false, reason: 'need' };
    Object.keys(need).forEach(function (k) {
      h.inv[k] -= need[k];
    });
    s.craftQueue.push({
      id: recipe.id,
      left: recipe.craftTime,
      total: recipe.craftTime,
      need: need,
      item: recipe.item,
      paused: false,
    });
    if (typeof persist === 'function') persist();
    return { ok: true, recipe: recipe };
  }

  function cancelCraft(index) {
    const s = ensure();
    if (index < 0 || index >= s.craftQueue.length) return { ok: false };
    const job = s.craftQueue[index];
    const node = nodeById(job.id);
    const tier = node ? node.tier : 1;
    const refund = tier >= 3 ? 0.75 : 1;
    const h = Trailstead.ensure();
    Object.keys(job.need || {}).forEach(function (k) {
      h.inv[k] = (h.inv[k] || 0) + Math.floor(job.need[k] * refund);
    });
    s.craftQueue.splice(index, 1);
    if (typeof persist === 'function') persist();
    return { ok: true, refund: refund };
  }

  function setQueuePaused(paused) {
    const s = ensure();
    s.craftQueue.forEach(function (j) {
      j.paused = !!paused;
    });
  }

  function tick(dt) {
    const s = ensure();
    if (!s || !s.craftQueue.length) return;
    // only tick first job (Rust-like)
    const job = s.craftQueue[0];
    if (job.paused) return;
    job.left -= dt;
    if (job.left <= 0) {
      const h = Trailstead.ensure();
      h.items.push(job.item || job.id);
      if (job.item === 'treat_2') {
        try {
          if (Trailstead.craft) {
            /* feed-like */ h.petBoost = Math.max(h.petBoost || 1, 1.2);
          }
        } catch (e) {}
      }
      if (job.item === 'primitive_dart' || job.item === 'tranq_1' || job.item === 'tranq_2') {
        h.captureBonus = Math.min(8, (h.captureBonus || 0) + 1);
      }
      s.craftQueue.shift();
      if (typeof persist === 'function') persist();
    }
  }

  /** Soft wipe: keep learned + discoveries, reset currencies/queue/buildings resources */
  function softWipe() {
    const s = ensure();
    const keptLearned = s.learned.slice();
    const keptDisc = Object.assign({}, s.discoveries);
    const season = s.season;
    const h = Trailstead.ensure();
    // keep claim but clear inv/stash lightly
    Object.keys(h.inv || {}).forEach(function (k) {
      h.inv[k] = Math.floor((h.inv[k] || 0) * 0.25);
    });
    h.stash = {};
    h.science = blankScience();
    h.science.season = season;
    h.science.wipeMode = 'soft';
    h.science.learned = keptLearned;
    h.science.discoveries = keptDisc;
    h.science.workbench = 0;
    recomputeEffects();
    try {
      Trailstead.rebuildCamp();
    } catch (e) {}
    if (typeof persist === 'function') persist();
    return { ok: true, mode: 'soft' };
  }

  /** Hard wipe / new season */
  function hardWipeScience(opts) {
    opts = opts || {};
    const h = Trailstead.ensure();
    const prev = h.science || {};
    const nextSeason = (prev.season || 1) + (opts.newSeason ? 1 : 0);
    // BP become ruined pages → scrap
    let scrapFromBp = 0;
    (prev.blueprints || []).forEach(function () {
      scrapFromBp += 3;
    });
    (prev.archive || []).forEach(function (a) {
      if (a && a.kind === 'bp') scrapFromBp += 3;
    });
    h.science = blankScience();
    h.science.season = Math.max(1, nextSeason);
    h.science.wipeMode = 'hard';
    if (scrapFromBp) h.inv.scrap = (h.inv.scrap || 0) + scrapFromBp;
    recomputeEffects();
    if (typeof persist === 'function') persist();
    return { ok: true, mode: 'hard', season: h.science.season, scrapFromBp: scrapFromBp };
  }

  function summary() {
    const s = ensure();
    if (!s) return null;
    return {
      workbench: s.workbench,
      currencies: s.currencies,
      learned: s.learned.slice(),
      discoveries: Object.keys(s.discoveries),
      blueprints: s.blueprints.slice(),
      samples: s.samples.slice(),
      archive: (s.archive || []).slice(),
      craftQueue: (s.craftQueue || []).map(function (j) {
        return { id: j.id, left: j.left, total: j.total, paused: !!j.paused };
      }),
      researchUnlocked: s.researchUnlocked || isLearned('research_table'),
      season: s.season,
      wipeMode: s.wipeMode,
      hasArchive: hasArchive(),
      effects: {
        captureBonus: (Trailstead.ensure().captureBonus || 0),
        petBoost: (Trailstead.ensure().petBoost || 1),
        hideMul: (Trailstead.ensure().hideMul || 1),
        scoreMul: (Trailstead.ensure().scoreMul || 1),
      },
    };
  }

  // Hook Trailstead.claim
  const prevClaim = root.Trailstead && root.Trailstead.claim;
  if (prevClaim) {
    root.Trailstead.claim = function (plotId) {
      const ok = prevClaim(plotId);
      if (ok) onClaimed();
      return ok;
    };
  }

  // Hook Trailstead.upd for craft queue
  if (root.Trailstead && typeof root.Trailstead.upd === 'function') {
    const prevUpd = root.Trailstead.upd;
    root.Trailstead.upd = function (dt) {
      prevUpd(dt);
      try {
        tick(dt);
      } catch (e) {}
    };
  }

  root.TrailScience = {
    TREE: TREE,
    BRANCHES: BRANCHES,
    DISCOVERIES: DISCOVERIES,
    RESEARCHABLE: RESEARCHABLE,
    RESEARCH_SCRAP: RESEARCH_SCRAP,
    SCIENCE_RECIPES: SCIENCE_RECIPES,
    ensure: ensure,
    unlock: unlock,
    canUnlock: canUnlock,
    craftWorkbench: craftWorkbench,
    convertShards: convertShards,
    research: research,
    learnBlueprint: learnBlueprint,
    copyBlueprint: copyBlueprint,
    archiveBlueprint: archiveBlueprint,
    enqueueCraft: enqueueCraft,
    cancelCraft: cancelCraft,
    setQueuePaused: setQueuePaused,
    tick: tick,
    onCapture: onCapture,
    onGather: onGather,
    onZone: onZone,
    onProfilePlayed: onProfilePlayed,
    rollPoiLoot: rollPoiLoot,
    grantDiscovery: grantDiscovery,
    softWipe: softWipe,
    hardWipeScience: hardWipeScience,
    summary: summary,
    isLearned: isLearned,
    nodeById: nodeById,
    recomputeEffects: recomputeEffects,
    L: L,
  };
})(typeof window !== 'undefined' ? window : globalThis);
