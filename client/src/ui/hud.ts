import { t, getLocale, setLocale, type Locale } from '../i18n';
import { ITEMS } from '../data/items';
import { RECIPES } from '../data/recipes';
import { BUILDABLES } from '../data/buildables';
import { ALBUM_CARDS } from '@shared/data.ts';
import type { Game } from '@shared/index.ts';

/**
 * Control scheme inspired by current top open-world mobile games
 * (Genshin / Zelda-like): left stick, right look drag, 1–2 big action orbs,
 * jump, contextual skill (aim when ranged). Everything else lives in Menu/Bag.
 */
export interface HudControls {
  jump: boolean;
  crouch: boolean;
  sprint: boolean;
  action: boolean;
  toggleView: boolean;
  swapChar: boolean;
  aim: boolean;
  mount: boolean;
  stickX: number;
  stickZ: number;
  lookDx: number;
  lookDy: number;
}

export interface HudHandles {
  root: HTMLElement;
  controls: HudControls;
  setFps(n: number): void;
  setPos(x: number, z: number): void;
  setMode(mode: 'third' | 'first'): void;
  setCharacter(id: string): void;
  setScore(n: number): void;
  render(game: Game): void;
  toast(key: string, args?: Record<string, string | number>): void;
  refreshText(): void;
}

function fmt(key: string, args?: Record<string, string | number>) {
  let s = t(key);
  if (args) for (const [k, v] of Object.entries(args)) s = s.replace(`{${k}}`, String(v));
  return s;
}

export function mountHud(parent: HTMLElement, game: Game): HudHandles {
  const root = document.createElement('div');
  root.id = 'hud';
  root.innerHTML = `
    <div id="rotateGate" class="rotate-gate" hidden>
      <div class="rotate-card">
        <div class="rotate-phone" aria-hidden="true"></div>
        <p data-i18n="orient.landscape"></p>
      </div>
    </div>
    <header class="topbar slim">
      <div class="brand-block">
        <div class="brand" data-i18n="app.title"></div>
        <div class="vitals" id="vitals">
          <div class="lvl-row"><span data-i18n="hud.level"></span> <b id="lvl">1</b> · <span data-i18n="hud.score"></span> <i id="score">0</i></div>
          <div class="bar hp" title="HP"><span class="bar-label" data-i18n="hud.hp"></span><i id="hpFill"></i><em id="hpText">100/100</em></div>
          <div class="bar sta" title="Stamina"><span class="bar-label" data-i18n="hud.stamina"></span><i id="staFill"></i><em id="staText">100/100</em></div>
          <div class="bar thi" title="Thirst"><span class="bar-label" data-i18n="hud.thirst"></span><i id="thiFill"></i><em id="thiText">100</em></div>
          <div class="bar xp" title="XP"><span class="bar-label" data-i18n="hud.xp"></span><i id="xpFill"></i><em id="xpText">0/40</em></div>
          <div class="bar labor" title="Labor"><span class="bar-label" data-i18n="hud.labor"></span><i id="labFill"></i><em id="labText">100</em></div>
        </div>
      </div>
      <div class="top-actions">
        <span class="fps-chip"><i id="fps">0</i> FPS</span>
        <button type="button" class="icon-btn" data-act="bag" title="bag">🎒</button>
        <button type="button" class="icon-btn" data-act="menu" title="menu">☰</button>
        <button type="button" class="chip tiny" data-act="lang">EN</button>
      </div>
    </header>
    <div class="minimap-wrap" id="minimapWrap">
      <canvas id="minimap" width="168" height="168" aria-label="minimap"></canvas>
      <div class="minimap-tag" data-i18n="hud.minimap"></div>
    </div>
    <div id="toast" class="toast" hidden></div>
    <div id="tutorial" class="tutorial" hidden>
      <ol>
        <li data-i18n="tutorial.1"></li>
        <li data-i18n="tutorial.2"></li>
        <li data-i18n="tutorial.3"></li>
      </ol>
    </div>
    <div id="reticle" class="reticle" hidden></div>
    <svg id="aimPath" class="aim-path" hidden></svg>
    <div id="nativeBar" class="native-bar" hidden></div>
    <div id="gatherBar" class="gather-bar" hidden></div>

    <div class="stick" id="stick"><div class="knob" id="knob"></div><div class="stick-hint" data-i18n="hint.sprint_stick"></div></div>
    <div class="look-pad" id="lookPad"></div>

    <div class="combat">
      <button type="button" class="orb jump" data-btn="jump" data-i18n="btn.jump"></button>
      <button type="button" class="orb skill hold" data-btn="aim" data-i18n="btn.aim"></button>
      <button type="button" class="orb attack" data-btn="action" data-i18n="btn.action"></button>
      <button type="button" class="orb carry" data-btn="carry" data-i18n="btn.carry"></button>
    </div>

    <div class="hotbar" id="hotbar"></div>
    <div id="panel" class="panel" hidden></div>
    <div id="menu" class="menu" hidden></div>
  `;
  parent.appendChild(root);

  const controls: HudControls = {
    jump: false,
    crouch: false,
    sprint: false,
    action: false,
    toggleView: false,
    swapChar: false,
    aim: false,
    mount: false,
    stickX: 0,
    stickZ: 0,
    lookDx: 0,
    lookDy: 0,
  };

  const fpsEl = root.querySelector('#fps') as HTMLElement;
  const scoreEl = root.querySelector('#score') as HTMLElement;
  const lvlEl = root.querySelector('#lvl') as HTMLElement;
  const hpFill = root.querySelector('#hpFill') as HTMLElement;
  const staFill = root.querySelector('#staFill') as HTMLElement;
  const thiFill = root.querySelector('#thiFill') as HTMLElement;
  const labFill = root.querySelector('#labFill') as HTMLElement;
  const xpFill = root.querySelector('#xpFill') as HTMLElement;
  const hpText = root.querySelector('#hpText') as HTMLElement;
  const staText = root.querySelector('#staText') as HTMLElement;
  const thiText = root.querySelector('#thiText') as HTMLElement;
  const labText = root.querySelector('#labText') as HTMLElement;
  const xpText = root.querySelector('#xpText') as HTMLElement;
  const rotateGate = root.querySelector('#rotateGate') as HTMLElement;
  const toastEl = root.querySelector('#toast') as HTMLElement;
  const panelEl = root.querySelector('#panel') as HTMLElement;
  const tutorialEl = root.querySelector('#tutorial') as HTMLElement;
  const tutorialStarted = performance.now();
  const TUTORIAL_MS = 30_000;
  const menuEl = root.querySelector('#menu') as HTMLElement;
  const hotbarEl = root.querySelector('#hotbar') as HTMLElement;
  const reticle = root.querySelector('#reticle') as HTMLElement;
  const aimPathEl = root.querySelector('#aimPath') as SVGElement;
  let dragFrom = -1;
  const nativeBar = root.querySelector('#nativeBar') as HTMLElement;
  const gatherBar = root.querySelector('#gatherBar') as HTMLElement;
  const minimap = root.querySelector('#minimap') as HTMLCanvasElement;
  const minimapCtx = minimap.getContext('2d')!;
  const langBtn = root.querySelector('[data-act="lang"]') as HTMLButtonElement;
  const aimBtn = root.querySelector('[data-btn="aim"]') as HTMLButtonElement;

  function applyI18n() {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    langBtn.textContent = getLocale().toUpperCase();
  }
  applyI18n();

  function syncOrientation() {
    const portrait = window.innerHeight > window.innerWidth * 1.05;
    rotateGate.hidden = !portrait;
    root.classList.toggle('portrait-blocked', portrait);
    // Best-effort lock on supported mobile browsers
    const orient = (screen as Screen & { orientation?: { lock?: (o: string) => Promise<void> } }).orientation;
    if (!portrait && orient?.lock) {
      orient.lock('landscape').catch(() => {});
    }
  }
  syncOrientation();
  window.addEventListener('orientationchange', syncOrientation);
  window.addEventListener('resize', syncOrientation);

  langBtn.onclick = () => {
    const next: Locale = getLocale() === 'ru' ? 'en' : 'ru';
    setLocale(next);
    applyI18n();
  };
  root.querySelector('[data-act="bag"]')!.addEventListener('click', () => {
    game.command({ type: 'openPanel', panel: game.state.panel === 'inventory' ? null : 'inventory' });
  });
  root.querySelector('[data-act="menu"]')!.addEventListener('click', () => {
    game.command({ type: 'openPanel', panel: game.state.panel === 'pause' || game.state.panel === 'menu' ? (game.state.panel === 'menu' ? 'menu' : null) : 'pause' });
    if (game.state.panel === null && game.state.captureScore === 0 && !root.classList.contains('playing')) {
      game.command({ type: 'openPanel', panel: 'menu' });
    }
  });

  // stick — sprint when pushed to edge (Genshin-like)
  const stick = root.querySelector('#stick') as HTMLElement;
  const knob = root.querySelector('#knob') as HTMLElement;
  let stickId: number | null = null;
  const stickCenter = { x: 0, y: 0 };
  const setStick = (dx: number, dy: number) => {
    const max = 52;
    const len = Math.hypot(dx, dy);
    const clamp = len > max ? max / len : 1;
    const x = dx * clamp;
    const y = dy * clamp;
    knob.style.transform = `translate(${x}px, ${y}px)`;
    controls.stickX = x / max;
    controls.stickZ = -y / max;
    controls.sprint = len / max > 0.82;
  };
  stick.addEventListener('pointerdown', (e) => {
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    const r = stick.getBoundingClientRect();
    stickCenter.x = r.left + r.width / 2;
    stickCenter.y = r.top + r.height / 2;
    setStick(e.clientX - stickCenter.x, e.clientY - stickCenter.y);
  });
  stick.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    setStick(e.clientX - stickCenter.x, e.clientY - stickCenter.y);
  });
  const endStick = (e: PointerEvent) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    setStick(0, 0);
  };
  stick.addEventListener('pointerup', endStick);
  stick.addEventListener('pointercancel', endStick);

  const lookPad = root.querySelector('#lookPad') as HTMLElement;
  let lookId: number | null = null;
  let lastLX = 0;
  let lastLY = 0;
  lookPad.addEventListener('pointerdown', (e) => {
    lookId = e.pointerId;
    lookPad.setPointerCapture(e.pointerId);
    lastLX = e.clientX;
    lastLY = e.clientY;
  });
  lookPad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    controls.lookDx += (e.clientX - lastLX) * 0.0055;
    controls.lookDy += (e.clientY - lastLY) * 0.0055;
    lastLX = e.clientX;
    lastLY = e.clientY;
  });
  lookPad.addEventListener('pointerup', (e) => {
    if (e.pointerId === lookId) lookId = null;
  });

  let aimingHeld = false;
  root.querySelectorAll('[data-btn]').forEach((btn) => {
    const el = btn as HTMLButtonElement;
    const kind = el.dataset.btn!;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('on');
      if (kind === 'jump') controls.jump = true;
      if (kind === 'action') controls.action = true;
      if (kind === 'carry') game.command({ type: 'toggleCarryAdam' });
      if (kind === 'aim') {
        aimingHeld = true;
        controls.aim = true;
      }
    });
    el.addEventListener('pointerup', () => {
      el.classList.remove('on');
      if (kind === 'aim') {
        aimingHeld = false;
        controls.aim = false;
        game.command({ type: 'fire' });
      }
    });
  });

  function renderMenu() {
    menuEl.hidden = game.state.panel !== 'menu' && game.state.panel !== 'pause';
    if (menuEl.hidden) return;
    const paused = game.state.panel === 'pause';
    menuEl.className = `menu ${game.state.familyMode ? 'family' : ''}`;
    menuEl.innerHTML = `
      <div class="menu-card">
        <h1>${t('app.title')}</h1>
        <p>${t('app.subtitle')}</p>
        ${
          paused
            ? `<button data-m="resume">${t('menu.resume')}</button>
               <button data-m="craft">${t('btn.craft')}</button>
               <button data-m="build">${t('btn.build')}</button>
               <button data-m="view">${t('btn.view')}</button>
               <button data-m="mount">${t('btn.mount')}</button>
               <button data-m="crouch">${t('btn.crouch')}</button>
               <button data-m="carry">${t('btn.carry')}</button>
               <button data-m="legacy">${t('menu.legacy')}</button>`
            : `
          <button data-m="play-hero-moon">${t('menu.play')} — ${t('char.hero')} + ${t('char.adam')} / ${t('menu.map.moontrail')}</button>
          <button data-m="play-hero-fl">${t('menu.play')} — ${t('char.hero')} + ${t('char.adam')} / ${t('menu.map.florida')}</button>`
        }
        <label class="row"><input type="checkbox" id="fam" ${game.state.familyMode ? 'checked' : ''}/> ${t('menu.family')}</label>
        <label class="row">${t('menu.quality')}
          <select id="qual">
            <option value="low">${t('menu.quality.low')}</option>
            <option value="medium">${t('menu.quality.medium')}</option>
            <option value="high">${t('menu.quality.high')}</option>
          </select>
        </label>
        <button data-m="journal">${t('menu.journal')}</button>
        <button data-m="album">${t('menu.album')}</button>
        <button data-m="help">${t('menu.help')}</button>
        <button data-m="save">${t('menu.save')}</button>
        <p class="help" id="helpBox" hidden>${t('help.body')}</p>
        <p class="save" id="saveBox" hidden></p>
      </div>`;
    (menuEl.querySelector('#qual') as HTMLSelectElement).value = game.state.quality;
    menuEl.querySelector('#fam')!.addEventListener('change', (e) => {
      game.command({ type: 'setFamily', on: (e.target as HTMLInputElement).checked });
    });
    menuEl.querySelector('#qual')!.addEventListener('change', (e) => {
      game.command({ type: 'setQuality', q: (e.target as HTMLSelectElement).value as 'low' | 'medium' | 'high' });
    });
    menuEl.querySelectorAll('[data-m]').forEach((b) => {
      b.addEventListener('click', () => {
        const m = (b as HTMLElement).dataset.m!;
        if (m === 'resume') game.command({ type: 'openPanel', panel: null });
        if (m === 'play-hero-moon') game.command({ type: 'newGame', mapId: 'moontrail', character: 'hero' });
        if (m === 'play-hero-fl') game.command({ type: 'newGame', mapId: 'florida', character: 'hero' });
        if (m === 'carry') {
          game.command({ type: 'toggleCarryAdam' });
          game.command({ type: 'openPanel', panel: null });
        }
        if (m === 'help') (menuEl.querySelector('#helpBox') as HTMLElement).hidden = false;
        if (m === 'save') {
          game.command({ type: 'exportSave' });
          const box = menuEl.querySelector('#saveBox') as HTMLElement;
          box.hidden = false;
          box.textContent = game.state.saveCode;
        }
        if (m === 'journal') game.command({ type: 'openPanel', panel: 'journal' });
        if (m === 'album') game.command({ type: 'openPanel', panel: 'album' });
        if (m === 'craft') game.command({ type: 'openPanel', panel: 'craft' });
        if (m === 'build') {
          game.command({ type: 'openPanel', panel: 'build' });
          game.command({ type: 'buildSelect', id: 'foundation' });
        }
        if (m === 'view') {
          game.command({ type: 'setCameraMode', mode: game.state.cameraMode === 'third' ? 'first' : 'third' });
          game.command({ type: 'openPanel', panel: null });
        }
        if (m === 'mount') {
          if (game.state.player.mounted) game.command({ type: 'dismount' });
          else game.command({ type: 'mount' });
          game.command({ type: 'openPanel', panel: null });
        }
        if (m === 'crouch') {
          game.command({ type: 'crouch', on: !game.state.player.crouching });
          game.command({ type: 'openPanel', panel: null });
        }
        if (m === 'legacy') window.location.href = '../';
      });
    });
  }

  function renderPanel() {
    const p = game.state.panel;
    if (!p || p === 'menu' || p === 'pause') {
      panelEl.hidden = true;
      return;
    }
    panelEl.hidden = false;
    if (p === 'inventory') {
      panelEl.innerHTML = `<h3>${t('panel.inventory')}</h3><div class="grid">${game.state.inventory
        .map(
          (s, i) =>
            `<div class="cell" draggable="true" data-inv="${i}">${ITEMS[s.id].icon}<b>${s.qty}</b></div>`,
        )
        .join('')}</div><button data-x="1">✕</button>`;
      panelEl.querySelectorAll('[data-inv]').forEach((el) => {
        el.addEventListener('dragstart', (e) => {
          dragFrom = Number((el as HTMLElement).dataset.inv);
          (e as DragEvent).dataTransfer?.setData('text/plain', String(dragFrom));
        });
        el.addEventListener('dragover', (e) => e.preventDefault());
        el.addEventListener('drop', (e) => {
          e.preventDefault();
          const to = Number((el as HTMLElement).dataset.inv);
          const from = dragFrom >= 0 ? dragFrom : Number((e as DragEvent).dataTransfer?.getData('text/plain'));
          if (from >= 0 && to >= 0 && from !== to) game.command({ type: 'invMove', from, to });
          dragFrom = -1;
          renderPanel();
        });
      });
    } else if (p === 'craft' || p === 'blueprints') {
      panelEl.innerHTML = `<h3>${t('panel.craft')}</h3>${RECIPES.map((r) => {
        const miss = Object.entries(r.cost).filter(([id, q]) => (game.state.inventory.find((i) => i.id === id)?.qty ?? 0) < (q ?? 0));
        return `<button class="recipe ${miss.length ? 'miss' : ''}" data-r="${r.id}">${ITEMS[r.output].icon} ${r.output}</button>`;
      }).join('')}<button data-x="1">✕</button>`;
      panelEl.querySelectorAll('[data-r]').forEach((b) =>
        b.addEventListener('click', () => game.command({ type: 'craft', recipeId: (b as HTMLElement).dataset.r! })),
      );
    } else if (p === 'build') {
      panelEl.innerHTML = `<h3>${t('panel.build')}</h3>
        <div class="row">${BUILDABLES.map((b) => `<button data-b="${b.id}">${b.id}</button>`).join('')}</div>
        <div class="row">
          <button data-mat="wood">${t('mat.wood')}</button>
          <button data-mat="stone">${t('mat.stone')}</button>
          <button data-mat="metal">${t('mat.metal')}</button>
        </div>
        <div class="row build-actions">
          <button data-ba="place">${t('build.place')}</button>
          <button data-ba="rotate">${t('build.rotate')}</button>
          <button data-ba="ward">${t('build.ward')}</button>
          <button data-ba="cancel">${t('build.cancel')}</button>
        </div>`;
      panelEl.querySelectorAll('[data-b]').forEach((b) =>
        b.addEventListener('click', () => game.command({ type: 'buildSelect', id: (b as HTMLElement).dataset.b as never })),
      );
      panelEl.querySelectorAll('[data-mat]').forEach((b) =>
        b.addEventListener('click', () => game.command({ type: 'setMat', mat: (b as HTMLElement).dataset.mat as never })),
      );
      panelEl.querySelector('[data-ba="place"]')!.addEventListener('click', () => game.command({ type: 'buildPlace' }));
      panelEl.querySelector('[data-ba="rotate"]')!.addEventListener('click', () => game.command({ type: 'buildRotate' }));
      panelEl.querySelector('[data-ba="cancel"]')!.addEventListener('click', () => {
        game.command({ type: 'buildCancel' });
        game.command({ type: 'openPanel', panel: null });
      });
      panelEl.querySelector('[data-ba="ward"]')!.addEventListener('click', () => game.command({ type: 'toggleWard' }));
    } else if (p === 'journal') {
      panelEl.innerHTML = `<h3>${t('menu.journal')}</h3><ul>${game.state.journal.map((k) => `<li>${t(k)}</li>`).join('')}</ul><button data-x="1">✕</button>`;
    } else if (p === 'album') {
      const loc = getLocale();
      const unlocked = new Set(game.state.album);
      panelEl.innerHTML = `<h3>${t('menu.album')}</h3><div class="grid">${ALBUM_CARDS.map((c) => {
        const open = unlocked.has(c.id);
        const name = loc === 'ru' ? c.ru : c.en;
        return `<div class="cell ${open ? 'on' : 'locked'}">${open ? name : '?' }<small>${c.tag}</small></div>`;
      }).join('')}</div><button data-x="1">✕</button>`;
    }
    panelEl.querySelector('[data-x]')?.addEventListener('click', () => game.command({ type: 'openPanel', panel: null }));
  }

  function renderHotbar() {
    hotbarEl.innerHTML = game.state.hotbar
      .map((id, i) => {
        const on = i === game.state.hotbarIndex ? 'on' : '';
        return `<button class="hb ${on}" data-h="${i}">${id ? ITEMS[id].icon : '·'}<i>${i + 1}</i></button>`;
      })
      .join('');
    hotbarEl.querySelectorAll('[data-h]').forEach((b) =>
      b.addEventListener('click', () => game.command({ type: 'hotbar', slot: Number((b as HTMLElement).dataset.h) })),
    );
  }

  function renderNative() {
    // P0.3: no trader/native card during the first 30s tutorial window
    if (performance.now() - tutorialStarted < TUTORIAL_MS) {
      nativeBar.hidden = true;
      return;
    }
    const id = game.state.nearNativeId;
    if (!id) {
      nativeBar.hidden = true;
      return;
    }
    const n = game.state.npcs.find((x) => x.id === id);
    if (!n) {
      nativeBar.hidden = true;
      return;
    }
    nativeBar.hidden = false;
    const hpPct = Math.max(0, Math.min(100, (n.hp / n.maxHp) * 100));
    const canHire = !n.hostile && n.hiredT <= 0 && n.role !== 'child' && n.role !== 'elder';
    const stance = n.hostile
      ? t('native.mood.hostile')
      : n.hiredT > 0
        ? t('native.mood.hired')
        : t('native.mood.' + n.mood);
    nativeBar.innerHTML = `
      <div class="native-card ${n.hostile ? 'hostile' : n.hiredT > 0 ? 'hired' : ''}">
        <b>${t('native.' + n.role)}</b> · ${stance}
        <div class="native-hp"><i style="width:${hpPct}%"></i></div>
        <div class="row">
          <button data-na="trade" ${n.hostile ? 'disabled' : ''}>${t('native.trade')}</button>
          <button data-na="hire" title="${t('toast.native_no_hire')}" ${canHire ? '' : 'disabled'}>${t('native.hire')}</button>
          <button data-na="fight">${t('native.fight')}</button>
          <button data-na="raid">${t('native.raid')}</button>
          <button data-na="gift" ${n.hostile ? 'disabled' : ''}>${t('native.gift')}</button>
        </div>
      </div>`;
    nativeBar.querySelectorAll('[data-na]').forEach((b) =>
      b.addEventListener('click', () =>
        game.command({
          type: 'nativeAct',
          act: (b as HTMLElement).dataset.na as 'trade' | 'hire' | 'gift' | 'care' | 'fight' | 'raid',
        }),
      ),
    );
  }

  function renderGather() {
    const id = game.state.nearResourceId;
    // Prefer gather prompt when a matching tool is out (natives stay in nativeBar)
    if (!id) {
      gatherBar.hidden = true;
      return;
    }
    const n = game.state.resources.find((x) => x.id === id);
    if (!n || n.hp <= 0) {
      gatherBar.hidden = true;
      return;
    }
    gatherBar.hidden = false;
    const pct = Math.round((n.hp / n.maxHp) * 100);
    gatherBar.innerHTML = `
      <div class="gather-card">
        <b>${t('gather.' + n.kind)}</b>
        <div class="gather-hp"><i style="width:${pct}%"></i></div>
      </div>`;
  }

  function drawMinimap(g: Game) {
    const ctx = minimapCtx;
    const w = minimap.width;
    const h = minimap.height;
    const cx = w / 2;
    const cy = h / 2;
    const range = 110; // world metres shown
    const scale = (w * 0.46) / range;
    const px = g.state.player.position.x;
    const pz = g.state.player.position.z;
    const yaw = g.state.player.yaw;

    const toMap = (x: number, z: number) => {
      const dx = x - px;
      const dz = z - pz;
      // rotate so "up" on map = player facing
      const c = Math.cos(-yaw);
      const s = Math.sin(-yaw);
      const rx = dx * c - dz * s;
      const rz = dx * s + dz * c;
      return { x: cx + rx * scale, y: cy - rz * scale };
    };

    ctx.clearRect(0, 0, w, h);
    // disc background
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#1a2a1c';
    ctx.fillRect(0, 0, w, h);

    // soft grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i++) {
      const o = i * 22;
      ctx.beginPath();
      ctx.moveTo(0, cy + o);
      ctx.lineTo(w, cy + o);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + o, 0);
      ctx.lineTo(cx + o, h);
      ctx.stroke();
    }

    // lake
    const lake = toMap(g.state.lake.x, g.state.lake.z);
    const lakeR = 92 * scale;
    ctx.fillStyle = 'rgba(42, 120, 150, 0.75)';
    ctx.beginPath();
    ctx.arc(lake.x, lake.y, lakeR, 0, Math.PI * 2);
    ctx.fill();

    // camp ward ring
    const camp = toMap(g.state.camp.x, g.state.camp.z);
    ctx.strokeStyle = 'rgba(196,161,90,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(camp.x, camp.y, g.state.ward.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c4a15a';
    ctx.beginPath();
    ctx.arc(camp.x, camp.y, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // resources (sampled for perf)
    const res = g.state.resources;
    const step = Math.max(1, Math.floor(res.length / 80));
    for (let i = 0; i < res.length; i += step) {
      const n = res[i];
      if (n.hp <= 0) continue;
      if (Math.hypot(n.x - px, n.z - pz) > range) continue;
      const m = toMap(n.x, n.z);
      ctx.fillStyle =
        n.kind === 'tree' ? '#3a7a38' : n.kind === 'stone' ? '#9a9a96' : n.kind === 'fiber' ? '#6aaa48' : '#8a6a40';
      ctx.fillRect(m.x - 1.2, m.y - 1.2, 2.4, 2.4);
    }

    // animals / birds / crocs
    for (const a of g.state.animals) {
      if (Math.hypot(a.x - px, a.z - pz) > range) continue;
      const m = toMap(a.x, a.z);
      const bird = ['bird', 'ibis', 'heron', 'pelican', 'flamingo', 'peacock'].includes(a.kind);
      const croc = a.kind === 'crocodile' || a.kind === 'alligator';
      const water = a.kind === 'fish' || a.kind === 'manatee';
      ctx.fillStyle = bird ? '#e8e8f0' : croc ? '#2f5a28' : water ? '#3a9aaa' : '#a07840';
      ctx.beginPath();
      ctx.arc(m.x, m.y, bird ? 1.4 : croc ? 2.4 : 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // natives
    for (const n of g.state.npcs) {
      if (Math.hypot(n.x - px, n.z - pz) > range) continue;
      const m = toMap(n.x, n.z);
      ctx.fillStyle = n.hostile ? '#d4543a' : n.hiredT > 0 ? '#7dba6a' : '#d4a060';
      ctx.fillRect(m.x - 1.6, m.y - 1.6, 3.2, 3.2);
    }

    // horses
    for (const h of g.state.horses) {
      if (h.mounted) continue;
      if (Math.hypot(h.x - px, h.z - pz) > range) continue;
      const m = toMap(h.x, h.z);
      ctx.fillStyle = '#6b4a32';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Adam
    const ad = g.state.companion;
    if (!ad.carried) {
      const m = toMap(ad.x, ad.z);
      ctx.fillStyle = '#f0a050';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // player arrow (always center, facing up)
    ctx.fillStyle = '#eef3ea';
    ctx.strokeStyle = '#c4a15a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx + 5, cy + 5);
    ctx.lineTo(cx, cy + 2);
    ctx.lineTo(cx - 5, cy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // outer ring
    ctx.strokeStyle = 'rgba(196,161,90,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
    ctx.stroke();
  }

  let lastPanel: string | null = null;
  renderMenu();

  return {
    root,
    controls,
    setFps(n) {
      fpsEl.textContent = String(n);
    },
    setPos() {},
    setMode() {},
    setCharacter() {},
    setScore(n) {
      scoreEl.textContent = String(n);
    },
    toast(key, args) {
      toastEl.hidden = false;
      toastEl.textContent = fmt(key, args);
      window.setTimeout(() => {
        toastEl.hidden = true;
      }, 2200);
    },
    refreshText: applyI18n,
    render(g) {
      if (g.state.panel !== lastPanel) {
        lastPanel = g.state.panel;
        renderMenu();
        renderPanel();
      } else if (g.state.panel === 'inventory' || g.state.panel === 'craft' || g.state.panel === 'build') {
        renderPanel();
      }
      renderHotbar();
      renderNative();
      renderGather();
      if (g.state.panel !== 'menu') drawMinimap(g);
      const vv = g.state.vitals;
      lvlEl.textContent = String(vv.level);
      scoreEl.textContent = String(g.state.captureScore);
      const hpPct = Math.max(0, Math.min(100, (vv.hp / vv.maxHp) * 100));
      const staPct = Math.max(0, Math.min(100, (vv.stamina / vv.maxStamina) * 100));
      const thiPct = Math.max(0, Math.min(100, vv.thirst));
      const labPct = Math.max(0, Math.min(100, (g.state.labor.points / g.state.labor.max) * 100));
      const xpPct = Math.max(0, Math.min(100, (vv.xp / vv.xpToNext) * 100));
      hpFill.style.width = `${hpPct}%`;
      staFill.style.width = `${staPct}%`;
      thiFill.style.width = `${thiPct}%`;
      labFill.style.width = `${labPct}%`;
      xpFill.style.width = `${xpPct}%`;
      hpText.textContent = `${Math.round(vv.hp)}/${vv.maxHp}`;
      staText.textContent = `${Math.round(vv.stamina)}/${vv.maxStamina}`;
      thiText.textContent = `${Math.round(vv.thirst)}`;
      labText.textContent = `${Math.round(g.state.labor.points)}`;
      xpText.textContent = `${Math.round(vv.xp)}/${vv.xpToNext}`;
      const tool = g.state.hotbar[g.state.hotbarIndex];
      const ranged = tool === 'dart_rifle' || tool === 'net_gun' || tool === 'lasso';
      aimBtn.style.display = ranged ? 'grid' : 'none';
      reticle.hidden = !g.state.player.aiming;
      // Aim trajectory polyline (screen-space approximation along path length)
      if (g.state.player.aiming && g.state.aimPath.length > 2) {
        aimPathEl.style.display = 'block';
        const w = window.innerWidth;
        const h = window.innerHeight;
        aimPathEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
        const pts = g.state.aimPath
          .map((p, i) => {
            const t = i / Math.max(1, g.state.aimPath.length - 1);
            const x = w * 0.5 + (p.x - g.state.player.position.x) * 6;
            const y = h * 0.42 - (p.y - g.state.player.position.y) * 10 - t * 20;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ');
        aimPathEl.innerHTML = `<polyline points="${pts}" fill="none" stroke="rgba(255,230,160,0.85)" stroke-width="2" stroke-dasharray="4 3"/>`;
      } else {
        aimPathEl.style.display = 'none';
        aimPathEl.innerHTML = '';
      }
      root.classList.toggle('family', g.state.familyMode);
      root.classList.toggle('playing', g.state.panel !== 'menu');
      const tutOn = performance.now() - tutorialStarted < TUTORIAL_MS && g.state.panel === null;
      tutorialEl.hidden = !tutOn;
      if (aimingHeld) g.command({ type: 'aim', on: true });
    },
  };
}
