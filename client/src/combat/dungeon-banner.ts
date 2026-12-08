/**
 * B1 K4 — a short banner for dungeon runs (RU / EN): "Moon Plates: stand on each plate", "Free the miners",
 * "Room cleared", "Dungeon cleared". DOM only (no draw calls), one line at the top centre, 2.6 s, no numbers for
 * Family. Driven by the shared `fx` events `dungeon:<id>:start|room|lit|freed|done` (works for host and guest).
 */
import { getLocale } from '../i18n';
import { DUNGEON_DEFS, type RoomKind } from '../../../shared/combat/dungeons.ts';

const NAMES: Record<string, [string, string]> = {
  flooded_shrine: ['Затопленное святилище', 'Flooded Shrine'],
  root_caves: ['Корневые пещеры', 'Root Caves'],
  old_mines: ['Старые шахты', 'Old Mines'],
  mangrove_maze: ['Мангровый лабиринт', 'Mangrove Maze'],
  sunken_galleon: ['Затонувший галеон', 'Sunken Galleon'],
  soot_fort: ['Форт Сажи', 'Soot Fort'],
  the_sink: ['Провал', 'The Sink'],
  moon_glade: ['Лунная поляна', 'Moon Glade'],
};
const ROOM: Record<RoomKind, [string, string]> = {
  wave: ['Тени у входа — успокой их', 'Shadows at the door — calm them'],
  puzzle: ['Встань у каждого знака, пока он не засветится', 'Stand by each sign until it glows'],
  rescue: ['Освободи пленников — постой рядом', 'Free the captives — stay close'],
  mini: ['Страж зала', 'The hall guardian'],
  boss: ['Хозяин подземелья', 'The dungeon keeper'],
};
const HARD: Partial<Record<RoomKind, [string, string]>> = { wave: ['Враги у входа', 'Enemies at the door'] };
const DONE: [string, string] = ['Подземелье пройдено!', 'Dungeon cleared!'];
const LIT: [string, string] = ['Знак горит', 'The sign glows'];
const FREED: [string, string] = ['Пленник свободен', 'A captive is free'];
const RESUME: [string, string] = ['Продолжаем с того места, где остановились', 'Picking up where you left off'];

export const bannerStats = { shown: 0, last: '', arc: 0 };
/** K18: base size of the banner text (px at text scale 1) and its width limit (clear of the top-right buttons). */
export const BANNER_PX = 16;
export const BANNER_MAX_W = 'max(240px, calc(100vw - 2 * (290px + env(safe-area-inset-right))))';

/** 0 = the first-fight hint, 1 = name cards / finish / capture hints, 2 = dungeon lines (never replaced by the others' waits). */
export type BannerPrio = 0 | 1 | 2;

export class DungeonBanner {
  private el: HTMLDivElement | null = null;
  private t = 0;

  /** Text for a `dungeon:*` fx name (null: not a banner event). Exported for tests. */
  static text(name: string, family: boolean, ru: boolean): string | null {
    const [, id, what, idx] = name.split(':');
    if (!id || !what) return null;
    const L = (p: [string, string]) => (ru ? p[0] : p[1]);
    const dn = NAMES[id] ? L(NAMES[id]!) : id;
    const def = DUNGEON_DEFS[id];
    if (what === 'done') return `${dn}: ${L(DONE)}`;
    if (what === 'lit') return L(LIT);
    if (what === 'freed') return L(FREED);
    if ((what === 'start' || what === 'room') && def) {
      const room = def.rooms[Number(idx)];
      if (!room) return dn;
      const line = (!family && HARD[room.kind]) || ROOM[room.kind];
      // CQ4-6: a run that starts past its first room is a resume — say so (Family: no numbers, it never loses progress;
      // Hardcore: which checkpoint room it fell back to)
      if (what === 'start' && Number(idx) > 0) {
        const back = family ? L(RESUME) : (ru ? `Снова с контрольной точки: зал ${Number(idx) + 1} из ${def.rooms.length}` : `Back at checkpoint: room ${Number(idx) + 1} of ${def.rooms.length}`);
        return `${back} · ${L(line)}`;
      }
      return `${dn}: ${L(line)}`;
    }
    return null;
  }

  show(name: string, family: boolean): void {
    const text = DungeonBanner.text(name, family, getLocale() === 'ru');
    if (text) this.say(text, 2.6, 2);
  }

  /** Show a ready line (B1 K6 capture hints reuse the same banner). */
  say(text: string, sec = 2.6, prio: BannerPrio = 1): void {
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.id = 'b1DungeonBanner';
      Object.assign(this.el.style, {
        position: 'fixed', left: '50%', top: '12px', transform: 'translateX(-50%)', zIndex: '61', pointerEvents: 'none',
        padding: '6px 14px', borderRadius: '14px', background: 'rgba(40,30,20,.72)', color: '#ffe9b8',
        // K18: follows the text-scale setting (--text-scale, hud.ts) and stays between the left HUD and the top-right buttons
        // (they reach ~280 px in from the right edge at 956 / 844 px): it grows downward in lines, never sideways over them
        font: `600 calc(${BANNER_PX}px * var(--text-scale, 1)) system-ui, sans-serif`, textShadow: '0 1px 2px rgba(0,0,0,.5)', maxWidth: BANNER_MAX_W, textAlign: 'center',
        transition: 'opacity .3s',
      });
      document.body.appendChild(this.el);
    }
    this.el.textContent = text;
    this.el.style.opacity = '1';
    this.t = sec;
    this.prio = prio;
    bannerStats.shown++;
    bannerStats.last = text;
  }

  /**
   * S-5ca9817: a thin amber calm ring before the line just said (a boss's calm, 0..1); nothing for 0 / null. The next
   * `say` clears it (it replaces the text). Amber = the calm colour of the aim ring (aim-calm.ts CALM_AMBER).
   */
  arc(p: number | null): void {
    bannerStats.arc = 0;
    if (!this.el || p === null || !(p > 0)) return;
    const v = Math.min(1, p);
    const r = document.createElement('span');
    r.className = 'b1-banner-arc';
    Object.assign(r.style, {
      display: 'inline-block', width: '0.95em', height: '0.95em', marginRight: '6px', verticalAlign: '-0.12em', borderRadius: '50%',
      background: `conic-gradient(#f9ba57 ${(v * 360).toFixed(1)}deg, rgba(255,255,255,.22) 0)`,
      WebkitMask: 'radial-gradient(circle, transparent 52%, #000 54%)', mask: 'radial-gradient(circle, transparent 52%, #000 54%)',
    });
    this.el.prepend(r);
    bannerStats.arc = v;
  }

  /** True while a line of priority >= `prio` is on screen (lower lines wait for it: LEAD P0-1 finish, P0-3 hint). */
  blocks(prio: BannerPrio): boolean {
    return this.t > 0 && this.prio >= prio;
  }

  private prio: BannerPrio = 1;

  update(dt: number): void {
    if (!this.el || this.t <= 0) return;
    this.t -= dt;
    if (this.t <= 0) this.el.style.opacity = '0';
  }

  dispose(): void {
    this.el?.remove();
    this.el = null;
  }
}
