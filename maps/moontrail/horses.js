/**
 * TrailHorses — ArcheAge-like wild horse lasso, riding, homestead labor, butcher.
 * Source of truth for merge; runtime inlined in index.html. See HORSES.md.
 */
(function (root) {
  const GRADES = [
    { id: 'common', ru: 'Обычная', en: 'Common', speed: 1, stamina: 1, labor: 1, color: '#8a6a40', weight: 55 },
    { id: 'fine', ru: 'Отличная', en: 'Fine', speed: 1.12, stamina: 1.15, labor: 1.2, color: '#c9a050', weight: 28 },
    { id: 'rare', ru: 'Редкая', en: 'Rare', speed: 1.25, stamina: 1.3, labor: 1.45, color: '#6aa0e8', weight: 12 },
    { id: 'majestic', ru: 'Величественная', en: 'Majestic', speed: 1.4, stamina: 1.5, labor: 1.8, color: '#c9a6ff', weight: 5 },
  ];

  const COAT = [
    { ru: 'гнедая', en: 'bay', color: 0x6a4020 },
    { ru: 'вороная', en: 'black', color: 0x1a1512 },
    { ru: 'серая', en: 'grey', color: 0xa8a098 },
    { ru: 'рыжая', en: 'chestnut', color: 0xa05028 },
    { ru: 'пегая', en: 'pinto', color: 0xc8b090 },
  ];

  const NAME_M = { ru: ['Буран', 'Ветер', 'Утёс', 'Ковыль', 'Гром'], en: ['Storm', 'Wind', 'Ridge', 'Feather', 'Thunder'] };
  const NAME_F = { ru: ['Зорька', 'Луна', 'Искра', 'Травка', 'Мгла'], en: ['Dawn', 'Moon', 'Spark', 'Meadow', 'Mist'] };

  let seq = 1;
  let struggle = null; // active lasso session
  let ride = null; // { horseId, mountMesh, keys }
  let laborTimer = 0;
  const keys = { w: false, a: false, s: false, d: false };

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
  function pick(arr) {
    return arr[(Math.random() * arr.length) | 0];
  }
  function skillLevel(xp) {
    return Math.max(1, Math.floor(Math.sqrt((xp || 0) / 20)) + 1);
  }

  function blank() {
    return {
      skills: { husbandry: 0, riding: 0 },
      stable: [],
      mountedId: null,
      laborId: null,
      lassoOwned: true,
      stats: { caught: 0, riddenKm: 0, butchered: 0, laborLoads: 0 },
    };
  }

  function ensure() {
    if (!save.horses || typeof save.horses !== 'object') save.horses = blank();
    const h = save.horses;
    if (!h.skills) h.skills = { husbandry: 0, riding: 0 };
    if (typeof h.skills.husbandry !== 'number') h.skills.husbandry = 0;
    if (typeof h.skills.riding !== 'number') h.skills.riding = 0;
    if (!Array.isArray(h.stable)) h.stable = [];
    if (!h.stats) h.stats = { caught: 0, riddenKm: 0, butchered: 0, laborLoads: 0 };
    if (h.lassoOwned == null) h.lassoOwned = true;
    return h;
  }

  function addSkill(key, amt) {
    const h = ensure();
    h.skills[key] = (h.skills[key] || 0) + amt;
  }

  function rollGrade() {
    const hus = skillLevel(ensure().skills.husbandry);
    const boost = Math.min(0.2, (hus - 1) * 0.02);
    let r = Math.random() - boost;
    let acc = 0;
    for (let i = 0; i < GRADES.length; i++) {
      acc += GRADES[i].weight / 100;
      if (r <= acc) return GRADES[i];
    }
    return GRADES[0];
  }

  function makeHorseRecord(fromWild) {
    const grade = rollGrade();
    const coat = pick(COAT);
    const gender = Math.random() < 0.5 ? 'm' : 'f';
    const names = gender === 'f' ? NAME_F : NAME_M;
    const id = 'h' + seq++;
    return {
      id: id,
      name: pick(ru() ? names.ru : names.en),
      gender: gender,
      grade: grade.id,
      coat: coat,
      color: coat.color,
      speed: +(3.8 * grade.speed + Math.random() * 0.4).toFixed(2),
      stamina: Math.round(70 * grade.stamina + Math.random() * 20),
      labor: +(1.0 * grade.labor + Math.random() * 0.3).toFixed(2),
      bond: 10,
      energy: 100,
      xp: 0,
      role: 'stable', // stable | mount | labor
      caughtAt: Date.now(),
      fromWild: !!fromWild,
    };
  }

  function gradeOf(id) {
    return GRADES.find(function (g) {
      return g.id === id;
    }) || GRADES[0];
  }

  function horseById(id) {
    return ensure().stable.find(function (h) {
      return h.id === id;
    });
  }

  function nearestWildHorse() {
    if (typeof animals === 'undefined' || !animals) return null;
    let best = null;
    let bestD = 1e9;
    animals.forEach(function (a) {
      if (!a || a.removed || a.state === 'dead' || a.type !== 'horse') return;
      if (a._tamed) return;
      const d = Math.hypot(a.x || 0, a.z || 0);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    });
    return best ? { animal: best, dist: bestD } : null;
  }

  function greenWindow() {
    const lvl = skillLevel(ensure().skills.husbandry);
    // ArcheAge-like: higher husbandry → wider green zone
    return Math.min(0.42, 0.16 + lvl * 0.025);
  }

  function throwsNeeded() {
    const lvl = skillLevel(ensure().skills.husbandry);
    return Math.max(3, 6 - Math.floor((lvl - 1) / 3));
  }

  function throwLasso() {
    const h = ensure();
    if (!h.lassoOwned) {
      toast(L('Нужно лассо', 'Need a lasso'), 'bad');
      return { ok: false, reason: 'no_lasso' };
    }
    if (struggle && struggle.active) {
      toast(L('Уже ловите!', 'Already taming!'), 'bad');
      return { ok: false, reason: 'busy' };
    }
    if (ride) {
      toast(L('Сначала спешитесь', 'Dismount first'), 'bad');
      return { ok: false, reason: 'mounted' };
    }
    const near = nearestWildHorse();
    if (!near) {
      toast(L('Дикой лошади рядом нет', 'No wild horse nearby'), 'bad');
      return { ok: false, reason: 'none' };
    }
    const maxRange = 48 + skillLevel(h.skills.husbandry) * 2;
    if (near.dist > maxRange) {
      toast(L('Слишком далеко для лассо', 'Too far to lasso'), 'bad');
      return { ok: false, reason: 'far' };
    }
    const a = near.animal;
    a.state = 'flee';
    a.alert = 1;
    a._lassoed = true;
    const need = throwsNeeded();
    struggle = {
      active: true,
      animalId: a.id,
      animal: a,
      progress: 0,
      need: need,
      phase: 0,
      marker: 0.5,
      dir: 1,
      green: greenWindow(),
      greenCenter: 0.5,
      tension: 0.4,
      fail: 0,
      nextFlee: 1.2,
      time: 0,
    };
    showStruggleUI(true);
    toast(L('Лассо! Держите напряжение — рывок в зелёной зоне', 'Lasso! Keep tension — tug in the green zone'), 'good');
    if (typeof tone === 'function') try { tone(220, 0.08, 0.1, 'sine'); } catch (e) {}
    addSkill('husbandry', 2);
    persistSafe();
    return { ok: true, need: need, dist: near.dist };
  }

  function tug() {
    if (!struggle || !struggle.active) return { ok: false, reason: 'idle' };
    const s = struggle;
    const half = s.green / 2;
    const inGreen = Math.abs(s.marker - s.greenCenter) <= half;
    if (inGreen) {
      s.progress += 1;
      s.tension = Math.min(1, s.tension + 0.12);
      s.greenCenter = 0.25 + Math.random() * 0.5;
      addSkill('husbandry', 4 + skillLevel(ensure().skills.husbandry));
      toast(L('Рывок! ', 'Tug! ') + s.progress + '/' + s.need, 'good');
      if (typeof tone === 'function') try { tone(440, 0.06, 0.08, 'triangle'); } catch (e) {}
      if (s.progress >= s.need) return finishCapture(true);
    } else {
      s.fail += 1;
      s.tension = Math.max(0.05, s.tension - 0.18);
      toast(L('Сорвалось!', 'Slipped!'), 'bad');
      if (s.animal) {
        s.animal.state = 'flee';
        s.animal.spd = (s.animal.spd || 4) + 1.5;
      }
      if (s.fail >= 3 || s.tension < 0.08) return finishCapture(false);
    }
    updateStruggleUI();
    return { ok: true, progress: s.progress, need: s.need, inGreen: inGreen };
  }

  function finishCapture(ok) {
    const s = struggle;
    struggle = null;
    showStruggleUI(false);
    if (!s) return { ok: false };
    if (s.animal) {
      s.animal._lassoed = false;
      s.animal._tamed = !!ok;
    }
    if (!ok) {
      toast(L('Лошадь сорвалась с лассо', 'Horse broke free'), 'bad');
      if (s.animal) {
        s.animal.state = 'flee';
      }
      return { ok: false, reason: 'broke' };
    }
    // remove wild from world
    if (s.animal && typeof animals !== 'undefined') {
      s.animal.state = 'dead';
      s.animal.removed = true;
      s.animal._tamed = true;
      if (s.animal.g && s.animal.g.parent) s.animal.g.parent.remove(s.animal.g);
      animals = animals.filter(function (x) {
        return x !== s.animal;
      });
    }
    const rec = makeHorseRecord(true);
    ensure().stable.push(rec);
    ensure().stats.caught = (ensure().stats.caught || 0) + 1;
    addSkill('husbandry', 18);
    toast(L('Поймали: ', 'Caught: ') + rec.name + ' · ' + (ru() ? gradeOf(rec.grade).ru : gradeOf(rec.grade).en), 'good');
    persistSafe();
    renderPane();
    return { ok: true, horse: rec };
  }

  function showStruggleUI(on) {
    let el = document.getElementById('horseLassoUI');
    if (!el) {
      el = document.createElement('div');
      el.id = 'horseLassoUI';
      el.innerHTML =
        '<div class="hl-title"></div>' +
        '<div class="hl-bar"><i class="hl-green"></i><b class="hl-mark"></b></div>' +
        '<div class="hl-meta"></div>' +
        '<div class="hl-hint"></div>';
      document.body.appendChild(el);
    }
    el.classList.toggle('show', !!on);
    if (on) updateStruggleUI();
  }

  function updateStruggleUI() {
    const el = document.getElementById('horseLassoUI');
    if (!el || !struggle) return;
    const s = struggle;
    el.querySelector('.hl-title').textContent = L('Ловля лошади', 'Horse lasso');
    const green = el.querySelector('.hl-green');
    const mark = el.querySelector('.hl-mark');
    const half = s.green / 2;
    green.style.left = (s.greenCenter - half) * 100 + '%';
    green.style.width = s.green * 100 + '%';
    mark.style.left = s.marker * 100 + '%';
    el.querySelector('.hl-meta').textContent =
      L('Рывки ', 'Tugs ') + s.progress + '/' + s.need + ' · ' + L('навык ', 'skill ') + skillLevel(ensure().skills.husbandry);
    el.querySelector('.hl-hint').textContent = L('Space / F — рывок в зелёной зоне', 'Space / F — tug in the green zone');
  }

  function tickStruggle(dt) {
    if (!struggle || !struggle.active) return;
    const s = struggle;
    s.time += dt;
    // marker oscillates faster when tension high / horse fighting
    const spd = 0.55 + s.tension * 1.1 + s.fail * 0.15;
    s.marker += s.dir * dt * spd;
    if (s.marker > 1) {
      s.marker = 1;
      s.dir = -1;
    }
    if (s.marker < 0) {
      s.marker = 0;
      s.dir = 1;
    }
    // horse pulls away slowly
    s.nextFlee -= dt;
    if (s.nextFlee <= 0 && s.animal) {
      s.nextFlee = 0.8 + Math.random();
      s.animal.state = 'flee';
      s.tension = Math.max(0.05, s.tension - 0.04);
      if (s.tension < 0.1) finishCapture(false);
    }
    // auto-fail if animal too far / dead
    if (!s.animal || s.animal.removed || s.animal.state === 'dead') {
      finishCapture(false);
      return;
    }
    const d = Math.hypot(s.animal.x || 0, s.animal.z || 0);
    if (d > 70) finishCapture(false);
    updateStruggleUI();
  }

  function mount(horseId) {
    const h = ensure();
    const horse = horseById(horseId || h.mountedId);
    if (!horse) return { ok: false, reason: 'missing' };
    if (horse.role === 'labor') return { ok: false, reason: 'at_work' };
    if (struggle && struggle.active) return { ok: false, reason: 'lassoing' };
    // clear previous mount role
    h.stable.forEach(function (x) {
      if (x.role === 'mount') x.role = 'stable';
    });
    horse.role = 'mount';
    h.mountedId = horse.id;
    if (h.laborId === horse.id) h.laborId = null;
    enterRideMode(horse);
    toast(L('Вы оседлали ', 'Mounted ') + horse.name, 'good');
    persistSafe();
    renderPane();
    return { ok: true, horse: horse };
  }

  function dismount() {
    const h = ensure();
    exitRideMode();
    const horse = horseById(h.mountedId);
    if (horse && horse.role === 'mount') horse.role = 'stable';
    h.mountedId = null;
    toast(L('Спешились', 'Dismounted'), 'good');
    persistSafe();
    renderPane();
    return { ok: true };
  }

  function enterRideMode(horse) {
    exitRideMode();
    // enable free camera follow
    const g = makeMountMesh(horse);
    if (typeof scene !== 'undefined' && scene) scene.add(g);
    // start near player tower
    g.position.set(6, typeof H === 'function' ? H(6, 8) : 0, 8);
    ride = {
      horseId: horse.id,
      g: g,
      yaw: typeof yaw !== 'undefined' ? yaw : 0,
      stamina: horse.stamina,
      bob: 0,
    };
    document.body.classList.add('horse-riding');
    const tip = document.getElementById('horseRideHUD');
    if (tip) tip.classList.add('show');
    updateRideHUD();
  }

  function exitRideMode() {
    if (ride && ride.g && ride.g.parent) ride.g.parent.remove(ride.g);
    ride = null;
    document.body.classList.remove('horse-riding');
    const tip = document.getElementById('horseRideHUD');
    if (tip) tip.classList.remove('show');
    // restore tower camera if available
    try {
      if (typeof camera !== 'undefined' && camera && typeof EYE === 'number') {
        camera.position.set(0, EYE, 0);
        camera.rotation.set(0, 0, 0);
        if (typeof pitch !== 'undefined') camera.rotation.x = pitch;
      }
    } catch (e) {}
  }

  function makeMountMesh(horse) {
    const g = new THREE.Group();
    const col = horse.color || 0x6a4020;
    const fur = new THREE.MeshLambertMaterial({ color: col });
    const dark = new THREE.MeshLambertMaterial({ color: 0x1a1512 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), fur);
    body.scale.set(1.7, 1.0, 0.95);
    body.position.y = 1.15;
    g.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.7, 8), fur);
    neck.position.set(0.55, 1.55, 0);
    neck.rotation.z = -0.6;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), fur);
    head.scale.set(1.3, 0.85, 0.75);
    head.position.set(0.95, 1.85, 0);
    g.add(head);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.35), dark);
    mane.position.set(0.45, 1.75, 0);
    mane.rotation.z = -0.5;
    g.add(mane);
    for (const s of [-1, 1]) {
      for (const f of [0.35, -0.45]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.95, 6), fur);
        leg.position.set(f, 0.55, s * 0.28);
        leg.userData.nvLeg = true;
        g.add(leg);
      }
    }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 6), dark);
    tail.position.set(-0.95, 1.2, 0);
    tail.rotation.z = 1.1;
    g.add(tail);
    // saddle
    const sad = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.45), new THREE.MeshLambertMaterial({ color: 0x4a3020 }));
    sad.position.set(0.05, 1.45, 0);
    g.add(sad);
    if (typeof noRayMesh === 'function') noRayMesh(g);
    return g;
  }

  function tickRide(dt) {
    if (!ride) return;
    const horse = horseById(ride.horseId);
    if (!horse) {
      exitRideMode();
      return;
    }
    const lvl = skillLevel(ensure().skills.riding);
    const spd = horse.speed * (0.85 + lvl * 0.04);
    let mx = 0;
    let mz = 0;
    if (keys.w) {
      mx += Math.sin(ride.yaw);
      mz += Math.cos(ride.yaw);
    }
    if (keys.s) {
      mx -= Math.sin(ride.yaw) * 0.55;
      mz -= Math.cos(ride.yaw) * 0.55;
    }
    if (keys.a) ride.yaw += dt * 1.6;
    if (keys.d) ride.yaw -= dt * 1.6;
    // also follow look yaw gently
    try {
      if (typeof yaw !== 'undefined') ride.yaw += (yaw - ride.yaw) * Math.min(1, dt * 1.5);
    } catch (e) {}

    const moving = Math.hypot(mx, mz) > 0.01;
    if (moving) {
      const len = Math.hypot(mx, mz) || 1;
      const step = spd * dt;
      ride.g.position.x += (mx / len) * step;
      ride.g.position.z += (mz / len) * step;
      const y = typeof H === 'function' ? H(ride.g.position.x, ride.g.position.z) : 0;
      ride.bob += dt * 10;
      ride.g.position.y = y + Math.abs(Math.sin(ride.bob)) * 0.06;
      ride.g.rotation.y = ride.yaw;
      // leg trot
      let li = 0;
      ride.g.traverse(function (o) {
        if (o.userData.nvLeg) {
          o.rotation.x = Math.sin(ride.bob + li) * 0.55;
          li += 1.7;
        }
      });
      addSkill('riding', dt * 1.8);
      ensure().stats.riddenKm = (ensure().stats.riddenKm || 0) + step * 0.001;
      horse.energy = Math.max(0, (horse.energy || 100) - dt * 1.2);
      if (horse.energy < 5) {
        toast(L('Лошадь устала — спешитесь', 'Horse exhausted — dismount'), 'bad');
      }
    } else {
      horse.energy = Math.min(100, (horse.energy || 100) + dt * 4);
    }

    // camera follow
    try {
      if (typeof camera !== 'undefined' && camera) {
        const dist = 6.5;
        const height = 3.2;
        const cx = ride.g.position.x - Math.sin(ride.yaw) * dist;
        const cz = ride.g.position.z - Math.cos(ride.yaw) * dist;
        const cy = ride.g.position.y + height;
        camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 4));
        camera.lookAt(ride.g.position.x, ride.g.position.y + 1.4, ride.g.position.z);
      }
    } catch (e) {}
    updateRideHUD();
  }

  function updateRideHUD() {
    const el = document.getElementById('horseRideHUD');
    if (!el || !ride) return;
    const horse = horseById(ride.horseId);
    if (!horse) return;
    el.innerHTML =
      '<b>' +
      horse.name +
      '</b> · ' +
      (ru() ? gradeOf(horse.grade).ru : gradeOf(horse.grade).en) +
      '<div class="hr-bar"><i style="width:' +
      Math.round(horse.energy || 0) +
      '%"></i></div>' +
      '<span>' +
      L('Катание ур.', 'Riding lv.') +
      ' ' +
      skillLevel(ensure().skills.riding) +
      ' · WASD · X ' +
      L('спешиться', 'dismount') +
      '</span>';
  }

  function assignLabor(horseId) {
    const h = ensure();
    const horse = horseById(horseId);
    if (!horse) return { ok: false, reason: 'missing' };
    if (h.mountedId === horse.id) dismount();
    h.stable.forEach(function (x) {
      if (x.role === 'labor') x.role = 'stable';
    });
    horse.role = 'labor';
    h.laborId = horse.id;
    toast(L('В хозяйство: ', 'Assigned to homestead: ') + horse.name + L(' — тягловые работы', ' — heavy labor'), 'good');
    addSkill('husbandry', 6);
    persistSafe();
    renderPane();
    return { ok: true };
  }

  function unassignLabor() {
    const h = ensure();
    const horse = horseById(h.laborId);
    if (horse) horse.role = 'stable';
    h.laborId = null;
    persistSafe();
    renderPane();
    return { ok: true };
  }

  function butcher(horseId) {
    const h = ensure();
    const horse = horseById(horseId);
    if (!horse) return { ok: false, reason: 'missing' };
    if (h.mountedId === horse.id) dismount();
    if (h.laborId === horse.id) h.laborId = null;
    // meat yield by grade
    const g = gradeOf(horse.grade);
    const meat = Math.round(4 * g.labor + Math.random() * 3);
    const hide = Math.round(2 + g.labor);
    const bone = Math.round(2 + g.labor);
    const bait = Math.round(1 + g.labor);
    const inv = window.Trailstead && Trailstead.ensure ? Trailstead.ensure().inv : save.homestead && save.homestead.inv;
    if (inv) {
      inv.hide = (inv.hide || 0) + hide;
      inv.bone = (inv.bone || 0) + bone;
      inv.bait = (inv.bait || 0) + bait;
      // meat as bait-adjacent + cloth-ish "meat" tracked as bait+fiber flavor; use hide bucket note
      inv.fiber = (inv.fiber || 0) + Math.max(1, meat - 2); // sinew
      // store meat count on horses stats / homestead items
      if (!Array.isArray(save.homestead.items)) save.homestead.items = [];
      for (let i = 0; i < meat; i++) save.homestead.items.push('horse_meat');
    }
    h.stable = h.stable.filter(function (x) {
      return x.id !== horse.id;
    });
    h.stats.butchered = (h.stats.butchered || 0) + 1;
    toast(
      L('На мясо: ', 'Butchered: ') + horse.name + ' → ' + L('мясо', 'meat') + ' ' + meat + ', ' + L('шкура', 'hide') + ' ' + hide + ', ' + L('кость', 'bone') + ' ' + bone,
      'good'
    );
    addSkill('husbandry', 3);
    persistSafe();
    renderPane();
    if (typeof renderHomestead === 'function') renderHomestead();
    return { ok: true, meat: meat, hide: hide, bone: bone, bait: bait };
  }

  function tickLabor(dt) {
    const h = ensure();
    if (!h.laborId) return;
    const horse = horseById(h.laborId);
    if (!horse) {
      h.laborId = null;
      return;
    }
    laborTimer += dt;
    // every ~25s deliver a haul
    if (laborTimer < 25) return;
    laborTimer = 0;
    if (!(window.Trailstead && Trailstead.ensure && Trailstead.ensure().claimed)) return;
    const inv = Trailstead.ensure().inv;
    const haul = Math.max(1, Math.round(horse.labor + skillLevel(h.skills.husbandry) * 0.15));
    // heavy tasks: wood, stone, scrap haul
    const pool = [
      { k: 'wood', n: haul + 1 },
      { k: 'stone', n: haul },
      { k: 'scrap', n: Math.max(1, (haul / 2) | 0) },
    ];
    const pickR = pick(pool);
    inv[pickR.k] = (inv[pickR.k] || 0) + pickR.n;
    horse.energy = Math.max(10, (horse.energy || 100) - 8);
    horse.bond = Math.min(100, (horse.bond || 0) + 1);
    h.stats.laborLoads = (h.stats.laborLoads || 0) + 1;
    addSkill('husbandry', 5);
    toast(L('Лошадь привезла ', 'Horse hauled ') + pickR.n + ' ' + pickR.k, 'good');
    persistSafe();
  }

  function tick(dt, ctx) {
    ctx = ctx || {};
    tickStruggle(dt);
    tickRide(dt);
    tickLabor(dt);
  }

  function summary() {
    const h = ensure();
    return {
      skills: {
        husbandry: { xp: h.skills.husbandry, level: skillLevel(h.skills.husbandry) },
        riding: { xp: h.skills.riding, level: skillLevel(h.skills.riding) },
      },
      stable: h.stable.map(function (x) {
        return Object.assign({}, x, { gradeRu: gradeOf(x.grade).ru, gradeEn: gradeOf(x.grade).en });
      }),
      mountedId: h.mountedId,
      laborId: h.laborId,
      stats: h.stats,
      struggling: !!(struggle && struggle.active),
      riding: !!ride,
      greenWindow: greenWindow(),
      throwsNeeded: throwsNeeded(),
    };
  }

  function renderPane() {
    const pane = document.getElementById('hsPaneHorses');
    if (!pane) return;
    const s = summary();
    let html = '<p class="sci-intro">' + L(
      'Дикие лошади Moontrail. Ловите лассо (L) как в ArcheAge: рывки в зелёной зоне. Потом — верховая езда, тягло в усадьбе или мясо. Качаются животноводство и катание.',
      'Wild Moontrail horses. Lasso (L) like ArcheAge: tug in the green zone. Then ride, assign to homestead labor, or butcher. Husbandry & riding skills level up.'
    ) + '</p>';
    html += '<div class="gear-vitals-row">' +
      '<div class="sci-chip"><b>' + s.skills.husbandry.level + '</b><span>' + L('Животноводство', 'Husbandry') + '</span></div>' +
      '<div class="sci-chip"><b>' + s.skills.riding.level + '</b><span>' + L('Катание', 'Riding') + '</span></div>' +
      '<div class="sci-chip"><b>' + s.stats.caught + '</b><span>' + L('Поймано', 'Caught') + '</span></div>' +
      '<div class="sci-chip"><b>' + s.stable.length + '</b><span>' + L('В конюшне', 'Stable') + '</span></div>' +
      '<div class="sci-chip"><b>' + s.stats.laborLoads + '</b><span>' + L('Рейсы', 'Hauls') + '</span></div>' +
      '<div class="sci-chip"><b>' + Math.round(s.stats.riddenKm || 0) + '</b><span>km</span></div>' +
      '</div>';

    html += '<div class="horse-actions nrow" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
      '<button class="btn" type="button" id="hsLassoHint">' + L('Как ловить (L)', 'How to lasso (L)') + '</button>' +
      (s.riding ? '<button class="btn" type="button" id="hsDismount">' + L('Спешиться', 'Dismount') + '</button>' : '') +
      '</div>';

    if (!s.stable.length) {
      html += '<p class="gear-empty">' + L('Конюшня пуста — найдите дикую лошадь на лугах и бросьте лассо (L).', 'Stable empty — find a wild horse in the meadows and throw a lasso (L).') + '</p>';
    } else {
      html += '<div class="craft-list">';
      s.stable.forEach(function (horse) {
        const grade = ru() ? horse.gradeRu : horse.gradeEn;
        const role =
          horse.role === 'mount'
            ? L('верховая', 'mount')
            : horse.role === 'labor'
              ? L('в хозяйстве', 'at labor')
              : L('в стойле', 'stabled');
        html +=
          '<div class="craft horse-card" style="border-left:3px solid ' +
          (gradeOf(horse.grade).color || '#888') +
          '"><div><b>' +
          horse.name +
          '</b> · ' +
          grade +
          ' · ' +
          (horse.gender === 'f' ? '♀' : '♂') +
          '<p>' +
          L('Скорость', 'Speed') +
          ' ' +
          horse.speed +
          ' · ' +
          L('Труд', 'Labor') +
          ' ×' +
          horse.labor +
          ' · ' +
          L('Энергия', 'Energy') +
          ' ' +
          Math.round(horse.energy || 0) +
          '% · ' +
          role +
          '</p></div><div style="display:flex;flex-direction:column;gap:6px">' +
          '<button class="btn" type="button" data-hmount="' +
          horse.id +
          '">' +
          L('Оседлать', 'Mount') +
          '</button>' +
          '<button class="btn" type="button" data-hlabor="' +
          horse.id +
          '">' +
          L('В хозяйство', 'To labor') +
          '</button>' +
          '<button class="btn" type="button" data-hbutcher="' +
          horse.id +
          '">' +
          L('На мясо', 'Butcher') +
          '</button></div></div>';
      });
      html += '</div>';
    }
    pane.innerHTML = html;

    const hint = document.getElementById('hsLassoHint');
    if (hint)
      hint.onclick = function () {
        toast(
          L(
            'На лугах ищите лошадь → L бросок → Space/F в зелёной зоне несколько раз. Навык животноводства расширяет зону.',
            'Find a horse in meadows → L to throw → Space/F in the green zone. Husbandry widens the zone.'
          ),
          'good'
        );
      };
    const dm = document.getElementById('hsDismount');
    if (dm) dm.onclick = function () {
      dismount();
    };
    pane.querySelectorAll('[data-hmount]').forEach(function (b) {
      b.onclick = function () {
        const r = mount(b.getAttribute('data-hmount'));
        if (!r.ok) toast(L('Нельзя оседлать: ', 'Cannot mount: ') + r.reason, 'bad');
      };
    });
    pane.querySelectorAll('[data-hlabor]').forEach(function (b) {
      b.onclick = function () {
        assignLabor(b.getAttribute('data-hlabor'));
      };
    });
    pane.querySelectorAll('[data-hbutcher]').forEach(function (b) {
      b.onclick = function () {
        if (!confirm(L('Пустить лошадь на мясо?', 'Butcher this horse?'))) return;
        butcher(b.getAttribute('data-hbutcher'));
      };
    });
  }

  function debugSpawnWild() {
    if (typeof spawn !== 'function') return null;
    const a = spawn('horse');
    if (a) {
      a.x = 18;
      a.z = 22;
      if (a.g) a.g.position.set(a.x, typeof H === 'function' ? H(a.x, a.z) : 0, a.z);
    }
    return a;
  }

  function debugForceCatch() {
    const a = debugSpawnWild() || (nearestWildHorse() && nearestWildHorse().animal);
    if (!a) return { ok: false };
    a._tamed = true;
    const rec = makeHorseRecord(true);
    ensure().stable.push(rec);
    ensure().stats.caught++;
    addSkill('husbandry', 12);
    if (a.g && a.g.parent) a.g.parent.remove(a.g);
    if (typeof animals !== 'undefined') {
      animals = animals.filter(function (x) {
        return x !== a;
      });
    }
    persistSafe();
    return { ok: true, horse: rec };
  }

  root.TrailHorses = {
    GRADES: GRADES,
    ensure: ensure,
    summary: summary,
    throwLasso: throwLasso,
    tug: tug,
    mount: mount,
    dismount: dismount,
    assignLabor: assignLabor,
    unassignLabor: unassignLabor,
    butcher: butcher,
    tick: tick,
    renderPane: renderPane,
    nearestWildHorse: nearestWildHorse,
    debugSpawnWild: debugSpawnWild,
    debugForceCatch: debugForceCatch,
    isRiding: function () {
      return !!ride;
    },
    isStruggling: function () {
      return !!(struggle && struggle.active);
    },
    _keys: keys,
  };
})(typeof window !== 'undefined' ? window : globalThis);
