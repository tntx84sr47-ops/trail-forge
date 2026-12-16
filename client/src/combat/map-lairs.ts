/**
 * MAP-LAIRS (COMBAT) — the open-world boss lairs on the v2 world map (adult and child), model: shared/combat/lair-marks.ts.
 *
 * One round mark per known lair with the boss's own picture (🌳 Breakwood, 🌑 Murk Guardian, 🌪️ Squall, 🦌 White
 * Elk, 🐢 Lost Lights Turtle), its ring coloured by state, and a short line under it:
 * - wild (never finished): dark amber ring, the name;
 * - awake (up right now): red ring that pulses with the map's redraw, «awake!»;
 * - calmed ×N (Hardcore: beaten ×N): green ring + ✓ badge, ready for a rematch;
 * - resting (rematch wait): grey ring + 💤, minutes left.
 * Read-only: nothing is stored. The line keeps off the marks / names already drawn (`avoid`): below, above, right or left of
 * its mark, else it is dropped; the mark itself always shows.
 */
import type { Game } from '@shared/index.ts';
import { lairApproach, lairMarks, type LairMark } from '@shared/combat/lair-marks.ts';
import { gentle } from '@shared/combat/rules.ts';
import { labelHits, shortName, type MapBox } from '@shared/world/map-walk.ts';
import { BOSS_TITLES } from './boss-encounter';
import { getLocale } from '../i18n';
import { memberName } from '../ui/panels/text'; // FIGHT-OUTCOME
import { drawMapTrails, drawMiniTrails } from './lair-trails-view'; // LAIR-COMPASS
import { drawMiniEyes } from './mini-eyes'; // NIGHT-EYES
import { TOES, pawCluster, printKindOf, type PrintKind } from '@shared/combat/kid-paws.ts'; // FIGHT-SITES-KID
import { BOSS_TRACKS, MOB_TRACKS } from './combat-tracks'; // DOOR-LIFE: species-true prints
import { closeDoorCard, doorProjection, doorTap, drawDoors } from './map-doors'; // DUNGEON-DOORS
import { closeWildCard, drawMiniWild, drawWild, drawWildCard, wildTap } from './map-wild'; // MAP-WILD
import { fightMarks, fightSites, foughtLine, lairFoughtAgo, memberColor, siteCardLines, sitePulse, type FightSite } from './marks-store'; // MAP-FIGHT-MARKS

const L = (ru: string, en: string): string => (getLocale() === 'ru' ? ru : en);

export const LAIR_ICON: Readonly<Record<string, string>> = {
  boss_breakwood: '🌳',
  boss_murk_guardian: '🌑',
  boss_squall: '🌪️',
  boss_white_elk: '🦌',
  boss_lost_lights_turtle: '🐢',
};

const RING: Record<LairMark['state'], string> = { wild: '#c98a1b', awake: '#d6402b', calmed: '#3f9d5a', resting: '#8a8a8a' };

/** The line under a mark (RU / EN). Family / Classic say «calmed», Hardcore «beaten». */
export function lairLine(m: LairMark, gentleWorld: boolean, kid: boolean): string {
  const t = BOSS_TITLES[m.id];
  const full = t ? L(t[0], t[1]) : m.id;
  const name = kid ? shortName(full) : full;
  if (m.state === 'awake') return `${name} — ${L('не спит!', 'awake!')}`;
  if (m.state === 'resting') return `${name} · 💤 ${Math.max(1, Math.ceil(m.restSec / 60))} ${L('мин', 'min')}`;
  if (m.state === 'calmed') return `${name} ✓${m.wins > 1 ? '×' + m.wins : ''}${kid ? '' : ' ' + (gentleWorld ? L('успокоен', 'calmed') : L('побеждён', 'beaten'))}`;
  return name;
}

/** QA: what the last map draw showed (`minimap`: marks on the minimap, `tap`: the last lair a child tapped). */
export const mapLairStats = {
  paws: 0, // FIGHT-SITES-KID: paw clusters drawn (cumulative)
  prints: [] as string[], // DOOR-LIFE: print kinds of the last kid-map frame
 cardMs: 0 /* QA: hold a site card longer for slow e2e frames */, siteRing: [] as string[], sitePulse: [] as number[], siteOld: [] as number[], siteTap: '', siteCard: [] as string[], sites: 0, miniSites: 0, siteAt: [] as [number, number, number][], drawn: 0, labels: 0, last: '', minimap: 0, tap: '', card: '', cardLines: [] as string[], at: {} as Record<string, [number, number]> };

/** MAP-LAIRS-3: an adult's tapped lair card (id, shown until performance.now() ms). */
export const CARD_MS = 3000;
let card: { id: string; until: number } | null = null;
/** MAP-FIGHT-MARKS-2: an adult's tapped fight site (its index in the last draw's sites). */
let siteCard: { x: number; z: number; until: number } | null = null;
/** MAP-FIGHT-MARKS-2: the fight sites of the last map draw (canvas px), for the tap handlers. */
let siteHits: { px: number; py: number; r: number; s: FightSite }[] = [];

/**
 * MAP-LAIRS-3 (map-v2 pointerdown hook, adults: they have no map walk): a tap on a lair mark opens its card for
 * CARD_MS. The canvas is drawn in `side` px (same formula as map-v2's tap handler). True when the tap was on a mark.
 */
export function lairCardTap(e: { clientX: number; clientY: number }, canvas: HTMLCanvasElement): boolean {
  const r = canvas.getBoundingClientRect();
  const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
  const px = ((e.clientX - r.left) * side) / Math.max(1, r.width);
  const py = ((e.clientY - r.top) * side) / Math.max(1, r.height);
  const h = hits.find((q) => Math.hypot(px - q.px, py - q.py) <= q.r + 4);
  if (!h && doorTap(px, py)) { siteCard = null; card = null; closeWildCard(); return true; } // DUNGEON-DOORS
  closeDoorCard(); // DUNGEON-DOORS
  if (!h) {
    // MAP-FIGHT-MARKS-2: a fight site → its card (who, how long ago)
    const sh = siteHits.find((q) => Math.hypot(px - q.px, py - q.py) <= q.r + 5);
    if (!sh) {
      if (!wildTap(px, py)) return false; // MAP-WILD: a zone's creature pill → its card
      siteCard = null;
      card = null;
      return true;
    }
    closeWildCard();
    siteCard = { x: sh.s.x, z: sh.s.z, until: performance.now() + (mapLairStats.cardMs || CARD_MS) }; // by world place: the card follows its site if the view moves
    card = null;
    mapLairStats.siteTap = `card:${sh.s.who ?? '?'}`;
    return true;
  }
  siteCard = null;
  closeWildCard(); // MAP-WILD
  card = { id: h.id, until: performance.now() + CARD_MS };
  mapLairStats.card = h.id;
  return true;
}

/** The card lines (RU / EN): full name, state, best finish time. */
export function lairCardLines(m: LairMark, gentleWorld: boolean, best?: number, foughtAgo?: number | null, by?: readonly string[]): string[] {
  const t = BOSS_TITLES[m.id];
  const out = [t ? L(t[0], t[1]) : m.id];
  const done = gentleWorld ? L('успокоен', 'calmed') : L('побеждён', 'beaten');
  if (m.state === 'wild') out.push(L('Ещё не встречали', 'Not met yet'));
  else if (m.state === 'awake') out.push(L('Не спит — он в логове!', 'Awake — in its lair now!'));
  else if (m.state === 'resting') out.push(`${done} ×${m.wins} · ${L('отдыхает', 'resting')} ${Math.max(1, Math.ceil(m.restSec / 60))} ${L('мин', 'min')}`);
  else out.push(`${done} ×${m.wins} · ${L('можно снова', 'ready again')}`);
  out[1] = out[1]!.charAt(0).toUpperCase() + out[1]!.slice(1);
  if (by?.length && m.wins > 0) out.push(`${gentleWorld ? L('Успокоили', 'Calmed by') : L('Победили', 'Beaten by')}: ${by.join(', ')}`); // FIGHT-SITES-KID
  if (foughtAgo !== undefined && foughtAgo !== null) out.push(foughtLine(foughtAgo, getLocale() === 'ru')); // MAP-FIGHT-MARKS
  if (best !== undefined && Number.isFinite(best)) out.push(`${L('Лучшее время', 'Best time')} ${Math.floor(best / 60)}:${String(Math.round(best % 60)).padStart(2, '0')}`);
  return out;
}

/** MAP-LAIRS-2: the marks of the last map draw, for the tap handler (canvas px). */
let hits: { id: string; px: number; py: number; r: number; m: LairMark }[] = [];

/**
 * MAP-LAIRS-2 (map-v2 tap hook): a tap on a lair mark → where to walk (just outside the lair's wake ring, on the
 * player's side); null when the tap is not on a mark or they already stand that close.
 */
export function lairTapTo(px: number, py: number, me: { x: number; z: number }): { x: number; z: number } | null {
  const h = hits.find((q) => Math.hypot(px - q.px, py - q.py) <= q.r + 4);
  if (!h) {
    // MAP-FIGHT-MARKS-2 (child map walk): a fight site → walk to it (null when already there)
    const sh = siteHits.find((q) => Math.hypot(px - q.px, py - q.py) <= q.r + 5);
    if (!sh || Math.hypot(sh.s.x - me.x, sh.s.z - me.z) < 4) return null;
    mapLairStats.siteTap = `walk:${sh.s.who ?? '?'}`;
    return { x: sh.s.x, z: sh.s.z };
  }
  mapLairStats.tap = h.id;
  return lairApproach(h.m, me);
}

/**
 * MAP-FIGHT-MARKS: a fresh fight site — a small dark disc with three scuff strokes (the ground torn up), amber for a boss
 * fight, brown for a mob scuffle, as faded as its marks.
 */
/** DOOR-LIFE: which print a site's creature leaves (COMBAT-TRACKS gait + species). */
function siteKind(who: string | undefined): PrintKind {
  const t = who ? MOB_TRACKS[who] ?? BOSS_TRACKS[who] : undefined;
  return printKindOf(t?.gait.kind, t?.sp);
}

/** FIGHT-SITES-KID: the kid map's paw cluster in place of the scuffed disc (pad + 4 toes per print, member colour edge). */
function drawPaws(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, boss: boolean, old: boolean, ring: string | null, seed: number, kind: PrintKind = 'paw'): void {
  const fill = old ? '#8f8a84' : boss ? '#7a4a12' : '#5a3d24';
  for (const p of pawCluster(boss, seed)) {
    const px = x + p.x * r;
    const py = y + p.y * r;
    const sz = p.s * r;
    const c = Math.cos(p.a + Math.PI / 2);
    const sn = Math.sin(p.a + Math.PI / 2);
    const at = (ox: number, oy: number): [number, number] => [px + ox * c - oy * sn, py + ox * sn + oy * c];
    const edge = ring ?? 'rgba(255,248,230,.9)'; // a light edge (or the member's colour) so prints read on any ground
    if (kind !== 'paw') {
      // DOOR-LIFE: the other print shapes, each with the same light edge
      const shapes: [number, number, number, number][] =
        kind === 'hoof' ? [[-0.24, 0, 0.2, 0.5], [0.24, 0, 0.2, 0.5]] // two cloven halves
          : kind === 'boot' ? [[0, -0.22, 0.3, 0.52], [0, 0.55, 0.26, 0.24]] // sole + heel
            : [[0, 0, 0.62, 0.62]]; // a heavy round pad
      for (const [w, f] of [[0.16, edge], [0, fill]] as const) {
        ctx.fillStyle = f;
        for (const [ox, oy, rx, ry] of shapes) {
          const [qx, qy] = at(ox * sz, oy * sz);
          ctx.beginPath();
          ctx.ellipse(qx, qy, (rx + w) * sz, (ry + w) * sz, p.a + Math.PI / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      continue;
    }
    ctx.fillStyle = edge;
    ctx.beginPath();
    ctx.ellipse(px, py, sz * 0.72, sz * 0.62, p.a, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(px, py, sz * 0.55, sz * 0.46, p.a, 0, Math.PI * 2);
    ctx.fill();
    for (const [tx, ty] of TOES) {
      // toes ahead of the pad, turned with the print (local y up = the way it walks)
      const ox = tx * sz * 0.62;
      const oy = ty * sz * 0.72;
      ctx.beginPath();
      ctx.arc(px + ox * c - oy * sn, py + ox * sn + oy * c, sz * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  mapLairStats.paws++;
  mapLairStats.prints.push(kind); // DOOR-LIFE
}

function drawSite(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, boss: boolean, a: number, old = false, calmed = false, ring: string | null = null, pulse = 0, kid = false, seed = 0, kind: PrintKind = 'paw'): void {
  ctx.globalAlpha = Math.max(0.25, a);
  if (pulse > 0) {
    // FIGHT-COLORS: the creature is still nearby — an amber halo breathes around the site
    ctx.strokeStyle = `rgba(240,164,58,${(0.25 + 0.55 * pulse).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.5, r * 0.25);
    ctx.beginPath();
    ctx.arc(x, y, r * (1.35 + 0.35 * pulse), 0, Math.PI * 2);
    ctx.stroke();
  }
  if (kid) drawPaws(ctx, x, y, r, boss, old, ring, seed, kind); // FIGHT-SITES-KID
  else {
  ctx.fillStyle = 'rgba(40,28,18,.72)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (ring) {
    // FIGHT-COLORS: the colour of the family member who met it
    ctx.strokeStyle = ring;
    ctx.lineWidth = Math.max(1.6, r * 0.24);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = old ? '#a8a8a8' : boss ? '#f0a43a' : '#c9a27a'; // MAP-FIGHT-MARKS-2: older than 5 min = grey
  ctx.lineWidth = Math.max(1.4, r * 0.22);
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.45 + i * r * 0.38, y + r * 0.5);
    ctx.lineTo(x + r * 0.05 + i * r * 0.38, y - r * 0.5);
    ctx.stroke();
  }
  } // FIGHT-SITES-KID: end of the adults' disc
  if (calmed) {
    // FIGHT-OUTCOME: a small green tick once the creature was calmed
    const bx = x + r * 0.8, by = y - r * 0.8;
    ctx.fillStyle = '#3f9d5a';
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(3, r * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.beginPath();
    ctx.moveTo(bx - r * 0.24, by);
    ctx.lineTo(bx - r * 0.05, by + r * 0.2);
    ctx.lineTo(bx + r * 0.26, by - r * 0.22);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** World map: one mark per known lair; returns the boxes drawn (later marks keep off them). */
export function drawMapLairs(
  ctx: CanvasRenderingContext2D,
  g: Game,
  X: (x: number) => number,
  Z: (z: number) => number,
  side: number,
  avoid: readonly MapBox[],
): MapBox[] {
  const st = g.state;
  const r = Math.max(8, side / 54);
  const out: MapBox[] = [];
  const shown: string[] = [];
  let labels = 0;
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);
  const marks = lairMarks(st);
  hits = [];
  drawWild(ctx, st, X, Z, side, avoid); // MAP-WILD: creature territories + Murk nests, under every other mark
  drawMapTrails(ctx, st, X, Z, side); // LAIR-COMPASS: boss trails to their lairs after rain
  doorProjection(X, Z); // DUNGEON-DOORS: badges + card draw later, over the G133 arches
  ctx.save();
  // MAP-FIGHT-MARKS: fresh fight sites first (the lair marks draw over them)
  const rs = Math.max(5, r * 0.62);
  mapLairStats.siteAt = [];
  mapLairStats.prints = []; // DOOR-LIFE
  mapLairStats.siteOld = [];
  mapLairStats.siteRing = [];
  mapLairStats.sitePulse = [];
  siteHits = [];
  for (const sx of fightSites(fightMarks.list)) {
    const x = X(sx.x);
    const y = Z(sx.z);
    if (x < rs || y < rs || x > side - rs || y > side - rs) continue;
    drawSite(ctx, x, y, rs * (st.childMode ? 2.2 : 1), sx.boss, sx.a, sx.old, sx.out === 'calmed', memberColor(st, sx.pid), sitePulse(sx, performance.now()), !!st.childMode, Math.round(Math.abs(sx.x * 7 + sx.z * 13)), siteKind(sx.who));
    mapLairStats.siteRing.push(memberColor(st, sx.pid) ?? '');
    mapLairStats.sitePulse.push(sx.out === 'here' ? 1 : 0);
    out.push({ x0: x - rs, y0: y - rs, x1: x + rs, y1: y + rs });
    siteHits.push({ px: x, py: y, r: rs, s: sx });
    mapLairStats.siteOld.push(sx.old ? 1 : 0);
    mapLairStats.siteAt.push([Math.round(x), Math.round(y), sx.boss ? 1 : 0]);
  }
  mapLairStats.sites = mapLairStats.siteAt.length;
  for (const m of marks) {
    const x = X(m.x);
    const y = Z(m.z);
    if (x < r || y < r || x > side - r || y > side - r) continue; // off this map (the kid v1 view is a window)
    ctx.fillStyle = 'rgba(40,28,18,.88)';
    ctx.strokeStyle = RING[m.state];
    ctx.lineWidth = m.state === 'awake' ? 2.5 + 1.5 * pulse : 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (m.state === 'awake') {
      ctx.globalAlpha = 0.55 * (1 - pulse);
      ctx.beginPath();
      ctx.arc(x, y, r + 3 + 5 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.font = `${Math.round(r * 1.15)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(LAIR_ICON[m.id] ?? '👑', x, y + 1);
    if (m.state === 'calmed' || m.state === 'resting') {
      const bx = x + r * 0.78;
      const by = y - r * 0.78;
      ctx.fillStyle = m.state === 'calmed' ? '#3f9d5a' : '#6d6d6d';
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `700 ${Math.round(r * 0.62)}px system-ui`;
      ctx.fillText(m.state === 'calmed' ? '✓' : 'z', bx, by + 0.5);
    }
    hits.push({ id: m.id, px: x, py: y, r, m });
    const box = { x0: x - r - 2, y0: y - r - 2, x1: x + r + 2, y1: y + r + 2 };
    out.push(box);
    shown.push(`${m.id}:${m.state}`);
    // the line under it
    const line = lairLine(m, gentle(st), !!st.childMode);
    ctx.font = `600 ${Math.round(side / 56)}px system-ui`;
    const w = ctx.measureText(line).width + 6;
    const h = Math.round(side / 56) + 4;
    const busy = [...avoid, ...out];
    // only right next to its mark (below, above, right, left): a line far away would name the wrong mark
    const tries: [number, number][] = [
      [x, y + r + h / 2 + 2],
      [x, y - r - h / 2 - 2],
      [x + r + w / 2 + 3, y],
      [x - r - w / 2 - 3, y],
    ];
    const at = tries.map(([ax, ay]) => ({ x: ax, y: ay })).find((q) => !labelHits(q.x, q.y, w, h, busy) && q.x - w / 2 >= 1 && q.x + w / 2 <= side - 1 && q.y - h / 2 >= 1 && q.y + h / 2 <= side - 1);
    if (!at) continue;
    ctx.fillStyle = 'rgba(255,248,230,.9)';
    ctx.fillRect(at.x - w / 2, at.y - h / 2, w, h);
    ctx.fillStyle = m.state === 'awake' ? '#9b2416' : '#3a2a18';
    ctx.fillText(line, at.x, at.y + 0.5);
    out.push({ x0: at.x - w / 2, y0: at.y - h / 2, x1: at.x + w / 2, y1: at.y + h / 2 });
    labels++;
  }
  ctx.restore();
  mapLairStats.drawn = shown.length;
  mapLairStats.labels = labels;
  mapLairStats.last = shown.join(';');
  mapLairStats.at = Object.fromEntries(hits.map((h) => [h.id, [Math.round(h.px), Math.round(h.py)]]));
  ctx.canvas.dataset.lairs = mapLairStats.last; // QA / e2e
  return out;
}

/** MAP-LAIRS-2 — minimap (heading-up, `range` m to the rim; same basis as hud.ts drawMinimap): each known lair inside it. */
export function drawMinimapLairs(ctx: CanvasRenderingContext2D, g: Game, w: number, range: number): void {
  const st = g.state;
  const p = st.player.position;
  const yaw = st.player.yaw;
  const scale = (w * 0.46) / range;
  const r = Math.max(6, w * 0.05);
  let n = 0;
  ctx.save();
  // MAP-FIGHT-MARKS: fresh fight sites nearby
  let ns = 0;
  for (const sx of fightSites(fightMarks.list)) {
    const dx = sx.x - p.x;
    const dz = sx.z - p.z;
    if (Math.hypot(dx, dz) > range * 0.92) continue;
    const rx = -dx * Math.cos(yaw) + dz * Math.sin(yaw);
    const rz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    drawSite(ctx, w / 2 + rx * scale, w / 2 - rz * scale, Math.max(5, w * 0.05), sx.boss, sx.a, sx.old, sx.out === 'calmed', memberColor(st, sx.pid), sitePulse(sx, performance.now()));
    ns++;
  }
  mapLairStats.miniSites = ns;
  drawMiniWild(ctx, st, w); // MAP-WILD-2: inside a territory → a tinted rim + its creatures
  drawMiniTrails(ctx, st, w, range, LAIR_ICON); // LAIR-COMPASS: trails after rain + awake lairs beyond the rim
  drawMiniEyes(ctx, st, w, range); // NIGHT-EYES: watching eyes in the dark
  for (const m of lairMarks(st)) {
    const dx = m.x - p.x;
    const dz = m.z - p.z;
    if (Math.hypot(dx, dz) > range * 0.92) continue;
    const rx = -dx * Math.cos(yaw) + dz * Math.sin(yaw);
    const rz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const x = w / 2 + rx * scale;
    const y = w / 2 - rz * scale;
    ctx.fillStyle = 'rgba(40,28,18,.88)';
    ctx.strokeStyle = RING[m.state];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = `${Math.round(r * 1.15)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(LAIR_ICON[m.id] ?? '👑', x, y + 1);
    n++;
  }
  ctx.restore();
  mapLairStats.minimap = n;
  ctx.canvas.dataset.lairs = String(n);
}

/** MAP-LAIRS-3 (map-v2 hook at the very end of the v2 draw, so doors / names / «You» never cover it): the tapped lair's card. */
export function drawLairCard(ctx: CanvasRenderingContext2D, g: Game, side: number): void {
  const st = g.state;
  drawDoors(ctx, g, side, (x, y, r, lines, ring) => drawCardBox(ctx, side, x, y, r, lines, null, ring)); // DUNGEON-DOORS: ✓ badges + the door card
  const open = card && card.until > performance.now() ? hits.find((h) => h.id === card!.id) : undefined;
  mapLairStats.cardLines = [];
  mapLairStats.siteCard = [];
  if (!open) {
    // MAP-FIGHT-MARKS-2: a tapped fight site's card (the site nearest where it was tapped; it may have merged / moved a little)
    if (!siteCard || siteCard.until <= performance.now()) {
      drawWildCard(st, (x, y, r, lines, rim) => drawCardBox(ctx, side, x, y, r, lines, null, rim)); // MAP-WILD: a zone's card
      return;
    }
    const { x: tx, z: tz } = siteCard;
    const sh = siteHits.slice().sort((a, b) => Math.hypot(a.s.x - tx, a.s.z - tz) - Math.hypot(b.s.x - tx, b.s.z - tz))[0];
    if (!sh || Math.hypot(sh.s.x - tx, sh.s.z - tz) > 20) return; // the site merged away or vanished
    const lines = siteCardLines(sh.s, getLocale() === 'ru', sh.s.pid ? memberName(st, sh.s.pid) : undefined);
    drawCardBox(ctx, side, sh.px, sh.py, sh.r, lines, memberColor(st, sh.s.pid), sh.s.out === 'calmed' ? '#3f9d5a' : sh.s.old ? '#a8a8a8' : sh.s.boss ? '#f0a43a' : '#a07a52');
    mapLairStats.siteCard = lines;
    return;
  }
  ctx.save();
  const best = (st.combat as { arenas?: Record<string, { best?: number }> } | undefined)?.arenas?.[open.id]?.best;
  const by = (st.combat as { arenas?: Record<string, { by?: string[] }> } | undefined)?.arenas?.[open.id]?.by?.map((pid) => memberName(st, pid)); // FIGHT-SITES-KID
  const lines = lairCardLines(open.m, gentle(st), best, lairFoughtAgo(open.m, fightMarks.list), by);
  const fs = Math.round(side / 48);
  ctx.font = `600 ${fs}px system-ui`;
  const cw = Math.max(...lines.map((q) => ctx.measureText(q).width)) + 16;
  const ch = lines.length * (fs + 5) + 10;
  let cx = open.px + open.r + 8;
  if (cx + cw > side - 4) cx = open.px - open.r - 8 - cw;
  const cy = Math.max(4, Math.min(side - ch - 4, open.py - ch / 2));
  ctx.fillStyle = 'rgba(255,248,230,.97)';
  ctx.strokeStyle = RING[open.m.state];
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 6);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  lines.forEach((q, i) => {
    ctx.font = `${i ? 500 : 700} ${fs}px system-ui`;
    ctx.fillStyle = i ? '#4a3a26' : '#2a1d10';
    ctx.fillText(q, cx + 8, cy + 6 + i * (fs + 5));
  });
  mapLairStats.cardLines = lines;
  ctx.restore();
}

/** MAP-FIGHT-MARKS-2: a small card box beside a map point (same look as the lair card). */
function drawCardBox(ctx: CanvasRenderingContext2D, side: number, px: number, py: number, r: number, lines: string[], dot: string | null, ring: string): void {
  ctx.save();
  const fs = Math.round(side / 48);
  ctx.font = `600 ${fs}px system-ui`;
  const cw = Math.max(...lines.map((q) => ctx.measureText(q).width)) + 16 + (dot ? fs : 0);
  const ch = lines.length * (fs + 5) + 10;
  let cx = px + r + 8;
  if (cx + cw > side - 4) cx = px - r - 8 - cw;
  const cy = Math.max(4, Math.min(side - ch - 4, py - ch / 2));
  ctx.fillStyle = 'rgba(255,248,230,.97)';
  ctx.strokeStyle = ring;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 6);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  lines.forEach((q, i) => {
    ctx.font = `${i ? 500 : 700} ${fs}px system-ui`;
    ctx.fillStyle = i ? '#4a3a26' : '#2a1d10';
    ctx.fillText(q, cx + 8, cy + 6 + i * (fs + 5));
    if (dot && /^(Встреча|Met by):/.test(q)) {
      // FIGHT-COLORS: the member's colour after the name
      ctx.fillStyle = dot;
      ctx.beginPath();
      ctx.arc(cx + 8 + ctx.measureText(q).width + fs * 0.55, cy + 6 + i * (fs + 5) + fs * 0.55, fs * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.restore();
}
