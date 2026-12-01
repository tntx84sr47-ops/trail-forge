import { t, getLocale, setLocale, type Locale } from '../i18n';
import { ITEMS } from '../data/items';
import { RECIPES } from '../data/recipes';
import { BUILDABLES } from '../data/buildables';
import type { Game } from '../mock-game';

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
  setCharacter(id: 'jacqueline' | 'adam'): void;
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
    <header class="topbar">
      <div>
        <div class="brand" data-i18n="app.title"></div>
        <div class="sub" data-i18n="app.subtitle"></div>
      </div>
      <div class="top-actions">
        <button type="button" class="chip" data-act="lang">EN</button>
        <button type="button" class="chip" data-act="pause" data-i18n="btn.pause"></button>
        <a class="chip" data-i18n="menu.legacy" href="../" rel="noopener"></a>
      </div>
    </header>
    <div class="stats">
      <span><b data-i18n="hud.fps"></b> <i id="fps">0</i></span>
      <span><b data-i18n="hud.pos"></b> <i id="pos">0,0</i></span>
      <span id="mode"></span>
      <span id="hero"></span>
      <span><b data-i18n="hud.score"></b> <i id="score">0</i></span>
    </div>
    <p class="hint" data-i18n="hint.move"></p>
    <p class="hint desk" data-i18n="hint.desktop"></p>
    <div id="toast" class="toast" hidden></div>
    <div id="reticle" class="reticle" hidden></div>
    <div id="traj" class="traj" hidden></div>

    <div class="hotbar" id="hotbar"></div>

    <div class="stick" id="stick"><div class="knob" id="knob"></div></div>
    <div class="look-pad" id="lookPad"></div>
    <div class="btn-col">
      <button type="button" class="pad-btn" data-btn="jump" data-i18n="btn.jump"></button>
      <button type="button" class="pad-btn" data-btn="action" data-i18n="btn.action"></button>
      <button type="button" class="pad-btn hold" data-btn="aim" data-i18n="btn.aim"></button>
      <button type="button" class="pad-btn hold" data-btn="sprint" data-i18n="btn.sprint"></button>
      <button type="button" class="pad-btn hold" data-btn="crouch" data-i18n="btn.crouch"></button>
      <button type="button" class="pad-btn" data-btn="view" data-i18n="btn.view"></button>
      <button type="button" class="pad-btn" data-btn="mount" data-i18n="btn.mount"></button>
      <button type="button" class="pad-btn" data-btn="swap" data-i18n="btn.swap"></button>
      <button type="button" class="pad-btn" data-btn="inv" data-i18n="btn.inv"></button>
      <button type="button" class="pad-btn" data-btn="craft" data-i18n="btn.craft"></button>
      <button type="button" class="pad-btn" data-btn="build" data-i18n="btn.build"></button>
    </div>

    <div id="panel" class="panel" hidden></div>
    <div id="menu" class="menu"></div>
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
  const posEl = root.querySelector('#pos') as HTMLElement;
  const modeEl = root.querySelector('#mode') as HTMLElement;
  const heroEl = root.querySelector('#hero') as HTMLElement;
  const scoreEl = root.querySelector('#score') as HTMLElement;
  const toastEl = root.querySelector('#toast') as HTMLElement;
  const panelEl = root.querySelector('#panel') as HTMLElement;
  const menuEl = root.querySelector('#menu') as HTMLElement;
  const hotbarEl = root.querySelector('#hotbar') as HTMLElement;
  const reticle = root.querySelector('#reticle') as HTMLElement;
  const traj = root.querySelector('#traj') as HTMLElement;
  const langBtn = root.querySelector('[data-act="lang"]') as HTMLButtonElement;

  function applyI18n() {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    langBtn.textContent = getLocale().toUpperCase();
  }
  applyI18n();
  langBtn.onclick = () => {
    const next: Locale = getLocale() === 'ru' ? 'en' : 'ru';
    setLocale(next);
    applyI18n();
  };
  root.querySelector('[data-act="pause"]')!.addEventListener('click', () => {
    game.command({ type: 'openPanel', panel: game.state.panel === 'pause' ? null : 'pause' });
  });

  // stick + look (same as before)
  const stick = root.querySelector('#stick') as HTMLElement;
  const knob = root.querySelector('#knob') as HTMLElement;
  let stickId: number | null = null;
  const stickCenter = { x: 0, y: 0 };
  const setStick = (dx: number, dy: number) => {
    const max = 48;
    const len = Math.hypot(dx, dy) || 1;
    const s = Math.min(1, max / Math.max(len, 1));
    const x = dx * (len > max ? max / len : 1);
    const y = dy * (len > max ? max / len : 1);
    knob.style.transform = `translate(${x}px, ${y}px)`;
    controls.stickX = (dx * s) / max;
    controls.stickZ = -(dy * s) / max;
    if (len <= max) {
      controls.stickX = dx / max;
      controls.stickZ = -dy / max;
    }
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
    controls.lookDx += (e.clientX - lastLX) * 0.005;
    controls.lookDy += (e.clientY - lastLY) * 0.005;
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
    const hold = el.classList.contains('hold') || kind === 'aim';
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('on');
      if (kind === 'jump') controls.jump = true;
      if (kind === 'action') controls.action = true;
      if (kind === 'view') controls.toggleView = true;
      if (kind === 'swap') controls.swapChar = true;
      if (kind === 'sprint') controls.sprint = true;
      if (kind === 'crouch') controls.crouch = true;
      if (kind === 'aim') {
        aimingHeld = true;
        controls.aim = true;
      }
      if (kind === 'mount') controls.mount = true;
      if (kind === 'inv') game.command({ type: 'openPanel', panel: game.state.panel === 'inventory' ? null : 'inventory' });
      if (kind === 'craft') game.command({ type: 'openPanel', panel: game.state.panel === 'craft' ? null : 'craft' });
      if (kind === 'build') {
        game.command({ type: 'openPanel', panel: 'build' });
        game.command({ type: 'buildSelect', id: 'foundation' });
      }
    });
    el.addEventListener('pointerup', () => {
      el.classList.remove('on');
      if (kind === 'sprint') controls.sprint = false;
      if (kind === 'crouch') controls.crouch = false;
      if (kind === 'aim') {
        aimingHeld = false;
        controls.aim = false;
        game.command({ type: 'fire' });
      }
      void hold;
    });
  });

  function renderMenu() {
    menuEl.hidden = game.state.panel !== 'menu' && game.state.panel !== 'pause';
    if (menuEl.hidden) return;
    const paused = game.state.panel === 'pause';
    menuEl.className = `menu ${game.state.familyMode ? 'family' : ''}`;
    menuEl.innerHTML = `
      <div class="menu-card">
        <h1 data-i18n="app.title">${t('app.title')}</h1>
        <p>${t('app.subtitle')}</p>
        ${
          paused
            ? `<button data-m="resume">${t('menu.resume')}</button>`
            : `
          <button data-m="play-jac-moon">${t('menu.play')} — ${t('char.jacqueline')} / ${t('menu.map.moontrail')}</button>
          <button data-m="play-adam-moon">${t('menu.play')} — ${t('char.adam')} / ${t('menu.map.moontrail')}</button>
          <button data-m="play-jac-fl">${t('menu.play')} — ${t('char.jacqueline')} / ${t('menu.map.florida')}</button>`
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
        <a class="chip" href="../">${t('menu.legacy')}</a>
        <p class="help" id="helpBox" hidden>${t('help.body')}</p>
        <p class="save" id="saveBox" hidden></p>
      </div>`;
    (menuEl.querySelector('#qual') as HTMLSelectElement).value = game.state.quality;
    menuEl.querySelector('#fam')!.addEventListener('change', (e) => {
      game.command({ type: 'setFamily', on: (e.target as HTMLInputElement).checked });
      root.classList.toggle('family', game.state.familyMode);
    });
    menuEl.querySelector('#qual')!.addEventListener('change', (e) => {
      game.command({ type: 'setQuality', q: (e.target as HTMLSelectElement).value as 'low' | 'medium' | 'high' });
    });
    menuEl.querySelectorAll('[data-m]').forEach((b) => {
      b.addEventListener('click', () => {
        const m = (b as HTMLElement).dataset.m!;
        if (m === 'resume') game.command({ type: 'openPanel', panel: null });
        if (m === 'play-jac-moon') game.command({ type: 'newGame', mapId: 'moontrail', character: 'jacqueline' });
        if (m === 'play-adam-moon') game.command({ type: 'newGame', mapId: 'moontrail', character: 'adam' });
        if (m === 'play-jac-fl') game.command({ type: 'newGame', mapId: 'florida', character: 'jacqueline' });
        if (m === 'help') (menuEl.querySelector('#helpBox') as HTMLElement).hidden = false;
        if (m === 'save') {
          game.command({ type: 'exportSave' });
          const box = menuEl.querySelector('#saveBox') as HTMLElement;
          box.hidden = false;
          box.textContent = game.state.saveCode;
        }
        if (m === 'journal') game.command({ type: 'openPanel', panel: 'journal' });
        if (m === 'album') game.command({ type: 'openPanel', panel: 'album' });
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
        .map((s) => `<div class="cell">${ITEMS[s.id].icon}<b>${s.qty}</b></div>`)
        .join('')}</div><button data-x="1">✕</button>`;
    } else if (p === 'craft' || p === 'blueprints') {
      panelEl.innerHTML = `<h3>${t('panel.craft')}</h3>${RECIPES.map((r) => {
        const miss = Object.entries(r.cost).filter(([id, q]) => (game.state.inventory.find((i) => i.id === id)?.qty ?? 0) < (q ?? 0));
        return `<button class="recipe ${miss.length ? 'miss' : ''}" data-r="${r.id}">${ITEMS[r.output].icon} ${r.output} ${miss.length ? '· !' : ''}</button>`;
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
      panelEl.innerHTML = `<h3>${t('menu.album')}</h3><div class="grid">${game.state.album.map((k) => `<div class="cell">${k}</div>`).join('') || '—'}</div><button data-x="1">✕</button>`;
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

  let lastPanel: string | null = null;
  renderMenu();
  return {
    root,
    controls,
    setFps(n) {
      fpsEl.textContent = String(n);
    },
    setPos(x, z) {
      posEl.textContent = `${x.toFixed(0)}, ${z.toFixed(0)}`;
    },
    setMode(mode) {
      modeEl.textContent = t(mode === 'third' ? 'hud.mode.third' : 'hud.mode.first');
    },
    setCharacter(id) {
      heroEl.textContent = `${t('hud.character')}: ${t(id === 'jacqueline' ? 'char.jacqueline' : 'char.adam')}`;
    },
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
      reticle.hidden = !g.state.player.aiming;
      traj.hidden = !g.state.player.aiming;
      root.classList.toggle('family', g.state.familyMode);
      root.classList.toggle('playing', g.state.panel !== 'menu');
      if (aimingHeld) g.command({ type: 'aim', on: true });
    },
  };
}
