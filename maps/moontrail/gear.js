/**
 * TrailGear — Rust-like equipment, vitals, hotbar, combat mitigation.
 * Runtime is inlined into index.html; this file is the merge source.
 * See GEAR_COMBAT.md.
 */
(function (root) {
  const SLOTS = ['head', 'chest', 'legs', 'feet', 'hands', 'back', 'mainhand', 'offhand', 'belt'];
  const ARMOR_SLOTS = ['head', 'chest', 'legs', 'feet', 'hands', 'back'];
  const BAG_SIZE = 24;
  const HOTBAR_SIZE = 6;

  const SLOT_RU = {
    head: 'Голова', chest: 'Грудь', legs: 'Ноги', feet: 'Ступни', hands: 'Руки',
    back: 'Спина', mainhand: 'Основное', offhand: 'Второе', belt: 'Пояс',
  };
  const SLOT_EN = {
    head: 'Head', chest: 'Chest', legs: 'Legs', feet: 'Feet', hands: 'Hands',
    back: 'Back', mainhand: 'Main', offhand: 'Off', belt: 'Belt',
  };

  // Catalog: Rust-flavored protection numbers (soft/hard/projectile/cold/wet)
  const CATALOG = {
    cloth_hood: {
      id: 'cloth_hood', slot: 'head', tier: 0, kind: 'armor',
      ru: 'Тряпичный капюшон', en: 'Cloth hood',
      soft: 5, hard: 2, projectile: 3, cold: 4, wet: 2, mobility: 0, warmth: 3, maxCond: 40,
      craft: { fiber: 12 }, color: '#9a8a6a',
    },
    cloth_jacket: {
      id: 'cloth_jacket', slot: 'chest', tier: 0, kind: 'armor',
      ru: 'Тряпичная куртка', en: 'Cloth jacket',
      soft: 8, hard: 3, projectile: 4, cold: 6, wet: 3, mobility: 0.02, warmth: 6, maxCond: 50,
      craft: { fiber: 24 }, color: '#8a7a58',
    },
    cloth_pants: {
      id: 'cloth_pants', slot: 'legs', tier: 0, kind: 'armor',
      ru: 'Тряпичные штаны', en: 'Cloth pants',
      soft: 6, hard: 2, projectile: 3, cold: 4, wet: 2, mobility: 0.01, warmth: 3, maxCond: 45,
      craft: { fiber: 18 }, color: '#7a6a4a',
    },
    hide_vest: {
      id: 'hide_vest', slot: 'chest', tier: 1, kind: 'armor',
      ru: 'Жилет из шкуры', en: 'Hide vest',
      soft: 16, hard: 8, projectile: 10, cold: 10, wet: 6, mobility: 0.05, warmth: 10, maxCond: 80,
      craft: { hide: 8, fiber: 6 }, color: '#8a5a32',
    },
    hide_pants: {
      id: 'hide_pants', slot: 'legs', tier: 1, kind: 'armor',
      ru: 'Штаны из шкуры', en: 'Hide pants',
      soft: 12, hard: 6, projectile: 8, cold: 8, wet: 5, mobility: 0.04, warmth: 6, maxCond: 75,
      craft: { hide: 6, fiber: 4 }, color: '#7a4a28',
    },
    hide_boots: {
      id: 'hide_boots', slot: 'feet', tier: 1, kind: 'armor',
      ru: 'Сапоги из шкуры', en: 'Hide boots',
      soft: 8, hard: 5, projectile: 5, cold: 8, wet: 8, mobility: 0.02, warmth: 5, maxCond: 70,
      craft: { hide: 4, fiber: 4 }, color: '#6a3a20', captureBonus: 1,
    },
    bone_helm: {
      id: 'bone_helm', slot: 'head', tier: 2, kind: 'armor',
      ru: 'Костяной шлем', en: 'Bone helmet',
      soft: 18, hard: 14, projectile: 12, cold: 4, wet: 2, mobility: 0.06, warmth: 2, maxCond: 90,
      craft: { bone: 10, hide: 2 }, color: '#e8d8c0',
    },
    bone_armor: {
      id: 'bone_armor', slot: 'chest', tier: 2, kind: 'armor',
      ru: 'Костяной нагрудник', en: 'Bone armor',
      soft: 24, hard: 18, projectile: 16, cold: 6, wet: 4, mobility: 0.1, warmth: 4, maxCond: 100,
      craft: { bone: 16, hide: 4 }, color: '#d8c8b0',
    },
    wood_armor: {
      id: 'wood_armor', slot: 'chest', tier: 2, kind: 'armor',
      ru: 'Деревянный панцирь', en: 'Wood armor',
      soft: 20, hard: 22, projectile: 14, cold: 2, wet: 0, mobility: 0.12, warmth: 1, maxCond: 85,
      craft: { wood: 30, fiber: 8 }, color: '#6a5238',
    },
    scrap_helm: {
      id: 'scrap_helm', slot: 'head', tier: 3, kind: 'armor',
      ru: 'Шлем из лома', en: 'Scrap helmet',
      soft: 22, hard: 28, projectile: 30, cold: 2, wet: 4, mobility: 0.08, warmth: 0, maxCond: 120,
      craft: { scrap: 40, hide: 2 }, color: '#8a9098',
    },
    roadsign_vest: {
      id: 'roadsign_vest', slot: 'chest', tier: 3, kind: 'armor',
      ru: 'Жилет из знаков', en: 'Roadsign vest',
      soft: 35, hard: 40, projectile: 42, cold: 4, wet: 6, mobility: 0.14, warmth: 2, maxCond: 140,
      craft: { scrap: 80, hide: 6 }, color: '#aab0b8',
    },
    scrap_kilt: {
      id: 'scrap_kilt', slot: 'legs', tier: 3, kind: 'armor',
      ru: 'Поножи из лома', en: 'Scrap kilt',
      soft: 28, hard: 32, projectile: 34, cold: 2, wet: 4, mobility: 0.1, warmth: 1, maxCond: 120,
      craft: { scrap: 50, hide: 4 }, color: '#909498',
    },
    ranger_gloves: {
      id: 'ranger_gloves', slot: 'hands', tier: 1, kind: 'armor',
      ru: 'Перчатки егеря', en: 'Ranger gloves',
      soft: 6, hard: 4, projectile: 4, cold: 4, wet: 3, mobility: 0, warmth: 2, maxCond: 60,
      craft: { hide: 3, fiber: 6 }, color: '#5a4030', captureBonus: 2,
    },
    trail_pack: {
      id: 'trail_pack', slot: 'back', tier: 1, kind: 'armor',
      ru: 'Рюкзак следопыта', en: 'Trail pack',
      soft: 4, hard: 2, projectile: 2, cold: 2, wet: 4, mobility: 0.03, warmth: 2, maxCond: 80,
      craft: { fiber: 20, hide: 4, wood: 6 }, color: '#4a5a38', bagBonus: 6,
    },
    belt_pouch: {
      id: 'belt_pouch', slot: 'belt', tier: 0, kind: 'armor',
      ru: 'Поясная сумка', en: 'Belt pouch',
      soft: 0, hard: 0, projectile: 0, cold: 0, wet: 0, mobility: 0, warmth: 0, maxCond: 50,
      craft: { fiber: 10, hide: 2 }, color: '#6a5030', bagBonus: 2,
    },
    knife: {
      id: 'knife', slot: 'mainhand', tier: 0, kind: 'melee',
      ru: 'Нож егеря', en: 'Ranger knife',
      soft: 0, hard: 0, projectile: 0, cold: 0, wet: 0, mobility: 0, warmth: 0, maxCond: 100,
      dmg: 18, craft: { scrap: 8, wood: 2 }, color: '#c0c4c8',
    },
    hatchet: {
      id: 'hatchet', slot: 'mainhand', tier: 1, kind: 'melee',
      ru: 'Топор', en: 'Hatchet',
      soft: 0, hard: 0, projectile: 0, cold: 0, wet: 0, mobility: 0.02, warmth: 0, maxCond: 120,
      dmg: 28, craft: { scrap: 20, wood: 8 }, color: '#8a6a40', gatherBonus: 1,
    },
    dart_lesnik: {
      id: 'dart_lesnik', slot: 'mainhand', tier: 0, kind: 'ranged',
      ru: 'Лесник (дротик)', en: 'Lesnik dart gun',
      soft: 0, hard: 0, projectile: 0, cold: 0, wet: 0, mobility: 0, warmth: 0, maxCond: 200,
      weaponId: 'lesnik', craft: null, color: '#5a6a48', starter: true,
    },
    dart_sokol: {
      id: 'dart_sokol', slot: 'mainhand', tier: 2, kind: 'ranged',
      ru: 'Сокол (дротик)', en: 'Sokol dart gun',
      soft: 0, hard: 0, projectile: 0, cold: 0, wet: 0, mobility: 0, warmth: 0, maxCond: 220,
      weaponId: 'sokol', craft: { scrap: 60, resin: 12, hide: 4 }, color: '#3a4a58',
    },
    torch: {
      id: 'torch', slot: 'offhand', tier: 0, kind: 'tool',
      ru: 'Факел', en: 'Torch',
      soft: 0, hard: 0, projectile: 0, cold: 8, wet: 0, mobility: 0, warmth: 12, maxCond: 40,
      craft: { wood: 6, fiber: 4, resin: 1 }, color: '#e07030',
    },
    jerky: {
      id: 'jerky', slot: null, tier: 0, kind: 'consumable',
      ru: 'Вяленое мясо', en: 'Jerky',
      soft: 0, hard: 0, projectile: 0, cold: 0, wet: 0, mobility: 0, warmth: 0, maxCond: 1,
      craft: { meat: 1 }, stack: 5, heal: 12, hunger: 35, color: '#a05030',
    },
    canteen: {
      id: 'canteen', slot: null, tier: 0, kind: 'consumable',
      ru: 'Фляга', en: 'Canteen',
      soft: 0, hard: 0, projectile: 0, cold: 0, wet: 0, mobility: 0, warmth: 0, maxCond: 1,
      craft: { scrap: 4, resin: 2 }, stack: 3, thirst: 40, color: '#3a7aaa',
    },
    bandage: {
      id: 'bandage', slot: null, tier: 0, kind: 'consumable',
      ru: 'Бинт', en: 'Bandage',
      soft: 0, hard: 0, projectile: 0, cold: 0, wet: 0, mobility: 0, warmth: 0, maxCond: 1,
      craft: { fiber: 8 }, stack: 5, heal: 20, stopBleed: true, color: '#e8e0d0',
    },
  };

  let uidSeq = 1;
  let invOpen = false;
  let mannequin = null;

  function ru() {
    return typeof LANG !== 'undefined' && LANG === 'ru';
  }
  function L(a, b) {
    return ru() ? a : b;
  }
  function toast(msg) {
    if (typeof hsToast === 'function') hsToast(msg);
    else if (typeof feed === 'function') feed(msg, 'good');
  }
  function persistSafe() {
    if (typeof persist === 'function') persist();
  }
  function defOf(id) {
    return CATALOG[id] || null;
  }

  function blankVitals() {
    return { hp: 100, stamina: 100, hunger: 100, thirst: 100, cold: 0, bleeding: 0 };
  }

  function blank() {
    return {
      worn: { head: null, chest: null, legs: null, feet: null, hands: null, back: null, mainhand: null, offhand: null, belt: null },
      bag: [],
      hotbar: [null, null, null, null, null, null],
      vitals: blankVitals(),
      learned: Object.keys(CATALOG).filter(function (k) {
        return CATALOG[k].tier <= 1 || CATALOG[k].starter;
      }),
      activeHotbar: 0,
    };
  }

  function ensure() {
    if (!save.gear || typeof save.gear !== 'object') save.gear = blank();
    const g = save.gear;
    if (!g.worn) g.worn = blank().worn;
    SLOTS.forEach(function (s) {
      if (g.worn[s] === undefined) g.worn[s] = null;
    });
    if (!Array.isArray(g.bag)) g.bag = [];
    if (!Array.isArray(g.hotbar) || g.hotbar.length !== HOTBAR_SIZE) {
      const hb = blank().hotbar;
      (g.hotbar || []).forEach(function (x, i) {
        if (i < HOTBAR_SIZE) hb[i] = x;
      });
      g.hotbar = hb;
    }
    if (!g.vitals) g.vitals = blankVitals();
    ['hp', 'stamina', 'hunger', 'thirst', 'cold', 'bleeding'].forEach(function (k) {
      if (typeof g.vitals[k] !== 'number') g.vitals[k] = blankVitals()[k];
    });
    if (!Array.isArray(g.learned)) g.learned = blank().learned;
    if (typeof g.activeHotbar !== 'number') g.activeHotbar = 0;
    // starter dart gun if empty mainhand & bag (inline — do not call findItem/ensure)
    if (!g.worn.mainhand) {
      var hasLesnik = false;
      for (var bi = 0; bi < g.bag.length; bi++) {
        if (g.bag[bi] && g.bag[bi].def === 'dart_lesnik') { hasLesnik = true; break; }
      }
      if (!hasLesnik) {
        var starter = makeItem('dart_lesnik');
        g.worn.mainhand = starter;
        g.hotbar[0] = starter.uid;
      }
    }
    return g;
  }

  function makeItem(defId, qty) {
    const d = defOf(defId);
    if (!d) return null;
    const it = {
      uid: 'g' + uidSeq++,
      def: defId,
      cond: d.maxCond || 1,
      qty: d.stack ? qty || 1 : 1,
    };
    return it;
  }

  function allItems() {
    const g = ensure();
    const list = [];
    SLOTS.forEach(function (s) {
      if (g.worn[s]) list.push(g.worn[s]);
    });
    g.bag.forEach(function (it) {
      if (it) list.push(it);
    });
    return list;
  }

  function findByUid(uid) {
    if (!uid) return null;
    const g = ensure();
    for (let i = 0; i < SLOTS.length; i++) {
      const s = SLOTS[i];
      if (g.worn[s] && g.worn[s].uid === uid) return { item: g.worn[s], where: 'worn', slot: s, index: -1 };
    }
    for (let i = 0; i < g.bag.length; i++) {
      if (g.bag[i] && g.bag[i].uid === uid) return { item: g.bag[i], where: 'bag', slot: null, index: i };
    }
    return null;
  }

  function findItem(defId) {
    return allItems().find(function (it) {
      return it.def === defId;
    });
  }

  function bagCapacity() {
    const m = modifiers();
    return BAG_SIZE + (m.bagSlots || 0);
  }

  function addToBag(item) {
    const g = ensure();
    const d = defOf(item.def);
    if (d && d.stack) {
      const stack = g.bag.find(function (x) {
        return x && x.def === item.def && x.qty < (d.stack || 1);
      });
      if (stack) {
        const room = (d.stack || 1) - stack.qty;
        const take = Math.min(room, item.qty || 1);
        stack.qty += take;
        item.qty -= take;
        if (item.qty <= 0) return true;
      }
    }
    if (g.bag.filter(Boolean).length >= bagCapacity()) return false;
    g.bag.push(item);
    return true;
  }

  function removeFromBag(uid) {
    const g = ensure();
    const i = g.bag.findIndex(function (x) {
      return x && x.uid === uid;
    });
    if (i < 0) return null;
    return g.bag.splice(i, 1)[0];
  }

  function modifiers() {
    const g = ensure();
    const m = {
      soft: 0, hard: 0, projectile: 0, cold: 0, wet: 0,
      mobility: 0, warmth: 0, captureBonus: 0, bagSlots: 0, gatherBonus: 0,
    };
    SLOTS.forEach(function (s) {
      const it = g.worn[s];
      if (!it) return;
      const d = defOf(it.def);
      if (!d) return;
      const wear = Math.max(0.35, (it.cond || 1) / (d.maxCond || 1));
      ['soft', 'hard', 'projectile', 'cold', 'wet', 'mobility', 'warmth'].forEach(function (k) {
        m[k] += (d[k] || 0) * wear;
      });
      if (d.captureBonus) m.captureBonus += d.captureBonus * wear;
      if (d.bagBonus) m.bagSlots += d.bagBonus;
      if (d.gatherBonus) m.gatherBonus += d.gatherBonus;
    });
    m.soft = Math.min(85, m.soft);
    m.hard = Math.min(85, m.hard);
    m.projectile = Math.min(85, m.projectile);
    m.mobility = Math.min(0.4, m.mobility);
    return m;
  }

  function equip(uid, preferSlot) {
    const g = ensure();
    const found = findByUid(uid);
    if (!found) return { ok: false, reason: 'missing' };
    const d = defOf(found.item.def);
    if (!d || !d.slot) return { ok: false, reason: 'unequippable' };
    const slot = preferSlot || d.slot;
    if (slot !== d.slot && !(d.slot === 'mainhand' && slot === 'offhand')) {
      return { ok: false, reason: 'slot' };
    }
    // take from bag / other slot
    if (found.where === 'bag') removeFromBag(uid);
    else if (found.where === 'worn') g.worn[found.slot] = null;

    const prev = g.worn[slot];
    if (prev) {
      if (!addToBag(prev)) {
        // swap back
        g.worn[slot] = found.item;
        if (prev) addToBag(prev);
        return { ok: false, reason: 'bag_full' };
      }
    }
    g.worn[slot] = found.item;
    if (d.weaponId && typeof save !== 'undefined') {
      save.weapon = d.weaponId;
      if (!Array.isArray(save.weapons)) save.weapons = [];
      if (save.weapons.indexOf(d.weaponId) < 0) save.weapons.push(d.weaponId);
      if (typeof buildWeapon === 'function') try { buildWeapon(); } catch (e) {}
    }
    persistSafe();
    return { ok: true, slot: slot };
  }

  function unequip(slot) {
    const g = ensure();
    const it = g.worn[slot];
    if (!it) return { ok: false, reason: 'empty' };
    if (!addToBag(it)) return { ok: false, reason: 'bag_full' };
    g.worn[slot] = null;
    persistSafe();
    return { ok: true };
  }

  function moveToHotbar(uid, index) {
    const g = ensure();
    index = Math.max(0, Math.min(HOTBAR_SIZE - 1, index | 0));
    if (!findByUid(uid)) return { ok: false };
    g.hotbar[index] = uid;
    g.activeHotbar = index;
    persistSafe();
    return { ok: true };
  }

  function selectHotbar(index) {
    const g = ensure();
    index = Math.max(0, Math.min(HOTBAR_SIZE - 1, index | 0));
    g.activeHotbar = index;
    const uid = g.hotbar[index];
    if (!uid) return { ok: true, empty: true };
    const found = findByUid(uid);
    if (!found) {
      g.hotbar[index] = null;
      return { ok: false, reason: 'gone' };
    }
    const d = defOf(found.item.def);
    if (d && d.slot === 'mainhand') equip(uid, 'mainhand');
    else if (d && d.slot === 'offhand') equip(uid, 'offhand');
    renderHud();
    return { ok: true, item: found.item };
  }

  function useHotbar(index) {
    const g = ensure();
    if (index == null) index = g.activeHotbar;
    index = Math.max(0, Math.min(HOTBAR_SIZE - 1, index | 0));
    const uid = g.hotbar[index];
    if (!uid) return { ok: false, reason: 'empty' };
    const found = findByUid(uid);
    if (!found) {
      g.hotbar[index] = null;
      return { ok: false, reason: 'gone' };
    }
    const d = defOf(found.item.def);
    if (!d) return { ok: false };
    if (d.kind === 'consumable') return consume(found.item);
    if (d.slot === 'mainhand' || d.slot === 'offhand') return selectHotbar(index);
    if (d.slot) return equip(uid);
    return { ok: false, reason: 'noop' };
  }

  function consume(item) {
    const g = ensure();
    const d = defOf(item.def);
    if (!d || d.kind !== 'consumable') return { ok: false };
    const v = g.vitals;
    if (d.heal) v.hp = Math.min(100, v.hp + d.heal);
    if (d.hunger) v.hunger = Math.min(100, v.hunger + d.hunger);
    if (d.thirst) v.thirst = Math.min(100, v.thirst + d.thirst);
    if (d.stopBleed) v.bleeding = 0;
    item.qty = (item.qty || 1) - 1;
    if (item.qty <= 0) {
      // remove from bag or worn (consumables shouldn't be worn)
      const f = findByUid(item.uid);
      if (f && f.where === 'bag') removeFromBag(item.uid);
      g.hotbar = g.hotbar.map(function (u) {
        return u === item.uid ? null : u;
      });
    }
    toast(L('Использовано: ', 'Used: ') + (ru() ? d.ru : d.en));
    persistSafe();
    renderHud();
    return { ok: true };
  }

  function hsInv() {
    if (window.Trailstead && Trailstead.ensure) return Trailstead.ensure().inv;
    if (save.homestead && save.homestead.inv) return save.homestead.inv;
    return null;
  }

  function payCraft(need) {
    const inv = hsInv();
    if (!inv) return false;
    if (!Object.keys(need).every(function (k) {
      return (inv[k] || 0) >= need[k];
    })) return false;
    Object.keys(need).forEach(function (k) {
      inv[k] -= need[k];
    });
    return true;
  }

  function craft(recipeId) {
    const g = ensure();
    const d = defOf(recipeId);
    if (!d || !d.craft) return { ok: false, reason: 'unknown' };
    if (g.learned.indexOf(recipeId) < 0 && !d.starter) {
      // T0–T2 free learn; T3 needs ranger workbench II+
      if (d.tier <= 2) g.learned.push(recipeId);
      else {
        var wb = 0;
        try {
          if (root.TrailScience && TrailScience.ensure) wb = TrailScience.ensure().workbench || 0;
        } catch (e) {}
        if (wb >= 2) g.learned.push(recipeId);
        else return { ok: false, reason: 'locked' };
      }
    }
    // jerky: accept bait if no meat
    if (recipeId === 'jerky') {
      const inv = hsInv() || {};
      if ((inv.meat || 0) < 1 && (inv.bait || 0) >= 2) {
        if (!payCraft({ bait: 2 })) return { ok: false, reason: 'resources' };
      } else if (!payCraft(d.craft)) return { ok: false, reason: 'resources' };
    } else if (!payCraft(d.craft)) return { ok: false, reason: 'resources' };
    const item = makeItem(recipeId, d.stack ? 1 : 1);
    if (!addToBag(item)) {
      // refund
      const inv = hsInv();
      if (inv) Object.keys(d.craft).forEach(function (k) {
        inv[k] = (inv[k] || 0) + d.craft[k];
      });
      return { ok: false, reason: 'bag_full' };
    }
    toast(L('Скрафчено: ', 'Crafted: ') + (ru() ? d.ru : d.en));
    persistSafe();
    return { ok: true, item: item };
  }

  function applyChargeDamage(raw) {
    const g = ensure();
    const m = modifiers();
    const mitigated = Math.max(raw * 0.15, raw * (1 - m.soft / 100));
    const hpLoss = Math.round(mitigated / 2.2); // map score-scale damage → HP
    const scoreLoss = Math.round(mitigated);
    g.vitals.hp = Math.max(0, g.vitals.hp - hpLoss);
    if (raw >= 120) g.vitals.bleeding = Math.min(40, g.vitals.bleeding + 8);
    // durability tick on armor
    ARMOR_SLOTS.forEach(function (s) {
      const it = g.worn[s];
      if (!it) return;
      const d = defOf(it.def);
      if (!d) return;
      it.cond = Math.max(0, (it.cond || 0) - (2 + Math.random() * 3));
      if (it.cond <= 0) {
        toast(L('Сломалось: ', 'Broke: ') + (ru() ? d.ru : d.en));
        g.worn[s] = null;
      }
    });
    persistSafe();
    renderHud();
    return {
      scoreLoss: scoreLoss,
      hpLoss: hpLoss,
      hp: g.vitals.hp,
      soft: m.soft,
      downed: g.vitals.hp <= 0,
    };
  }

  function tick(dt, ctx) {
    ctx = ctx || {};
    const g = ensure();
    const v = g.vitals;
    const m = modifiers();
    if (ctx.running) {
      v.hunger = Math.max(0, v.hunger - dt * 0.35);
      v.thirst = Math.max(0, v.thirst - dt * 0.55);
      let coldGain = (ctx.coldZone ? 2.2 : 0.4) - m.cold * 0.04 - m.warmth * 0.03;
      if (ctx.nearWater) coldGain += 1.2 - m.wet * 0.03;
      v.cold = Math.max(0, Math.min(100, v.cold + coldGain * dt));
      if (ctx.holdingBreath) v.stamina = Math.max(0, v.stamina - dt * (12 + m.mobility * 40));
      else v.stamina = Math.min(100, v.stamina + dt * (8 - m.mobility * 10));
      if (v.hunger < 20) v.hp = Math.max(0, v.hp - dt * 1.5);
      if (v.thirst < 15) v.hp = Math.max(0, v.hp - dt * 2);
      if (v.cold > 70) v.hp = Math.max(0, v.hp - dt * 1.2);
      if (v.bleeding > 0) {
        v.hp = Math.max(0, v.hp - dt * (v.bleeding * 0.08));
        v.bleeding = Math.max(0, v.bleeding - dt * 0.4);
      }
    } else {
      // slow regen in menu / camp
      v.stamina = Math.min(100, v.stamina + dt * 4);
      if (v.hp < 100 && v.hunger > 40) v.hp = Math.min(100, v.hp + dt * 1.5);
    }
    if (typeof frame === 'undefined' || frame % 30 === 0) renderHud();
  }

  function itemLabel(it) {
    const d = defOf(it.def);
    if (!d) return it.def;
    const name = ru() ? d.ru : d.en;
    const pct = d.maxCond ? Math.round((it.cond / d.maxCond) * 100) : 100;
    const q = it.qty > 1 ? ' ×' + it.qty : '';
    return name + q + (d.kind === 'consumable' ? '' : ' · ' + pct + '%');
  }

  function summary() {
    const g = ensure();
    const m = modifiers();
    return {
      worn: Object.keys(g.worn).reduce(function (acc, s) {
        const it = g.worn[s];
        acc[s] = it ? { uid: it.uid, def: it.def, cond: it.cond, label: itemLabel(it) } : null;
        return acc;
      }, {}),
      bag: g.bag.filter(Boolean).map(function (it) {
        return { uid: it.uid, def: it.def, cond: it.cond, qty: it.qty, label: itemLabel(it) };
      }),
      hotbar: g.hotbar.slice(),
      vitals: Object.assign({}, g.vitals),
      modifiers: m,
      bagCap: bagCapacity(),
      bagUsed: g.bag.filter(Boolean).length,
      recipes: Object.keys(CATALOG).filter(function (id) {
        return CATALOG[id].craft;
      }).map(function (id) {
        const d = CATALOG[id];
        return {
          id: id,
          ru: d.ru,
          en: d.en,
          tier: d.tier,
          slot: d.slot,
          craft: d.craft,
          soft: d.soft,
          learned: g.learned.indexOf(id) >= 0 || d.tier <= 2,
        };
      }),
      controls: {
        tab: L('Инвентарь', 'Inventory'),
        hotbar: '1–6',
        use: 'F',
        breath: 'Shift',
        reload: 'R',
        gather: 'G',
      },
    };
  }

  function toggleInv(force) {
    if (force === true) invOpen = true;
    else if (force === false) invOpen = false;
    else invOpen = !invOpen;
    const el = document.getElementById('gearOverlay');
    if (el) {
      el.classList.toggle('show', invOpen);
      el.setAttribute('aria-hidden', invOpen ? 'false' : 'true');
    }
    if (invOpen) renderOverlay();
    return invOpen;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;');
  }

  function slotChip(slot, it) {
    const label = ru() ? SLOT_RU[slot] : SLOT_EN[slot];
    if (!it) {
      return '<button type="button" class="gear-slot empty" data-slot="' + slot + '"><span class="gs-name">' + esc(label) + '</span><span class="gs-item">—</span></button>';
    }
    const d = defOf(it.def);
    const pct = d && d.maxCond ? Math.round((it.cond / d.maxCond) * 100) : 100;
    return '<button type="button" class="gear-slot filled tier' + (d ? d.tier : 0) + '" data-slot="' + slot + '" data-uid="' + esc(it.uid) + '" style="--gc:' + (d && d.color ? d.color : '#888') + '"><span class="gs-name">' + esc(label) + '</span><span class="gs-item">' + esc(ru() ? d.ru : d.en) + '</span><i class="gs-bar" style="width:' + pct + '%"></i></button>';
  }

  function renderHud() {
    const g = ensure();
    const v = g.vitals;
    const m = modifiers();
    const hud = document.getElementById('gearHud');
    if (hud) {
      hud.innerHTML =
        '<div class="gv"><span>HP</span><i style="width:' + v.hp + '%;background:#2faf5a"></i><b>' + Math.round(v.hp) + '</b></div>' +
        '<div class="gv"><span>' + L('Вын', 'STA') + '</span><i style="width:' + v.stamina + '%;background:#3a7ad9"></i></div>' +
        '<div class="gv"><span>' + L('Голод', 'HUN') + '</span><i style="width:' + v.hunger + '%;background:#c98a3a"></i></div>' +
        '<div class="gv"><span>' + L('Жажда', 'THR') + '</span><i style="width:' + v.thirst + '%;background:#4aa0c8"></i></div>' +
        '<div class="gv"><span>' + L('Холод', 'CLD') + '</span><i style="width:' + v.cold + '%;background:#7ab0e0"></i></div>' +
        (v.bleeding > 0 ? '<div class="gv bleed"><span>' + L('Кровь', 'BLD') + '</span><i style="width:' + Math.min(100, v.bleeding * 2) + '%;background:#c04040"></i></div>' : '') +
        '<div class="gv-armor">' + L('Броня', 'Armor') + ' ' + Math.round(m.soft) + ' / ' + Math.round(m.hard) + '</div>';
    }
    const hb = document.getElementById('gearHotbar');
    if (hb) {
      hb.innerHTML = g.hotbar.map(function (uid, i) {
        const found = uid ? findByUid(uid) : null;
        const d = found ? defOf(found.item.def) : null;
        const on = i === g.activeHotbar ? ' on' : '';
        const label = d ? (ru() ? d.ru : d.en) : '';
        const col = d && d.color ? d.color : 'transparent';
        return '<button type="button" class="gh-slot' + on + '" data-hi="' + i + '" style="--gc:' + col + '"><em>' + (i + 1) + '</em><span>' + esc(label) + '</span></button>';
      }).join('');
      hb.querySelectorAll('[data-hi]').forEach(function (b) {
        b.addEventListener('click', function () {
          selectHotbar(+b.dataset.hi);
        });
      });
    }
  }

  function renderOverlay() {
    const g = ensure();
    const m = modifiers();
    const body = document.getElementById('gearOverlayBody');
    if (!body) return;
    let html = '<div class="gear-grid">';
    html += '<div class="gear-doll">';
    html += '<div class="doll-silhouette" aria-hidden="true"></div>';
    ['head', 'chest', 'hands', 'legs', 'feet', 'back', 'belt', 'mainhand', 'offhand'].forEach(function (s) {
      html += slotChip(s, g.worn[s]);
    });
    html += '</div>';
    html += '<div class="gear-side">';
    html += '<div class="gear-mods">' +
      '<b>' + L('Защита', 'Protection') + '</b>' +
      '<span>Soft ' + Math.round(m.soft) + '</span>' +
      '<span>Hard ' + Math.round(m.hard) + '</span>' +
      '<span>Proj ' + Math.round(m.projectile) + '</span>' +
      '<span>' + L('Холод', 'Cold') + ' ' + Math.round(m.cold) + '</span>' +
      '<span>' + L('Сырость', 'Wet') + ' ' + Math.round(m.wet) + '</span>' +
      '<span>' + L('Мобильность −', 'Mobility −') + Math.round(m.mobility * 100) + '%</span>' +
      '</div>';
    html += '<h4>' + L('Инвентарь', 'Inventory') + ' (' + g.bag.filter(Boolean).length + '/' + bagCapacity() + ')</h4>';
    html += '<div class="gear-bag">';
    g.bag.filter(Boolean).forEach(function (it) {
      const d = defOf(it.def);
      html += '<button type="button" class="gear-bag-item tier' + (d ? d.tier : 0) + '" data-uid="' + esc(it.uid) + '" style="--gc:' + (d && d.color ? d.color : '#666') + '">' + esc(itemLabel(it)) + '</button>';
    });
    if (!g.bag.filter(Boolean).length) html += '<p class="gear-empty">' + L('Пусто — скрафтите в усадьбе', 'Empty — craft at homestead') + '</p>';
    html += '</div>';
    html += '<div class="gear-keys"><kbd>Tab</kbd> ' + L('закрыть', 'close') + ' · <kbd>1–6</kbd> ' + L('хотбар', 'hotbar') + ' · <kbd>F</kbd> ' + L('использовать', 'use') + '</div>';
    html += '</div></div>';
    body.innerHTML = html;

    body.querySelectorAll('.gear-slot.filled').forEach(function (b) {
      b.addEventListener('click', function () {
        unequip(b.dataset.slot);
        renderOverlay();
        renderHud();
        if (typeof renderHomestead === 'function') renderHomestead();
      });
    });
    body.querySelectorAll('.gear-bag-item').forEach(function (b) {
      b.addEventListener('click', function () {
        const uid = b.dataset.uid;
        const found = findByUid(uid);
        if (!found) return;
        const d = defOf(found.item.def);
        if (d && d.kind === 'consumable') consume(found.item);
        else if (d && d.slot) equip(uid);
        renderOverlay();
        renderHud();
        if (typeof renderHomestead === 'function') renderHomestead();
      });
      b.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        moveToHotbar(b.dataset.uid, ensure().activeHotbar);
        renderOverlay();
        renderHud();
      });
    });
  }

  function renderPane() {
    const g = ensure();
    const sum = summary();
    const pane = document.getElementById('hsPaneGear');
    if (!pane) return;
    const inv = hsInv() || {};
    let html = '<p class="sci-intro">' + L(
      'Снаряжение как в Rust: слоты брони, прочность, soft/hard защита, хотбар 1–6, виталы. Tab в раунде открывает ту же панель.',
      'Rust-like gear: armor slots, condition, soft/hard protection, hotbar 1–6, vitals. Tab in-round opens the same panel.'
    ) + '</p>';

    html += '<div class="gear-vitals-row">' +
      ['hp', 'stamina', 'hunger', 'thirst', 'cold'].map(function (k) {
        const labels = { hp: 'HP', stamina: L('Выносливость', 'Stamina'), hunger: L('Голод', 'Hunger'), thirst: L('Жажда', 'Thirst'), cold: L('Холод', 'Cold') };
        return '<div class="sci-chip"><b>' + Math.round(sum.vitals[k]) + '</b><span>' + labels[k] + '</span></div>';
      }).join('') +
      '<div class="sci-chip"><b>' + Math.round(sum.modifiers.soft) + '/' + Math.round(sum.modifiers.hard) + '</b><span>' + L('Броня S/H', 'Armor S/H') + '</span></div>' +
      '</div>';

    html += '<div class="gear-craft-layout"><div class="gear-worn-col">';
    html += '<h3 style="margin:8px 0;font:700 16px Oswald,sans-serif;color:#f3e6c0">' + L('Надето', 'Worn') + '</h3>';
    html += '<div class="gear-worn-list">';
    SLOTS.forEach(function (s) {
      html += slotChip(s, g.worn[s]);
    });
    html += '</div>';
    html += '<div id="gearMannequin" class="gear-mannequin" title="preview"></div>';
    html += '<h3 style="margin:12px 0 8px;font:700 16px Oswald,sans-serif;color:#f3e6c0">' + L('Сумка', 'Bag') + '</h3>';
    html += '<div class="gear-bag">';
    sum.bag.forEach(function (it) {
      html += '<button type="button" class="gear-bag-item" data-uid="' + esc(it.uid) + '">' + esc(it.label) + '</button>';
    });
    if (!sum.bag.length) html += '<p class="gear-empty">' + L('Сумка пуста', 'Bag empty') + '</p>';
    html += '</div></div>';

    html += '<div class="gear-craft-col"><h3 style="margin:8px 0;font:700 16px Oswald,sans-serif;color:#f3e6c0">' + L('Крафт снаряжения', 'Gear craft') + '</h3>';
    html += '<div class="craft-list">';
    sum.recipes.forEach(function (r) {
      const need = Object.keys(r.craft || {}).map(function (k) {
        const have = inv[k] || 0;
        const ok = have >= r.craft[k];
        return '<span style="color:' + (ok ? '#7ab06a' : '#c06050') + '">' + k + ' ' + have + '/' + r.craft[k] + '</span>';
      }).join(' · ');
      const soft = r.soft ? ' · soft ' + r.soft : '';
      html += '<div class="craft"><div><b>' + esc(ru() ? r.ru : r.en) + '</b><p>T' + r.tier + (r.slot ? ' · ' + r.slot : '') + soft + '<br>' + need + '</p></div>' +
        '<button class="btn" type="button" data-craft-gear="' + r.id + '"' + (r.learned ? '' : ' disabled') + '>' + L('Крафт', 'Craft') + '</button></div>';
    });
    html += '</div>';
    html += '<div class="gear-keys" style="margin-top:12px"><b>' + L('Управление', 'Controls') + '</b><br>' +
      '<kbd>Tab</kbd> ' + L('инвентарь', 'inventory') + ' · <kbd>1–6</kbd> hotbar · <kbd>F</kbd> ' + L('использовать', 'use') + ' · <kbd>Shift</kbd> ' + L('дыхание/stamina', 'breath/stamina') + ' · <kbd>R</kbd> reload · <kbd>G</kbd> gather</div>';
    html += '</div></div>';

    pane.innerHTML = html;

    pane.querySelectorAll('[data-craft-gear]').forEach(function (b) {
      b.addEventListener('click', function () {
        const r = craft(b.getAttribute('data-craft-gear'));
        if (!r.ok) toast(L('Не вышло: ', 'Failed: ') + r.reason);
        renderPane();
        renderHud();
        if (typeof renderHomestead === 'function') renderHomestead();
      });
    });
    pane.querySelectorAll('.gear-slot.filled').forEach(function (b) {
      b.addEventListener('click', function () {
        unequip(b.dataset.slot);
        renderPane();
        renderHud();
      });
    });
    pane.querySelectorAll('.gear-bag-item').forEach(function (b) {
      b.addEventListener('click', function () {
        const found = findByUid(b.dataset.uid);
        if (!found) return;
        const d = defOf(found.item.def);
        if (d && d.kind === 'consumable') consume(found.item);
        else if (d && d.slot) equip(b.dataset.uid);
        renderPane();
        renderHud();
      });
    });

    rebuildMannequin();
  }

  function rebuildMannequin() {
    const host = document.getElementById('gearMannequin');
    if (!host || typeof THREE === 'undefined') return;
    host.innerHTML = '';
    const w = Math.max(160, host.clientWidth || 180);
    const h = 220;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 20);
    camera.position.set(1.6, 1.35, 2.4);
    camera.lookAt(0, 1.0, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dir = new THREE.DirectionalLight(0xffe0c0, 0.7);
    dir.position.set(2, 4, 3);
    scene.add(dir);

    const g = ensure();
    const rootG = new THREE.Group();
    // body
    const skin = new THREE.MeshLambertMaterial({ color: 0xd4a070 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.7, 10), skin);
    torso.position.y = 1.15;
    rootG.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), skin);
    head.position.y = 1.7;
    rootG.add(head);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.7, 6), skin);
      leg.position.set(s * 0.1, 0.45, 0);
      rootG.add(leg);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 6), skin);
      arm.position.set(s * 0.32, 1.2, 0);
      rootG.add(arm);
    }
    function piece(slot, geo, y, mat) {
      if (!g.worn[slot]) return;
      const d = defOf(g.worn[slot].def);
      const mesh = new THREE.Mesh(geo, mat || new THREE.MeshLambertMaterial({ color: d && d.color ? d.color : 0x888888 }));
      mesh.position.y = y;
      rootG.add(mesh);
    }
    piece('chest', new THREE.CylinderGeometry(0.24, 0.27, 0.55, 10), 1.18);
    piece('head', new THREE.SphereGeometry(0.2, 10, 8), 1.72);
    piece('legs', new THREE.CylinderGeometry(0.2, 0.22, 0.45, 8), 0.72);
    if (g.worn.mainhand) {
      const d = defOf(g.worn.mainhand.def);
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.55), new THREE.MeshLambertMaterial({ color: d && d.color ? d.color : 0x555555 }));
      gun.position.set(0.38, 1.05, 0.15);
      gun.rotation.x = 0.2;
      rootG.add(gun);
    }
    scene.add(rootG);
    let t0 = performance.now();
    function loop() {
      if (!host.contains(renderer.domElement)) return;
      const t = (performance.now() - t0) / 1000;
      rootG.rotation.y = Math.sin(t * 0.7) * 0.45;
      renderer.render(scene, camera);
      requestAnimationFrame(loop);
    }
    loop();
    mannequin = { renderer: renderer, host: host };
  }

  function softResetVitals() {
    const g = ensure();
    g.vitals = blankVitals();
    persistSafe();
  }

  function hardWipeGear() {
    save.gear = blank();
    persistSafe();
  }

  // seed bone/cloth into homestead when gathering hide/fiber occasionally — helper for tests
  function grantStarterKit() {
    const g = ensure();
    ['cloth_jacket', 'hide_boots', 'ranger_gloves', 'jerky', 'canteen', 'bandage'].forEach(function (id) {
      if (!findItem(id)) addToBag(makeItem(id, CATALOG[id].stack ? 2 : 1));
    });
    persistSafe();
    return summary();
  }

  root.TrailGear = {
    SLOTS: SLOTS,
    CATALOG: CATALOG,
    ensure: ensure,
    summary: summary,
    modifiers: modifiers,
    equip: equip,
    unequip: unequip,
    moveToHotbar: moveToHotbar,
    selectHotbar: selectHotbar,
    useHotbar: useHotbar,
    craft: craft,
    applyChargeDamage: applyChargeDamage,
    tick: tick,
    toggleInv: toggleInv,
    renderHud: renderHud,
    renderPane: renderPane,
    renderOverlay: renderOverlay,
    softResetVitals: softResetVitals,
    hardWipeGear: hardWipeGear,
    grantStarterKit: grantStarterKit,
    makeItem: makeItem,
    addToBag: addToBag,
  };
})(typeof window !== 'undefined' ? window : globalThis);
