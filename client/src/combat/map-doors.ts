/**
 * DUNGEON-DOORS (COMBAT, claude5) — the 8 dungeon doors on the v2 world map tell how the family stands there
 * (model: shared/combat/door-art-model.ts doorState / doorCardLines):
 * - its keeper finished → a green ✓ badge on the door's purple arch (S-c8e41c3);
 * - a checkpoint saved → an amber badge with the room number; a run on now → a pulsing amber ring;
 * - an adult tap on a door → a card: name, «keeper calmed ×N ✓», the checkpoint room or «not explored yet» (S-1903509).
 * map-v2 draws the arches (G133, WORLD); this draws on top of them from MAP-LAIRS' last hook (drawLairCard), using the
 * projection drawMapLairs saw this frame. Read-only.
 */
import type { Game } from '@shared/index.ts';
import { DOOR_AT, DUNGEON_DEFS, dungeonRecords } from '@shared/combat/dungeons.ts';
import { spaceProvider, toWorld } from '@shared/combat/space-provider.ts';
import { gentle } from '@shared/combat/rules.ts';
import { doorCardLines, doorState, type DoorState } from '@shared/combat/door-art-model.ts';
import { getLocale } from '../i18n';

/** For tests / e2e (`__tfB1.mapDoors`). `cardMs` > 0 holds a tapped card that long (slow CI frames). */
export const mapDoorStats = { badges: [] as [string, DoorState, number, number][], card: '', cardLines: [] as string[], cardMs: 0 };

const CARD_MS = 4000;
let X: ((x: number) => number) | null = null;
let Z: ((z: number) => number) | null = null;
let hits: { id: string; px: number; py: number }[] = [];
let card: { id: string; until: number } | null = null;

/** drawMapLairs: remember this frame's world → map projection. */
export function doorProjection(x: (x: number) => number, z: (z: number) => number): void {
  X = x;
  Z = z;
}

export function closeDoorCard(): void {
  card = null;
}

/** An adult tap at map px: on a door → its card opens (true). */
export function doorTap(px: number, py: number): boolean {
  const h = hits.find((q) => Math.hypot(px - q.px, py - q.py) <= 11);
  if (!h) return false;
  card = { id: h.id, until: performance.now() + (mapDoorStats.cardMs || CARD_MS) };
  mapDoorStats.card = h.id;
  return true;
}

/** Badges over the arches + the open card (drawn last). `box` draws a card beside a point (MAP-LAIRS look). */
export function drawDoors(ctx: CanvasRenderingContext2D, g: Game, side: number, box: (x: number, y: number, r: number, lines: string[], ring: string) => void): void {
  const st = g.state;
  hits = [];
  mapDoorStats.badges = [];
  mapDoorStats.cardLines = [];
  if (!X || !Z || st.worldV !== 2) return;
  const recs = dungeonRecords(st);
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 170);
  const fs = Math.max(8, Math.round(side / 60));
  ctx.save();
  for (const d of spaceProvider().dungeons(st)) {
    const w = toWorld(d, DOOR_AT);
    const x = X(w.x);
    const y = Z(w.z);
    if (x < 0 || y < 0 || x > side || y > side) continue;
    hits.push({ id: d.id, px: x, py: y });
    const rec = recs[d.id];
    const s = doorState(rec);
    mapDoorStats.badges.push([d.id, s, Math.round(x), Math.round(y)]);
    if (s === 'new') continue;
    const bx = x + 6;
    const by = y - 6;
    if (s === 'running') {
      ctx.strokeStyle = '#f0a43a';
      ctx.lineWidth = 1.5 + 1.5 * pulse;
      ctx.beginPath();
      ctx.arc(x, y + 1, 9 + 2 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    const cleared = (rec?.wins ?? 0) > 0;
    ctx.fillStyle = cleared ? '#3f9d5a' : '#d08a1b';
    ctx.strokeStyle = '#fff8e6';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, fs * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.round(fs * 0.9)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleared ? '✓' : String((s === 'running' ? rec?.room ?? 0 : rec?.cp ?? 0) + 1), bx, by + 0.5);
  }
  ctx.restore();
  if (!card || card.until <= performance.now()) return;
  const h = hits.find((q) => q.id === card!.id);
  if (!h) return;
  const def = DUNGEON_DEFS[h.id];
  const lines = doorCardLines(h.id, recs[h.id], def?.rooms.length ?? 0, getLocale() === 'ru', !gentle(st));
  const s = doorState(recs[h.id]);
  box(h.px, h.py, 8, lines, (recs[h.id]?.wins ?? 0) > 0 ? '#3f9d5a' : s === 'new' ? '#5a3a8a' : '#d08a1b');
  mapDoorStats.cardLines = lines;
}
