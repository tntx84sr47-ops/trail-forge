/**
 * WORLD MAP-REAL-24 «living map»: what moves in the world shows on the map.
 * - Caravans (st.caravans) on every zoom: a small cart turned along its way (a horse ahead if it has one), its cargo as
 *   emoji, and a faint dotted line to the village it is going to.
 * - On the ×4 / ×8 close-up, the village people (st.npcs) as small figures by what they do: builders (orange, a hammer
 *   tick that rises and falls) at the house going up, workers (green), walkers (sand), resting (grey); a carried load is
 *   a small dot of its colour. Hostile people and fights are left out (Family / Classic are non-violent; raids too).
 * Pure 2D canvas, no three import (root tests can load it).
 */
import { STOCK_ICON } from './map-buildings';

export interface MapCaravan { id: string; toId: string; x: number; z: number; yaw: number; horse?: boolean; cargo: Partial<Record<string, number>> }
export interface MapVillagePoint { id: string; center: { x: number; z: number } }
export interface MapPerson { id: string; x: number; z: number; yaw: number; anim: string; hostile?: boolean; cargo?: { resource: string; amount: number } | null }

export const mapLifeStats = { caravans: 0, cargo: '', people: 0, builders: 0, workers: 0 };

/** The two biggest loads of a caravan as emoji («🪵🌾»), or '' when it travels empty. */
export function cargoIcons(cargo: Partial<Record<string, number>>): string {
  return Object.entries(cargo)
    .filter(([, n]) => (n ?? 0) > 0)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .slice(0, 2)
    .map(([k]) => STOCK_ICON[k] ?? '')
    .join('');
}

/** Caravans on the map; `scale` grows the cart a little on the close-ups. Returns how many were drawn. */
export function drawCaravans(ctx: CanvasRenderingContext2D, list: readonly MapCaravan[], villages: readonly MapVillagePoint[], X: (x: number) => number, Z: (z: number) => number, side: number, scale = 1): number {
  let n = 0;
  const cargoSeen: string[] = [];
  ctx.save();
  for (const c of list) {
    const x = X(c.x), y = Z(c.z);
    if (x < -20 || y < -20 || x > side + 20 || y > side + 20) continue;
    const to = villages.find((v) => v.id === c.toId);
    if (to) { // where it is going: a faint dotted line
      ctx.strokeStyle = 'rgba(110,70,30,.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(X(to.center.x), Z(to.center.z));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const dx = Math.sin(c.yaw), dy = Math.cos(c.yaw); // heading on the page (x right, z down)
    const L = 5 * scale, W = 3 * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#8a5a2b'; // the cart bed
    ctx.strokeStyle = '#3d2a14';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-L, -W, 2 * L, 2 * W, 1.5);
    else ctx.rect(-L, -W, 2 * L, 2 * W);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b1d0e'; // wheels
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(-L * 0.2, s * (W + 0.8 * scale), 1.3 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    if (c.horse) { // the horse ahead of the cart
      ctx.fillStyle = '#6b4423';
      ctx.beginPath();
      ctx.ellipse(L + 4 * scale, 0, 3.2 * scale, 1.6 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    const icons = cargoIcons(c.cargo);
    if (icons) {
      ctx.font = `${Math.round(10 * Math.max(1, scale * 0.8))}px system-ui`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(icons, x + L + 3, y - W - 5);
      cargoSeen.push(icons);
    }
    n++;
  }
  ctx.restore();
  mapLifeStats.caravans = n;
  mapLifeStats.cargo = cargoSeen.join(',');
  return n;
}

const CARGO_RGB: Record<string, string> = { wood: '#8a5a2b', stone: '#8d8a82', fiber: '#c9b45a', food: '#d08a3a', hide: '#9a6a4a', tools: '#5a6470', goods: '#b07a3a', coins: '#d8b040' };
const ANIM_FILL: Record<string, string> = { build: '#e07a2a', work: '#4f8a3a', walk: '#d8c39a', idle: '#9a958a' };

/** Village people on the close-up (k = px per metre, t = seconds for the builders' hammer). Returns how many were drawn. */
export function drawPeople(ctx: CanvasRenderingContext2D, list: readonly MapPerson[], X: (x: number) => number, Z: (z: number) => number, k: number, side: number, t: number): number {
  let n = 0;
  let builders = 0;
  let workers = 0;
  const r = Math.max(2.3, 0.45 * k); // px: a person stays a readable dot on the ×4 close-up (~1.6 px/m)
  ctx.save();
  for (const p of list) {
    if (p.hostile || p.anim === 'fight') continue; // non-violent maps: no fights shown
    const x = X(p.x), y = Z(p.z);
    if (x < -5 || y < -5 || x > side + 5 || y > side + 5) continue;
    ctx.fillStyle = ANIM_FILL[p.anim] ?? ANIM_FILL.idle!;
    ctx.strokeStyle = 'rgba(40,25,10,.8)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (p.anim === 'build') { // a hammer tick that rises and falls
      builders++;
      const a = -Math.PI / 4 + 0.6 * Math.sin(t * 6 + n);
      ctx.strokeStyle = '#3d2a14';
      ctx.lineWidth = Math.max(1, r * 0.4);
      ctx.beginPath();
      ctx.moveTo(x + r * 0.6, y - r * 0.6);
      ctx.lineTo(x + r * 0.6 + Math.cos(a) * r * 1.6, y - r * 0.6 + Math.sin(a) * r * 1.6);
      ctx.stroke();
    } else if (p.anim === 'work') workers++;
    if (p.cargo && p.cargo.amount > 0) { // what they carry, on their back
      ctx.fillStyle = CARGO_RGB[p.cargo.resource] ?? '#8a5a2b';
      ctx.beginPath();
      ctx.arc(x - Math.sin(p.yaw) * r * 1.1, y - Math.cos(p.yaw) * r * 1.1, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    n++;
  }
  ctx.restore();
  mapLifeStats.people = n;
  mapLifeStats.builders = builders;
  mapLifeStats.workers = workers;
  return n;
}

if (typeof window !== 'undefined') (window as unknown as { __tfMapLife?: unknown }).__tfMapLife = mapLifeStats;
