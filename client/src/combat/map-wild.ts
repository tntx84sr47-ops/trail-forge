/**
 * MAP-WILD (COMBAT) — where wild creatures roam, on the v2 world map (model: shared/combat/wild-zones.ts).
 * Each known spawn zone is a soft irregular territory patch tinted by its land, with a small cream pill holding the
 * glyphs of the creatures out now (a moon at night); Murk nests are small dark marks (burnt ones grey and crossed).
 * An adult tap on a pill opens a card (title, by day, at night). The child sees the same patches and glyphs; its
 * map walk ignores them (a child is not sent toward wolves). Drawn first by drawMapLairs, under every other mark.
 */
import type { GameState } from '@shared/types.ts';
import { edgeFactor, liveLine, roamR, wildCardLines, wildNests, wildNow, wildZones, zoneAt, type WildZone } from '@shared/combat/wild-zones.ts';
import { fightMarks, foughtLine, lairFoughtAgo } from './marks-store'; // MAP-WILD-2: the last scuffle inside a zone
import { getLocale } from '../i18n';
import { lairMarks } from '@shared/combat/lair-marks.ts';
import type { MapBox } from '@shared/world/map-walk.ts';

const TINT: Record<string, string> = {
  forest_fauna: '93,122,58',
  meadow_fauna: '167,165,63',
  lake_fauna: '63,127,154',
  ridge_fauna: '122,111,102',
  coast_fauna: '165,100,58',
};
const CARD_MS = 3200;

export const wildStats = { zones: 0, nests: 0, burnt: 0, glyphs: [] as string[][], night: false, card: [] as string[], tap: '', at: [] as [number, number][], cardMs: 0 };

let pills: { z: WildZone; px: number; py: number; w: number; h: number }[] = [];
let card: { id: string; until: number } | null = null;

/** Territory patches, nests and pills. X / Z map world metres to canvas px. */
export function drawWild(ctx: CanvasRenderingContext2D, st: GameState, X: (x: number) => number, Z: (z: number) => number, side: number, avoid: readonly MapBox[] = []): void {
  const zones = wildZones(st);
  // keep the pills off names, springs, doors and the lair marks drawn after us
  const lr = Math.max(8, side / 54) + 3;
  const busy: MapBox[] = [...avoid, ...lairMarks(st).map((m) => ({ x0: X(m.x) - lr, y0: Z(m.z) - lr, x1: X(m.x) + lr, y1: Z(m.z) + lr }))];
  const free = (b: MapBox) => !busy.some((q) => b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0);
  pills = [];
  wildStats.zones = 0;
  wildStats.glyphs = [];
  wildStats.at = [];
  ctx.save();
  for (const z of zones) {
    const cx = X(z.x), cy = Z(z.z);
    // the roaming ground: the spawn circle plus how far a creature follows before it goes home (ecology LEASH)
    const pr = Math.max(side / 34, Math.abs(X(z.x + roamR(z)) - cx));
    if (cx + pr < 0 || cy + pr < 0 || cx - pr > side || cy - pr > side || pr < 3) continue;
    const tint = TINT[z.id] ?? '120,110,90';
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = pr * edgeFactor(z.id, a);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(cx, cy, pr * 0.2, cx, cy, pr * 1.1);
    g.addColorStop(0, `rgba(${tint},${z.night ? 0.3 : 0.22})`);
    g.addColorStop(1, `rgba(${tint},0.04)`);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = `rgba(${tint},0.55)`;
    ctx.stroke();
    ctx.setLineDash([]);
    // the pill: glyphs of the creatures out now (a moon in front at night)
    const gl = z.night ? ['🌙', ...z.glyphs] : z.glyphs;
    const fs = Math.max(10, Math.round(side / 52));
    ctx.font = `${fs}px system-ui`;
    const w = gl.length * fs * 1.15 + 8, h = fs + 6;
    const spots: [number, number][] = [[0, 0], [0, h + 2], [0, -h - 2], [w * 0.6, 0], [-w * 0.6, 0], [0, 2 * (h + 2)], [0, -2 * (h + 2)], [w * 0.6, h + 2], [-w * 0.6, h + 2]];
    let px = cx - w / 2, py = cy - h / 2;
    for (const [dx, dy] of spots) {
      const b = { x0: cx - w / 2 + dx, y0: cy - h / 2 + dy, x1: cx + w / 2 + dx, y1: cy + h / 2 + dy };
      if (free(b)) {
        px = b.x0;
        py = b.y0;
        break;
      }
    }
    busy.push({ x0: px, y0: py, x1: px + w, y1: py + h });
    ctx.fillStyle = z.night ? 'rgba(46,52,82,.82)' : 'rgba(250,243,226,.88)';
    ctx.strokeStyle = `rgba(${tint},0.9)`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(px, py, w, h, h / 2);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    gl.forEach((s, i) => {
      const gx = px + 4 + fs * 1.15 * (i + 0.5), gy = py + h / 2 + 1;
      if (z.night && i > 0) {
        // MAP-WILD-2: a light disc behind each creature glyph on the dark night pill, so dark ones (bat, spider) read
        ctx.fillStyle = 'rgba(214,222,240,.82)';
        ctx.beginPath();
        ctx.arc(gx, gy - 1, fs * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillText(s, gx, gy);
    });
    pills.push({ z, px, py, w, h });
    wildStats.zones++;
    wildStats.glyphs.push(z.glyphs);
    wildStats.at.push([Math.round(px + w / 2), Math.round(py + h / 2)]);
    wildStats.night = z.night;
  }
  // Murk nests
  let nn = 0, nb = 0;
  const nr = Math.max(4, side / 110);
  for (const n of wildNests(st)) {
    const x = X(n.x), y = Z(n.z);
    if (x < nr || y < nr || x > side - nr || y > side - nr) continue;
    ctx.fillStyle = n.burnt ? 'rgba(150,150,150,.7)' : 'rgba(58,34,78,.88)';
    ctx.strokeStyle = n.burnt ? 'rgba(90,90,90,.9)' : 'rgba(160,110,200,.9)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(x, y, nr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (n.burnt) {
      ctx.strokeStyle = 'rgba(60,60,60,.9)';
      ctx.beginPath();
      ctx.moveTo(x - nr * 0.6, y - nr * 0.6);
      ctx.lineTo(x + nr * 0.6, y + nr * 0.6);
      ctx.moveTo(x + nr * 0.6, y - nr * 0.6);
      ctx.lineTo(x - nr * 0.6, y + nr * 0.6);
      ctx.stroke();
      nb++;
    }
    nn++;
  }
  wildStats.nests = nn;
  wildStats.burnt = nb;
  ctx.restore();
}

/** Adult tap (canvas px): on a zone's pill → its card. True when used. */
export function wildTap(px: number, py: number): boolean {
  const p = pills.find((q) => px >= q.px - 4 && px <= q.px + q.w + 4 && py >= q.py - 4 && py <= q.py + q.h + 4);
  if (!p) return false;
  card = { id: p.z.id, until: performance.now() + (wildStats.cardMs || CARD_MS) };
  wildStats.tap = p.z.id;
  return true;
}

export function closeWildCard(): void {
  card = null;
}

/** The open card, if any; `box` draws it (the lairs' card style). */
export function drawWildCard(st: GameState, box: (px: number, py: number, r: number, lines: string[], rim: string) => void): boolean {
  wildStats.card = [];
  if (!card || card.until <= performance.now()) return false;
  const p = pills.find((q) => q.z.id === card!.id);
  if (!p) return false;
  const ru = getLocale() === 'ru';
  // MAP-WILD-2: who is out there right now, else the last scuffle inside the roaming ground
  const ago = lairFoughtAgo({ x: p.z.x, z: p.z.z, radius: roamR(p.z) / 1.1 }, fightMarks.list);
  const lines = wildCardLines(p.z, ru, liveLine(wildNow(st, p.z.id, ru), ru, ago === null ? null : foughtLine(ago, ru)));
  box(p.px + p.w / 2, p.py + p.h / 2, p.h / 2, lines, `rgb(${TINT[p.z.id] ?? '120,110,90'})`);
  wildStats.card = lines;
  return true;
}

export const miniWildStats = { zone: '', glyphs: [] as string[] };

/**
 * MAP-WILD-2 (round minimap): standing inside a known territory tints the rim in the zone's colour and shows its
 * creatures out now as a small pill at the top («you are in wolf land»), adult and child alike.
 */
export function drawMiniWild(ctx: CanvasRenderingContext2D, st: GameState, w: number): void {
  const p = st.player.position;
  const z = zoneAt(st, p.x, p.z);
  miniWildStats.zone = z?.id ?? '';
  miniWildStats.glyphs = z?.glyphs ?? [];
  if (!z) return;
  const tint = TINT[z.id] ?? '120,110,90';
  ctx.save();
  ctx.strokeStyle = `rgba(${tint},0.85)`;
  ctx.lineWidth = Math.max(3, w * 0.035);
  ctx.setLineDash([w * 0.05, w * 0.03]);
  ctx.beginPath();
  ctx.arc(w / 2, w / 2, w / 2 - ctx.lineWidth / 2 - w * 0.07, 0, Math.PI * 2); // inside the wooden frame that covers the canvas edge
  ctx.stroke();
  ctx.setLineDash([]);
  const gl = z.night ? ['🌙', ...z.glyphs] : z.glyphs;
  const fs = Math.max(9, Math.round(w * 0.085));
  ctx.font = `${fs}px system-ui`;
  const pw = gl.length * fs * 1.1 + 6, ph = fs + 4;
  const px = w / 2 - pw / 2, py = w * 0.15;
  ctx.fillStyle = z.night ? 'rgba(46,52,82,.85)' : 'rgba(250,243,226,.9)';
  ctx.strokeStyle = `rgba(${tint},0.95)`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, ph / 2);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  gl.forEach((s, i) => ctx.fillText(s, px + 3 + fs * 1.1 * (i + 0.5), py + ph / 2 + 1));
  ctx.restore();
}
