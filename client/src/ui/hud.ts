import { t, getLocale, setLocale, type Locale } from '../i18n';

export interface HudHandles {
  root: HTMLElement;
  setFps(n: number): void;
  setPos(x: number, z: number): void;
  setMode(mode: 'third' | 'first'): void;
  setCharacter(id: 'jacqueline' | 'adam'): void;
  controls: {
    jump: boolean;
    crouch: boolean;
    sprint: boolean;
    action: boolean;
    toggleView: boolean;
    swapChar: boolean;
    stickX: number;
    stickZ: number;
    lookDx: number;
    lookDy: number;
  };
  refreshText(): void;
}

export function mountHud(parent: HTMLElement): HudHandles {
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
        <a class="chip" data-i18n="menu.legacy" href="../" rel="noopener"></a>
      </div>
    </header>
    <div class="stats">
      <span><b data-i18n="hud.fps"></b> <i id="fps">0</i></span>
      <span><b data-i18n="hud.pos"></b> <i id="pos">0,0</i></span>
      <span id="mode"></span>
      <span id="hero"></span>
    </div>
    <p class="hint" data-i18n="hint.move"></p>
    <p class="hint desk" data-i18n="hint.desktop"></p>

    <div class="stick" id="stick">
      <div class="knob" id="knob"></div>
    </div>
    <div class="look-pad" id="lookPad"></div>

    <div class="btn-col">
      <button type="button" class="pad-btn" data-btn="jump" data-i18n="btn.jump"></button>
      <button type="button" class="pad-btn" data-btn="action" data-i18n="btn.action"></button>
      <button type="button" class="pad-btn" data-btn="view" data-i18n="btn.view"></button>
      <button type="button" class="pad-btn hold" data-btn="sprint" data-i18n="btn.sprint"></button>
      <button type="button" class="pad-btn hold" data-btn="crouch" data-i18n="btn.crouch"></button>
      <button type="button" class="pad-btn" data-btn="swap" data-i18n="btn.swap"></button>
    </div>
  `;
  parent.appendChild(root);

  const controls = {
    jump: false,
    crouch: false,
    sprint: false,
    action: false,
    toggleView: false,
    swapChar: false,
    stickX: 0,
    stickZ: 0,
    lookDx: 0,
    lookDy: 0,
  };

  const fpsEl = root.querySelector('#fps') as HTMLElement;
  const posEl = root.querySelector('#pos') as HTMLElement;
  const modeEl = root.querySelector('#mode') as HTMLElement;
  const heroEl = root.querySelector('#hero') as HTMLElement;
  const langBtn = root.querySelector('[data-act="lang"]') as HTMLButtonElement;

  function applyI18n() {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    langBtn.textContent = getLocale().toUpperCase();
  }
  applyI18n();

  langBtn.addEventListener('click', () => {
    const next: Locale = getLocale() === 'ru' ? 'en' : 'ru';
    setLocale(next);
    applyI18n();
  });

  // Virtual stick
  const stick = root.querySelector('#stick') as HTMLElement;
  const knob = root.querySelector('#knob') as HTMLElement;
  let stickId: number | null = null;
  const stickCenter = { x: 0, y: 0 };

  function setStick(dx: number, dy: number) {
    const max = 48;
    const len = Math.hypot(dx, dy);
    const s = len > max ? max / len : 1;
    const x = dx * s;
    const y = dy * s;
    knob.style.transform = `translate(${x}px, ${y}px)`;
    controls.stickX = x / max;
    controls.stickZ = -y / max;
  }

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

  // Look pad (right half)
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
  const endLook = (e: PointerEvent) => {
    if (e.pointerId !== lookId) return;
    lookId = null;
  };
  lookPad.addEventListener('pointerup', endLook);
  lookPad.addEventListener('pointercancel', endLook);

  root.querySelectorAll('[data-btn]').forEach((btn) => {
    const el = btn as HTMLButtonElement;
    const kind = el.dataset.btn!;
    const hold = el.classList.contains('hold');
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      if (kind === 'jump') controls.jump = true;
      if (kind === 'action') controls.action = true;
      if (kind === 'view') controls.toggleView = true;
      if (kind === 'swap') controls.swapChar = true;
      if (kind === 'sprint') controls.sprint = true;
      if (kind === 'crouch') controls.crouch = true;
      el.classList.add('on');
    });
    const up = () => {
      if (hold) {
        if (kind === 'sprint') controls.sprint = false;
        if (kind === 'crouch') controls.crouch = false;
      }
      el.classList.remove('on');
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });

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
    refreshText: applyI18n,
  };
}
