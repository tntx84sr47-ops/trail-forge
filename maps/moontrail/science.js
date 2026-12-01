/**
 * Trail Science — blueprints, workbench tech trees, research, discoveries.
 * Depends on Trailstead / save.homestead
 */
(function (root) {
  const TREE = [
    { id: 'primitive_dart', branch: 'capture', tier: 1, requires: [], cost: { trace_shard: 1 }, recipe: 'primitive_dart', rarity: 'common', ru: 'Примитивный дротик', en: 'Primitive dart' },
    { id: 'tracker_tag', branch: 'capture', tier: 1, requires: ['primitive_dart'], cost: { trace_shard: 1 }, recipe: 'tracker_tag', rarity: 'common', ru: 'Метка-трекер', en: 'Tracker tag' },
    { id: 'tranq_1', branch: 'capture', tier: 1, requires: ['tracker_tag'], cost: { trace_shard: 1 }, recipe: 'tranq_1', rarity: 'uncommon', ru: 'Транквилизатор I', en: 'Tranq I' },
    { id: 'bait_bag', branch: 'capture', tier: 1, requires: ['primitive_dart'], cost: { trace_shard: 1 }, recipe: 'bait_bag', rarity: 'common', ru: 'Мешок приманки', en: 'Bait bag' },
    { id: 'tranq_2', branch: 'capture', tier: 2, requires: ['tranq_1'], cost: { trace_page: 1 }, recipe: 'tranq_2', rarity: 'rare', ru: 'Транквилизатор II', en: 'Tranq II' },
    { id: 'boar_net', branch: 'capture', tier: 2, requires: ['tranq_1'], cost: { trace_page: 1 }, recipe: 'boar_net', rarity: 'rare', ru: 'Сеть на кабана', en: 'Boar net' },
    { id: 'wolf_pheromone', branch: 'capture', tier: 2, requires: ['bait_bag'], cost: { trace_page: 1 }, recipe: 'wolf_pheromone', rarity: 'rare', ru: 'Феромон волка', en: 'Wolf pheromone', discoveryGate: 'disc_gorge_echo' },
    { id: 'license_kit', branch: 'capture', tier: 3, requires: ['tranq_2', 'wolf_pheromone'], cost: { trace_tome: 1 }, recipe: 'license_kit', rarity: 'very_rare', ru: 'Лицензионный набор', en: 'License kit' },

    { id: 'crate_node', branch: 'camp', tier: 1, requires: [], cost: { trace_shard: 1 }, recipe: 'crate', rarity: 'common', ru: 'Ящик запаса', en: 'Stash crate', syncBuild: 'crate' },
    { id: 'fence_node', branch: 'camp', tier: 1, requires: ['crate_node'], cost: { trace_shard: 1 }, recipe: 'fence', rarity: 'common', ru: 'Ограда', en: 'Fence', syncBuild: 'fence' },
    { id: 'tent_node', branch: 'camp', tier: 1, requires: [], cost: { trace_shard: 1 }, recipe: 'tent', rarity: 'common', ru: 'Палатка', en: 'Tent', syncBuild: 'tent' },
    { id: 'cabin_node', branch: 'camp', tier: 2, requires: ['tent_node', 'fence_node'], cost: { trace_page: 1 }, recipe: 'cabin', rarity: 'rare', ru: 'Изба', en: 'Cabin', syncBuild: 'cabin' },
    { id: 'stash_2', branch: 'camp', tier: 2, requires: ['cabin_node'], cost: { trace_page: 1 }, recipe: 'stash_2', rarity: 'uncommon', ru: 'Склад II', en: 'Stash II' },
    { id: 'lookout', branch: 'camp', tier: 3, requires: ['stash_2'], cost: { trace_tome: 1 }, recipe: 'lookout', rarity: 'rare', ru: 'Смотровая', en: 'Lookout' },

    { id: 'collar', branch: 'pets', tier: 1, requires: [], cost: { trace_shard: 1 }, recipe: 'collar', rarity: 'common', ru: 'Ошейник', en: 'Collar' },
    { id: 'treat_1', branch: 'pets', tier: 1, requires: ['collar'], cost: { trace_shard: 1 }, recipe: 'treat', rarity: 'common', ru: 'Лакомство I', en: 'Treat I' },
    { id: 'treat_2', branch: 'pets', tier: 2, requires: ['treat_1'], cost: { trace_page: 1 }, recipe: 'treat_2', rarity: 'uncommon', ru: 'Лакомство II', en: 'Treat II' },
    { id: 'kennel_node', branch: 'pets', tier: 2, requires: ['treat_2'], cost: { trace_page: 1 }, recipe: 'kennel', rarity: 'rare', ru: 'Вольер', en: 'Kennel', syncBuild: 'kennel' },
    { id: 'pet_medkit', branch: 'pets', tier: 3, requires: ['kennel_node'], cost: { trace_tome: 1 }, recipe: 'pet_medkit', rarity: 'rare', ru: 'Аптечка пса', en: 'Pet medkit' },

    { id: 'field_journal', branch: 'field', tier: 1, requires: [], cost: { trace_shard: 1 }, recipe: 'field_journal', rarity: 'common', ru: 'Журнал следопыта', en: 'Field journal' },
    { id: 'zone_map', branch: 'field', tier: 1, requires: ['field_journal'], cost: { trace_shard: 1 }, recipe: 'zone_map', rarity: 'uncommon', ru: 'Карта зон', en: 'Zone map' },
    { id: 'hide_analysis', branch: 'field', tier: 2, requires: ['field_journal'], cost: { trace_page: 1 }, recipe: 'hide_analysis', rarity: 'uncommon', ru: 'Анализ шкуры', en: 'Hide analysis' },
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
    { id: 'disc_first_claim', ru: 'Первый участок', en: 'First claim', desc: { ru: 'Заявите усадьбу на Лунном следе', en: 'Claim a plot on Moontrail' }, reward: { trace_shard: 3 } },
    { id: 'disc_lake_herd', ru: 'Стадо у озера', en: 'Lake herd', desc: { ru: '3 оленя у Зеркального озера', en: '3 deer at Mirror Lake' }, need: 'deerLake' },
    { id: 'disc_gorge_echo', ru: 'Эхо ущелья', en: 'Gorge echo', desc: { ru: 'Отловите волка в ущелье', en: 'Catch a wolf in the gorge' }, need: 'wolfGorge', unlocksNode: 'wolf_pheromone' },
    { id: 'disc_marsh_silver', ru: 'Серебряный час', en: 'Silver hour', desc: { ru: 'Лось на марше', en: 'Moose on the marsh' }, need: 'mooseMarsh', reward: { tomeChance: 0.08 } },
    { id: 'disc_family_bond', ru: 'Семейная связь', en: 'Family bond', desc: { ru: 'Оба профиля сыграли раунд', en: 'Both family profiles played' }, need: 'bothPlay' },
  ];

  const RESEARCH_SCRAP = { common: 20, uncommon: 40, rare: 100, very_rare: 300 };

  const RESEARCHABLE = [
    { id: 'sample_tranq_1', recipe: 'tranq_1', rarity: 'uncommon', ru: 'Образец транка I', en: 'Tranq I sample', node: 'tranq_1' },
    { id: 'sample_boar_net', recipe: 'boar_net', rarity: 'rare', ru: 'Образец сети', en: 'Net sample', node: 'boar_net' },
    { id: 'sample_treat_2', recipe: 'treat_2', rarity: 'uncommon', ru: 'Редкий корм', en: 'Rare treat', node: 'treat_2' },
    { id: 'sample_license', recipe: 'license_kit', rarity: 'very_rare', ru: 'Обломок лицензии', en: 'License fragment', node: 'license_kit' },
  ];

  function ru() {
    return typeof LANG !== 'undefined' && LANG === 'ru';
  }
  function L(a, b) {
    return ru() ? a : b;
  }

  function ensure() {
    if (!window.Trailstead) return null;
    const h = Trailstead.ensure();
    if (!h.science || typeof h.science !== 'object') {
      h.science = blankScience();
    }
    const s = h.science;
    if (!s.learned) s.learned = ['campfire_basic'];
    if (!s.discoveries) s.discoveries = {};
    if (!s.currencies) s.currencies = { trace_shard: 0, trace_page: 0, trace_tome: 0 };
    ['trace_shard', 'trace_page', 'trace_tome'].forEach(function (k) {
      if (typeof s.currencies[k] !== 'number') s.currencies[k] = 0;
    });
    if (!Array.isArray(s.blueprints)) s.blueprints = [];
    if (!Array.isArray(s.samples)) s.samples = [];
    if (typeof s.workbench !== 'number') s.workbench = 0;
    if (typeof s.season !== 'number') s.season = 1;
    // starter shards so UI is playable
    return s;
  }

  function blankScience() {
    return {
      season: 1,
      learned: ['campfire_basic'],
      discoveries: {},
      currencies: { trace_shard: 2, trace_page: 0, trace_tome: 0 },
      blueprints: [],
      samples: [],
      workbench: 0,
      researchUnlocked: false,
    };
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
    return s && s.discoveries[id];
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
    if (c.trace_shard) s.currencies.trace_shard -= c.trace_shard;
    if (c.trace_page) s.currencies.trace_page -= c.trace_page;
    if (c.trace_tome) s.currencies.trace_tome -= c.trace_tome;
    s.learned.push(node.id);
    if (node.syncBuild && window.Trailstead) {
      const h = Trailstead.ensure();
      if (h.built.indexOf(node.syncBuild) < 0) h.built.push(node.syncBuild);
      if (node.syncBuild === 'tent') h.tier = Math.max(h.tier, 1);
      if (node.syncBuild === 'cabin') h.tier = Math.max(h.tier, 2);
      if (node.syncBuild === 'kennel') h.petBoost = 1.35;
      try {
        Trailstead.rebuildCamp();
      } catch (e) {}
    }
    if (node.id === 'research_table') s.researchUnlocked = true;
    if (typeof persist === 'function') persist();
    return { ok: true, node: node };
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
    // loot chances
    if (Math.random() < 0.1) s.currencies.trace_shard += 1;
    if (type === 'wolf') {
      if (Math.random() < 0.14) s.currencies.trace_shard += 1;
      if (Math.random() < 0.04) s.currencies.trace_page += 1;
      if (zone === 'gorge' || !zone) grantDiscovery('disc_gorge_echo');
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
    // sample drops rare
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
    if (Math.random() < 0.08) s.currencies.trace_shard += 1;
    if (typeof persist === 'function') persist();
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
    const cost = RESEARCH_SCRAP[sample.rarity] || 40;
    const h = Trailstead.ensure();
    if ((h.inv.scrap || 0) < cost) return { ok: false, reason: 'scrap' };
    h.inv.scrap -= cost;
    s.samples.splice(idx, 1);
    if (!isLearned(sample.node)) s.learned.push(sample.node);
    s.blueprints.push('bp_' + sample.node);
    if (typeof persist === 'function') persist();
    return { ok: true, sample: sample, cost: cost };
  }

  function learnBlueprint(bpId) {
    const s = ensure();
    const i = s.blueprints.indexOf(bpId);
    if (i < 0) return { ok: false };
    const nodeId = bpId.replace(/^bp_/, '');
    if (!isLearned(nodeId)) s.learned.push(nodeId);
    s.blueprints.splice(i, 1);
    if (typeof persist === 'function') persist();
    return { ok: true, nodeId: nodeId };
  }

  function hardWipeScience() {
    const h = Trailstead.ensure();
    h.science = blankScience();
    if (typeof persist === 'function') persist();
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
      researchUnlocked: s.researchUnlocked || isLearned('research_table'),
      season: s.season,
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

  root.TrailScience = {
    TREE: TREE,
    BRANCHES: BRANCHES,
    DISCOVERIES: DISCOVERIES,
    RESEARCHABLE: RESEARCHABLE,
    RESEARCH_SCRAP: RESEARCH_SCRAP,
    ensure: ensure,
    unlock: unlock,
    canUnlock: canUnlock,
    craftWorkbench: craftWorkbench,
    convertShards: convertShards,
    research: research,
    learnBlueprint: learnBlueprint,
    onCapture: onCapture,
    onGather: onGather,
    grantDiscovery: grantDiscovery,
    hardWipeScience: hardWipeScience,
    summary: summary,
    isLearned: isLearned,
    nodeById: nodeById,
    L: L,
  };
})(typeof window !== 'undefined' ? window : globalThis);
