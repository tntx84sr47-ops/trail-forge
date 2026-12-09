/* S1 screens: title, "who is playing", character creator, new world, join. Plain DOM, no THREE until the creator opens.
   Every screen is a function that resolves with the player's choice; the order of screens lives in flow.ts. */
import './start.css';
import { companionFeatureOn } from '../../../shared/companion-feature.ts'; // LEAD
import texts from '../../../data/story/start.json';
import {
  APPEARANCE_LIMITS,
  PALETTES,
  STARTER_HATS,
  bodyKind,
  decodeAppearance,
  defaultAppearance,
  randomAppearance,
  sanitizeAppearance,
  BODY_KINDS,
  type Appearance,
  type AppearanceKey,
} from '../../../shared/appearance.ts';
import { getLocale, setLocale, type Locale } from '../i18n';
import { ADULT_AGE, AGE_MAX, AGE_MIN, NAME_MAX, cleanName, kindForAge, type DeviceProfile, type ProfileKind } from './profiles';
import { normalizeCode } from '../net/tf-client';
import { usageOf } from '../hosted-worlds'; // ==== LEAD ==== ORPHAN-1
import { looksUnused } from '../../../shared/world-hint.ts'; // ==== LEAD ==== ORPHAN-1


type Tx = Record<string, unknown>;

/** Text from data/story/start.json by dotted path, in the current language. */
export function tx(path: string): string {
  let n: unknown = texts;
  for (const k of path.split('.')) n = (n as Tx | undefined)?.[k];
  const o = n as { ru?: string; en?: string } | undefined;
  return (getLocale() === 'en' ? o?.en : o?.ru) ?? o?.en ?? path;
}
/** Short labels that are not in the story file. */
export const L = (ru: string, en: string) => (getLocale() === 'en' ? en : ru);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '', attrs: Record<string, string> = {}): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}
const btn = (label: string, cls = '', id = '') => {
  const b = el('button', `st-btn ${cls}`.trim(), label, { type: 'button' });
  if (id) b.id = id;
  return b;
};

export interface Shell {
  root: HTMLElement;
  show(screen: HTMLElement): void;
  close(): void;
}

/** The full-screen layer. It sits above the loading cover and is removed before the game starts. */
export function mountShell(): Shell {
  const root = el('div', 'st-root', '', { id: 'start-root' });
  root.style.backgroundImage = 'url(./assets/screens/title_background.jpg)';
  document.body.appendChild(root);
  return {
    root,
    show(screen) {
      root.querySelectorAll('.st-screen').forEach((n) => n.remove());
      root.appendChild(screen);
    },
    close() {
      root.remove();
    },
  };
}

function screen(): HTMLElement {
  return el('div', 'st-screen');
}
function topBar(title: string, back?: () => void): HTMLElement {
  const t = el('div', 'st-top');
  t.appendChild(el('h2', '', title));
  if (back) {
    const x = btn('\u2715', 'st-x ghost', 'st-back');
    x.setAttribute('aria-label', L('Назад', 'Back'));
    x.onclick = back;
    t.appendChild(x);
  }
  return t;
}

/* ---------- title ---------- */

export type TitleChoice = 'continue' | 'worlds' | 'new' | 'join' | 'settings' | 'who';

export function screenTitle(sh: Shell, o: { profile: DeviceProfile | null; canContinue: boolean; notice?: string; worldCount?: number }): Promise<TitleChoice> {
  return new Promise((res) => {
    const s = screen();
    s.appendChild(el('h1', 'st-logo', 'Trail Frontier'));
    s.appendChild(el('p', 'st-sub', tx('title.subtitle')));
    const col = el('div', 'st-col');
    const items: [TitleChoice, string, string, string][] = [
      ['continue', tx('title.continue'), 'primary', 'st-continue'],
      ['worlds', `${L('Мои миры', 'My worlds')} (${o.worldCount ?? 0})`, '', 'st-worlds'], // LEAD S-b6a5199: shown when the family keeps 2+ worlds
      ['new', tx('title.new_world'), '', 'st-new'],
      ['join', tx('title.join'), '', 'st-join'],
      ['settings', tx('title.settings'), 'ghost', 'st-settings'],
    ];
    for (const [k, label, cls, id] of items) {
      if (k === 'continue' && !o.canContinue) continue;
      if (k === 'worlds' && (o.worldCount ?? 0) < 2) continue;
      const b = btn(label, cls, id);
      b.onclick = () => res(k);
      col.appendChild(b);
    }
    s.appendChild(col);
    const who = btn(o.profile ? `${o.profile.name}  \u25BE` : tx('profiles.who'), 'ghost sm', 'st-who');
    who.style.cssText = 'position:absolute;right:18px;bottom:max(14px,env(safe-area-inset-bottom));max-width:48vw;overflow:hidden;text-overflow:ellipsis';
    who.onclick = () => res('who');
    s.appendChild(who);
    if (o.notice) s.appendChild(el('div', 'st-banner', o.notice, { id: 'st-notice', role: 'status' }));
    sh.show(s);
  });
}

/* ---------- who is playing ---------- */

export type ProfileChoice =
  | { k: 'pick'; id: string }
  | { k: 'edit'; id: string }
  | { k: 'delete'; id: string }
  | { k: 'new'; preset: 'dad' | 'jacqueline' | 'adam' | 'guest' | 'other' }
  | { k: 'back' };

export function screenProfiles(sh: Shell, o: { list: DeviceProfile[]; active: string | null; canBack: boolean }): Promise<ProfileChoice> {
  return new Promise((res) => {
    const s = screen();
    s.appendChild(topBar(tx('profiles.who'), o.canBack ? () => res({ k: 'back' }) : undefined));
    const sc = el('div', 'st-scroll');
    const cards = el('div', 'st-cards');
    for (const p of o.list) {
      const card = el('div', `st-card${p.id === o.active ? ' active' : ''}`, '', { 'data-id': p.id });
      const a = decodeAppearance(p.app) ?? defaultAppearance();
      const dot = el('div', 'dot');
      dot.style.background = PALETTES.top[a.top] ?? '#888';
      card.appendChild(dot);
      card.appendChild(el('div', 'nm', p.name));
      card.appendChild(el('div', 'kd', p.kind === 'adult' ? tx('creator.body_adult') : p.kind === 'child' ? tx('creator.body_child') : p.kind === 'toddler' ? tx('creator.body_toddler') : tx('profiles.guest')));
      const play = btn(L('Играть', 'Play'), 'primary sm');
      play.classList.add('st-pick');
      play.onclick = () => res({ k: 'pick', id: p.id });
      card.appendChild(play);
      const row = el('div', 'st-row');
      const ed = btn(tx('profiles.edit'), 'ghost sm');
      ed.onclick = () => res({ k: 'edit', id: p.id });
      const del = btn('\u2715', 'ghost sm st-del');
      del.setAttribute('aria-label', tx('profiles.delete'));
      let armed = false;
      del.onclick = () => {
        if (!armed) {
          armed = true;
          del.textContent = tx('profiles.delete') + '?';
          return;
        }
        res({ k: 'delete', id: p.id });
      };
      row.append(ed, del);
      card.appendChild(row);
      cards.appendChild(card);
    }
    const add = btn('+ ' + tx('profiles.new'), 'sm', 'st-newprofile');
    add.style.minHeight = '96px';
    const presets = el('div', 'st-row');
    presets.style.cssText = 'margin-top:12px;display:none';
    const mk = (id: 'dad' | 'jacqueline' | 'adam' | 'guest' | 'other', label: string) => {
      const b = btn(label, 'sm');
      b.dataset.preset = id;
      b.onclick = () => res({ k: 'new', preset: id });
      presets.appendChild(b);
    };
    mk('dad', tx('profiles.dad'));
    mk('jacqueline', tx('profiles.jacqueline'));
    mk('adam', tx('profiles.adam'));
    mk('guest', tx('profiles.guest'));
    mk('other', L('Другое имя', 'Other name'));
    add.onclick = () => {
      presets.style.display = 'flex';
      add.style.display = 'none';
    };
    if (!o.list.length) {
      presets.style.display = 'flex';
      add.style.display = 'none';
    }
    cards.appendChild(add);
    sc.append(cards, presets);
    s.appendChild(sc);
    sh.show(s);
  });
}

/* ---------- age (J1 #10): asked once, when a profile is created ---------- */

/** "How old are you?" A stepper with big buttons (no keyboard needed). null: backed out. */
export function screenAge(sh: Shell, o: { start: number }): Promise<number | null> {
  return new Promise((res) => {
    const s = screen();
    s.appendChild(topBar(tx('age.title'), () => res(null)));
    const sc = el('div', 'st-scroll');
    sc.appendChild(el('p', 'st-note', tx('age.hint')));
    let age = Math.min(AGE_MAX, Math.max(AGE_MIN, Math.round(o.start)));
    const row = el('div', 'st-row');
    row.style.cssText = 'align-items:center;justify-content:center;gap:16px;margin:12px 0';
    const val = el('div', 'nm', '', { id: 'age-val' });
    val.style.cssText = 'font-size:40px;min-width:120px;text-align:center';
    const note = el('p', 'st-note', '', { id: 'age-note' });
    const show = () => {
      val.textContent = `${age} ${tx('age.years')}`;
      note.textContent = tx(`age.${kindForAge(age)}`);
    };
    const step = (d: number, label: string, id: string) => {
      const b = btn(label, 'sm', id);
      b.style.minWidth = '72px';
      b.style.minHeight = '72px';
      b.style.fontSize = '34px';
      b.onclick = () => {
        age = Math.min(AGE_MAX, Math.max(AGE_MIN, age + d));
        show();
      };
      return b;
    };
    row.append(step(-1, '\u2212', 'age-minus'), val, step(1, '+', 'age-plus'));
    const quick = el('div', 'st-row');
    for (const n of [3, 9, 14, ADULT_AGE + 2]) {
      const q = btn(String(n), 'ghost sm');
      q.dataset.age = String(n);
      q.onclick = () => {
        age = n;
        show();
      };
      quick.appendChild(q);
    }
    const ok = btn(tx('age.ok'), 'primary', 'age-ok');
    ok.onclick = () => res(age);
    sc.append(row, quick, note, ok);
    s.appendChild(sc);
    show();
    sh.show(s);
  });
}

/* ---------- character creator ---------- */

export interface CreatorResult {
  name: string;
  app: Appearance;
}

interface Row {
  key: AppearanceKey;
  label: string;
  kind: 'palette' | 'chips' | 'toggle' | 'body';
  /** Parts the game cannot draw yet: stored and shown to others later (T-13 art). */
  soon?: boolean;
}

export async function openCreator(
  sh: Shell,
  o: { name: string; app: Appearance; kind: ProfileKind; title?: string; mode?: 'create' | 'wardrobe'; lockName?: boolean },
): Promise<CreatorResult | null> {
  const { mountPreview } = await import('./preview');
  return new Promise((res) => {
    let cur = sanitizeAppearance(o.app, defaultAppearance(o.kind === 'guest' ? 'adult' : o.kind));
    const history: Appearance[] = [];
    const s = screen();
    s.appendChild(topBar(o.title ?? (o.mode === 'wardrobe' ? tx('wardrobe.title') : tx('creator.title')), () => finish(null)));
    const grid = el('div', 'st-creator');
    const prev = el('div', 'st-prev');
    const canvas = el('canvas', '', '', { id: 'cr-canvas' });
    prev.appendChild(canvas);
    const panel = el('div', 'st-panel');
    const nameF = el('div', 'st-field');
    nameF.appendChild(el('label', '', tx('creator.name'), { for: 'cr-name' }));
    const name = el('input', 'st-input', '', { id: 'cr-name', type: 'text', maxlength: String(NAME_MAX), autocomplete: 'off', autocapitalize: 'words', placeholder: tx('creator.name_hint') });
    name.value = o.name;
    if (o.lockName) name.readOnly = true;
    nameF.appendChild(name);
    const scroll = el('div', 'st-scroll');
    scroll.appendChild(nameF);
    const rowsEl = el('div');
    scroll.appendChild(rowsEl);
    const foot = el('div', 'st-foot');
    const rnd = btn(tx('creator.random'), 'ghost', 'cr-random');
    const undo = btn(tx('creator.undo'), 'ghost', 'cr-undo');
    const save = btn(tx('creator.save'), 'primary', 'cr-save');
    foot.append(rnd, undo, save);
    panel.append(scroll, foot);
    grid.append(prev, panel);
    s.appendChild(grid);
    sh.show(s);
    const preview = mountPreview(canvas);

    const rowsFor = (): Row[] => {
      const r: Row[] = [
        { key: 'body', label: tx('creator.body'), kind: 'body' },
        { key: 'skin', label: tx('creator.skin'), kind: 'palette' },
        { key: 'hairStyle', label: tx('creator.hair'), kind: 'chips' },
        { key: 'hairColor', label: tx('creator.hair_color'), kind: 'palette' },
        { key: 'face', label: tx('creator.face'), kind: 'chips' },
        { key: 'eyes', label: tx('creator.eyes'), kind: 'palette' },
      ];
      if (cur.body === 0) r.push({ key: 'beard', label: tx('creator.beard'), kind: 'chips' });
      r.push(
        { key: 'freckles', label: tx('creator.freckles'), kind: 'toggle' },
        { key: 'hat', label: tx('creator.hat'), kind: 'chips' },
        { key: 'top', label: tx('creator.top'), kind: 'palette' },
        { key: 'pants', label: tx('creator.pants'), kind: 'palette' },
        { key: 'shoes', label: tx('creator.shoes'), kind: 'palette' },
        { key: 'backpack', label: tx('creator.backpack'), kind: 'chips' },
        { key: 'accent', label: tx('creator.accent'), kind: 'palette' },
      );
      if (cur.body === 1) r.push({ key: 'cast', label: tx('creator.cast'), kind: 'toggle' });
      return r;
    };

    const set = (key: AppearanceKey, v: number) => {
      if (cur[key] === v) return;
      history.push(cur);
      if (history.length > 30) history.shift();
      cur = sanitizeAppearance({ ...cur, [key]: v }, cur);
      render();
    };

    function render() {
      rowsEl.replaceChildren();
      for (const row of rowsFor()) {
        const f = el('div', 'st-field');
        f.dataset.field = row.key;
        f.appendChild(el('div', 'lb', row.label + (row.soon ? `  \u00B7  ${L('скоро на персонаже', 'on the character soon')}` : '')));
        const line = el('div', 'st-row');
        const n = APPEARANCE_LIMITS[row.key];
        for (let i = 0; i < n; i++) {
          if (row.kind === 'palette') {
            const pal = (PALETTES as Record<string, string[]>)[row.key] ?? [];
            const b = el('button', `st-sw${cur[row.key] === i ? ' on' : ''}`, '', { type: 'button', 'data-f': row.key, 'data-v': String(i), 'aria-label': `${row.label} ${i + 1}` });
            b.style.background = pal[i] ?? '#777';
            b.onclick = () => set(row.key, i);
            line.appendChild(b);
          } else {
            const label =
              row.kind === 'body' ? tx(`creator.body_${BODY_KINDS[i]}`) : row.kind === 'toggle' ? (i ? L('Да', 'On') : L('Нет', 'Off')) : String(i + 1);
            const b = btn(label, `${row.kind === 'body' ? '' : 'st-chip sm '}${cur[row.key] === i ? 'on' : ''}`.trim());
            b.dataset.f = row.key;
            b.dataset.v = String(i);
            if (row.key === 'hat' && i >= STARTER_HATS) {
              b.disabled = true;
              b.classList.add('lock');
              b.title = tx('creator.locked');
            }
            b.onclick = () => set(row.key, i);
            line.appendChild(b);
          }
        }
        f.appendChild(line);
        if (row.kind === 'body' && cur.body === 2) f.appendChild(el('div', 'st-note', tx('creator.toddler_note')));
        rowsEl.appendChild(f);
      }
      undo.disabled = history.length === 0;
      preview.set(cur);
    }

    rnd.onclick = () => {
      history.push(cur);
      cur = randomAppearance(Math.random, bodyKind(cur), cur);
      render();
    };
    undo.onclick = () => {
      const p = history.pop();
      if (p) cur = p;
      render();
    };
    save.onclick = () => {
      const n = cleanName(name.value, '');
      if (!n) {
        name.focus();
        name.style.borderColor = '#ff6a5e';
        return;
      }
      finish({ name: n, app: cur });
    };
    function finish(r: CreatorResult | null) {
      preview.dispose();
      res(r);
    }
    render();
  });
}

/* ---------- new world ---------- */

export interface NewWorld {
  name: string;
  mode: 'family' | 'hardcore';
  map: 'moontrail' | 'florida';
  pin?: string;
  worldV?: 1 | 2;
  /** J1: bring the companion (Jacqueline, AI) along. Default off: a new world starts solo. */
  companion?: boolean;
}
export type NewWorldChoice = { k: 'create'; w: NewWorld } | { k: 'offline'; companion: boolean; name: string; worldV: 1 | 2 } | { k: 'back' };

export function screenNewWorld(sh: Shell, o: { adult: boolean; error?: string; worldV?: 1 | 2 }): Promise<NewWorldChoice> {
  return new Promise((res) => {
    const s = screen();
    s.appendChild(topBar(tx('world.new_title'), () => res({ k: 'back' })));
    const sc = el('div', 'st-scroll');
    const nf = el('div', 'st-field');
    nf.appendChild(el('label', '', tx('world.name'), { for: 'wd-name' }));
    const name = el('input', 'st-input', '', { id: 'wd-name', type: 'text', maxlength: '24', autocomplete: 'off' });
    name.value = tx('world.name_default');
    nf.appendChild(name);
    let mode: 'family' | 'hardcore' = 'family';
    let map: 'moontrail' | 'florida' = 'moontrail';
    let worldV: 1 | 2 = o.worldV ?? 2; // LEAD S-b6a5199: new worlds are v2 (owner); an adult may still pick v1
    let companion = false; // J1: default off
    const group = <T extends string>(label: string, opts: [T, string, boolean][], on: (v: T) => void, attr: string) => {
      const f = el('div', 'st-field');
      f.appendChild(el('div', 'lb', label));
      const r = el('div', 'st-row');
      const bs: HTMLButtonElement[] = [];
      opts.forEach(([v, text, enabled], i) => {
        const b = btn(text, i === 0 ? 'on' : '');
        b.dataset[attr] = v;
        b.disabled = !enabled;
        b.onclick = () => {
          bs.forEach((x) => x.classList.remove('on'));
          b.classList.add('on');
          on(v);
        };
        bs.push(b);
        r.appendChild(b);
      });
      f.appendChild(r);
      return f;
    };
    const wvOpts: [string, string, boolean][] = [['2', L('Большой мир v2', 'Big world v2'), true], ['1', L('Мир v1 (как раньше)', 'World v1 (as before)'), true]]; // the default is first (and 'on')
    const pinF = el('div', 'st-field');
    pinF.appendChild(el('label', '', tx('owner.pin_set') + (o.adult ? '' : ''), { for: 'wd-pin' }));
    const pin = el('input', 'st-input', '', { id: 'wd-pin', type: 'password', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', placeholder: 'PIN' });
    pin.addEventListener('input', () => (pin.value = pin.value.replace(/\D/g, '').slice(0, 4)));
    pinF.appendChild(pin);
    pinF.style.display = o.adult ? 'flex' : 'none';
    sc.append(
      nf,
      group('', [['family', tx('world.mode_family'), true], ['hardcore', tx('world.mode_hardcore'), o.adult]] as [typeof mode, string, boolean][], (v) => (mode = v), 'mode'),
      ...(companionFeatureOn() ? [group(L('Взять напарника?', 'Bring a companion?'), [['0', L('Нет, я один', 'No, just me'), true], ['1', L('Да, Жаклин пойдёт со мной', 'Yes, Jacqueline comes along'), true]] as [string, string, boolean][], (v) => (companion = v === '1'), 'comp')] : []), // LEAD owner 2026-12-07: companion off for now
      group('', [['moontrail', tx('world.map_moontrail'), true], ['florida', tx('world.map_florida'), true]] as [typeof map, string, boolean][], (v) => (map = v), 'map'),
      ...(o.adult ? [group('', (worldV === 2 ? wvOpts : [...wvOpts].reverse()), (v) => (worldV = v === '2' ? 2 : 1), 'wv')] : []),
      pinF,
    );
    const err = el('div', 'st-bad', o.error ?? '', { id: 'wd-err', role: 'alert' });
    sc.appendChild(err);
    sc.appendChild(el('div', 'st-note', tx('world.saved')));
    s.appendChild(sc);
    const foot = el('div', 'st-foot');
    const off = btn(tx('world.offline'), 'ghost', 'wd-offline');
    off.onclick = () => res({ k: 'offline', companion, name: cleanName(name.value, tx('world.name_default')), worldV }); // LEAD S-455f725: an offline world is a named slot
    const go = btn(tx('world.start'), 'primary', 'wd-start');
    go.onclick = () => {
      const p = pin.value;
      if (mode === 'hardcore' && !/^\d{4}$/.test(p)) {
        err.textContent = tx('owner.pin_set');
        pin.focus();
        return;
      }
      if (p && !/^\d{4}$/.test(p)) {
        err.textContent = tx('owner.pin_set');
        return;
      }
      res({ k: 'create', w: { name: cleanName(name.value, tx('world.name_default')), mode, map, pin: p || undefined, ...(worldV === 2 ? { worldV: 2 as const } : {}), companion } });
    };
    foot.append(off, go);
    s.appendChild(foot);
    sh.show(s);
  });
}

/* ---------- my worlds / replace a world (LEAD, owner S-b6a5199) ---------- */

/** One world in "My worlds" / "Room for a new world": an online world (server room) or a solo world (offline save slot). */
export interface WorldRow {
  id: string;
  kind: 'online' | 'solo';
  name: string;
  mapId?: 'moontrail' | 'florida';
  worldV: 1 | 2;
  /** online only: false = joined (leaving only forgets it), anything else = hosted here (deleting removes it on the server). */
  mine?: boolean;
}
const mapName = (m: 'moontrail' | 'florida') => tx(m === 'florida' ? 'world.map_florida' : 'world.map_moontrail');
const verName = (v: 1 | 2) => (v === 2 ? L('большой мир', 'big world') : L('мир v1', 'world v1'));
const worldLine = (w: WorldRow) =>
  w.kind === 'solo' ? `${L('Без интернета', 'Offline')} · ${verName(w.worldV)}` : `${mapName(w.mapId ?? 'moontrail')} · ${verName(w.worldV)} · ${w.mine === false ? L('гость', 'guest') : L('ваш', 'yours')}`;
const leaves = (w: WorldRow) => w.kind === 'online' && w.mine === false;
/** ==== LEAD ==== ORPHAN-1: «played 4 min · 1 person» + a calm «looks unused» when little was played by one person (a hint, never an action). */
function usageEl(w: WorldRow): HTMLElement | null {
  const u = w.kind === 'online' && w.mine !== false ? usageOf(w.id) : undefined;
  if (!u || u.played === undefined) return null;
  const t = u.played >= 120 ? L(`${Math.round(u.played / 60)} ч`, `${Math.round(u.played / 60)} h`) : L(`${u.played} мин`, `${u.played} min`);
  const unused = looksUnused(u.played, u.members);
  const d = el('div', `kd${unused ? ' unused' : ''}`, `${L('играли', 'played')} ${t} · ${u.members} ${L('чел.', u.members === 1 ? 'person' : 'people')}${unused ? ` · ${L('похоже на пустой мир', 'looks unused')}` : ''}`);
  d.dataset.usage = unused ? 'unused' : 'used';
  return d;
}

export type WorldsChoice = { k: 'play'; id: string } | { k: 'remove'; id: string } | { k: 'back' };

/** "My worlds": every world this family keeps on this device, Play on each; a world is removed here only after a confirm. */
export function screenWorlds(sh: Shell, o: { list: WorldRow[]; current: string | null }): Promise<WorldsChoice> {
  return new Promise((res) => {
    const s = screen();
    s.appendChild(topBar(L('Мои миры', 'My worlds'), () => res({ k: 'back' })));
    const sc = el('div', 'st-scroll');
    const rows = el('div', 'st-worlds');
    for (const w of o.list) {
      const row = el('div', `st-wrow${w.id === o.current ? ' active' : ''}`, '', { 'data-code': w.id });
      const info = el('div', 'st-winfo');
      info.append(el('div', 'nm', w.name || w.id), el('div', 'kd', worldLine(w)));
      { const ue = usageEl(w); if (ue) info.append(ue); } // ==== LEAD ==== ORPHAN-1
      const play = btn(L('Играть', 'Play'), 'primary sm', `wd-play-${w.id}`);
      play.dataset.play = w.id;
      play.onclick = () => res({ k: 'play', id: w.id });
      const rm = btn(leaves(w) ? L('Выйти', 'Leave') : L('Удалить…', 'Delete…'), 'ghost sm', `wd-rm-${w.id}`);
      rm.dataset.remove = w.id;
      rm.onclick = () => res({ k: 'remove', id: w.id });
      row.append(info, play, rm);
      rows.appendChild(row);
    }
    sc.appendChild(rows);
    s.appendChild(sc);
    sh.show(s);
  });
}

export type ReplaceChoice = { k: 'replace'; id: string; pin?: string } | { k: 'empties'; pin?: string } | { k: 'cancel' };

/** The family already keeps 5 worlds. The player picks which one goes (nothing is pre-selected), then confirms it. */
export function screenReplace(sh: Shell, o: { list: WorldRow[]; max: number; error?: string; pickCode?: string; askPin?: boolean; mode: 'replace' | 'remove'; empties?: { code: string; name: string }[] }): Promise<ReplaceChoice> {
  return new Promise((res) => {
    let pick: string | null = o.pickCode ?? null;
    const s = screen();
    s.appendChild(topBar(o.mode === 'remove' ? L('Удалить мир', 'Delete a world') : L('Нужно место для нового мира', 'Room for a new world'), () => res({ k: 'cancel' })));
    const sc = el('div', 'st-scroll');
    if (o.mode === 'replace') sc.appendChild(el('p', 'st-note', L(`У семьи уже ${o.max} миров. Чтобы создать новый, выберите, какой из старых заменить. Старый мир будет удалён навсегда.`, `Your family already keeps ${o.max} worlds. To create a new one, choose which old world to replace. The old world will be deleted for good.`)));
    const rows = el('div', 'st-worlds');
    const confirm = btn('', 'primary', 'wd-replace-ok');
    const sync = () => {
      const w = o.list.find((x) => x.id === pick);
      rows.querySelectorAll('.st-wrow').forEach((r) => r.classList.toggle('active', (r as HTMLElement).dataset.code === pick));
      confirm.disabled = !w;
      confirm.textContent = w
        ? leaves(w)
          ? L(`Выйти из «${w.name || w.id}»`, `Leave "${w.name || w.id}"`)
          : o.mode === 'remove'
            ? L(`Да, удалить «${w.name || w.id}» навсегда`, `Yes, delete "${w.name || w.id}" for good`)
            : L(`Да, заменить «${w.name || w.id}»`, `Yes, replace "${w.name || w.id}"`)
        : L('Выберите мир', 'Choose a world');
    };
    for (const w of o.list) {
      const row = el('button', 'st-wrow pick', '', { type: 'button', 'data-code': w.id, id: `wd-pick-${w.id}` });
      const info = el('div', 'st-winfo');
      info.append(el('div', 'nm', w.name || w.id), el('div', 'kd', worldLine(w)));
      { const ue = usageEl(w); if (ue) info.append(ue); } // ==== LEAD ==== ORPHAN-1
      row.appendChild(info);
      row.onclick = () => {
        pick = w.id;
        sync();
      };
      rows.appendChild(row);
    }
    sc.appendChild(rows);
    // ==== LEAD ==== S-0519d4d: worlds nobody ever played or built in (made by an old bug) can go in one confirmed step
    const empt = o.empties ?? [];
    if (o.mode === 'replace' && empt.length) {
      const names = empt.map((x) => `«${x.name || x.code}»`).join(', ');
      sc.appendChild(el('p', 'st-note', L(`Пустые миры, в которых никто не играл и ничего не строил: ${names}. Их можно убрать — остальные миры не тронем.`, `Empty worlds nobody played or built in: ${names}. You can remove them — your other worlds stay untouched.`)));
      const eb = btn(L(`Убрать пустые миры (${empt.length})`, `Remove empty worlds (${empt.length})`), 'ghost', 'wd-empties');
      let armed = false;
      eb.onclick = () => {
        if (!armed) {
          armed = true;
          eb.textContent = L(`Да, убрать пустых миров: ${empt.length}`, `Yes, remove ${empt.length} empty world(s)`);
          return;
        }
        res({ k: 'empties', ...(pin?.value ? { pin: pin.value } : {}) });
      };
      sc.appendChild(eb);
    }
    let pin: HTMLInputElement | null = null;
    if (o.askPin) {
      const f = el('div', 'st-field');
      f.appendChild(el('label', '', tx('owner.pin_set'), { for: 'wd-del-pin' }));
      pin = el('input', 'st-input', '', { id: 'wd-del-pin', type: 'password', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', placeholder: 'PIN' });
      pin.addEventListener('input', () => (pin!.value = pin!.value.replace(/\D/g, '').slice(0, 4)));
      f.appendChild(pin);
      sc.appendChild(f);
    }
    sc.appendChild(el('div', 'st-bad', o.error ?? '', { id: 'wd-replace-err', role: 'alert' }));
    s.appendChild(sc);
    const foot = el('div', 'st-foot');
    const back = btn(L('Отмена', 'Cancel'), 'ghost', 'wd-replace-cancel');
    back.onclick = () => res({ k: 'cancel' });
    confirm.onclick = () => {
      if (pick) res({ k: 'replace', id: pick, ...(pin?.value ? { pin: pin.value } : {}) });
    };
    foot.append(back, confirm);
    s.appendChild(foot);
    sync();
    sh.show(s);
  });
}

/* ---------- join ---------- */

export function screenJoin(sh: Shell, o: { error?: string; code?: string }): Promise<string | null> {
  return new Promise((res) => {
    const s = screen();
    s.appendChild(topBar(tx('join.title'), () => res(null)));
    const box = el('div', 'st-center');
    const f = el('div', 'st-field');
    f.appendChild(el('label', '', tx('join.code'), { for: 'jn-code' }));
    const code = el('input', 'st-input', '', { id: 'jn-code', type: 'text', maxlength: '8', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false' });
    code.value = o.code ?? '';
    code.style.cssText = 'letter-spacing:.3em;text-transform:uppercase;font-size:22px;text-align:center';
    f.appendChild(code);
    const err = el('div', 'st-bad', o.error ?? '', { id: 'jn-err', role: 'alert' });
    const go = btn(tx('join.title'), 'primary', 'jn-go');
    go.onclick = () => {
      const c = normalizeCode(code.value);
      if (c.length !== 6) {
        err.textContent = tx('join.code');
        return;
      }
      res(c);
    };
    box.append(f, err, go);
    if (typeof (window as unknown as { BarcodeDetector?: unknown }).BarcodeDetector === 'function' && navigator.mediaDevices?.getUserMedia) {
      const scan = btn(tx('join.scan'), 'ghost', 'jn-scan');
      scan.onclick = () => void scanQr(sh.root).then((c) => c && res(c));
      box.appendChild(scan);
    }
    s.appendChild(box);
    sh.show(s);
  });
}

/** The camera reads a QR that holds the invite link or the plain code. Only where the browser has BarcodeDetector. */
async function scanQr(host: HTMLElement): Promise<string | null> {
  const BD = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> } }).BarcodeDetector;
  const layer = el('div', 'st-qr');
  const video = el('video', '', '', { playsinline: 'true', muted: 'true' });
  const close = btn(L('Закрыть', 'Close'), 'ghost');
  layer.append(video, close);
  host.appendChild(layer);
  let stream: MediaStream | null = null;
  let done = false;
  const stop = () => {
    done = true;
    stream?.getTracks().forEach((t) => t.stop());
    layer.remove();
  };
  close.onclick = stop;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = stream;
    await video.play();
    const det = new BD({ formats: ['qr_code'] });
    while (!done) {
      const hit = (await det.detect(video).catch(() => []))[0];
      if (hit) {
        const m = /[?&]room=([A-Za-z0-9]{6})/.exec(hit.rawValue) ?? /^([A-Za-z0-9]{6})$/.exec(hit.rawValue.trim());
        if (m) {
          stop();
          return normalizeCode(m[1]!);
        }
      }
      await new Promise((r) => setTimeout(r, 250));
    }
  } catch {
    stop();
  }
  return null;
}

/* ---------- settings ---------- */

export type SettingsChoice = { k: 'lang'; lang: Locale } | { k: 'export' } | { k: 'import'; code: string } | { k: 'back' };

export function screenSettings(sh: Shell, o: { exported?: string; error?: string }): Promise<SettingsChoice> {
  return new Promise((res) => {
    const s = screen();
    s.appendChild(topBar(tx('title.settings'), () => res({ k: 'back' })));
    const sc = el('div', 'st-scroll');
    const lf = el('div', 'st-field');
    lf.appendChild(el('div', 'lb', L('Язык', 'Language')));
    const lr = el('div', 'st-row');
    for (const l of ['ru', 'en'] as Locale[]) {
      const b = btn(l === 'ru' ? 'Русский' : 'English', getLocale() === l ? 'on' : '');
      b.dataset.lang = l;
      b.onclick = () => {
        setLocale(l);
        res({ k: 'lang', lang: l });
      };
      lr.appendChild(b);
    }
    lf.appendChild(lr);
    const ef = el('div', 'st-field');
    ef.appendChild(el('div', 'lb', L('Перенос игрока на другой телефон', 'Move a player to another phone')));
    const ex = btn(L('Показать код игрока', 'Show player code'), 'ghost sm', 'set-export');
    ex.onclick = () => res({ k: 'export' });
    ef.appendChild(ex);
    if (o.exported) {
      const ta = el('textarea', 'st-input', '', { id: 'set-code', readonly: 'true', rows: '3' });
      ta.value = o.exported;
      ef.appendChild(ta);
    }
    const imp = el('input', 'st-input', '', { id: 'set-import', type: 'text', placeholder: 'TFP1.…', autocomplete: 'off' });
    const ib = btn(L('Добавить игрока по коду', 'Add player from code'), 'ghost sm', 'set-import-go');
    ib.onclick = () => res({ k: 'import', code: imp.value });
    ef.append(imp, ib, el('div', 'st-bad', o.error ?? ''));
    sc.append(lf, ef);
    s.appendChild(sc);
    sh.show(s);
  });
}
