/**
 * T-24 — producers of the quest signals nobody emitted yet: poi:*, lantern:*, find:crew_mark, night:survived.
 * Sites come from data/world-map.json (v2 coordinates); the small v1 map scales them toward the camp.
 * Deterministic, no randomness. Visited sites are remembered in quests.flags as `site:<id>`.
 */
import type { GameState } from './types.ts';
import worldMap from '../data/world-map.json';
import { currentStep, emitSignal, ensureQuests, type QuestEnv } from './quests.ts';

export interface QuestSite {
  id: string;
  signal: string;
  x: number;
  z: number;
  radius: number;
}

interface MapPoi { id: string; x: number; z: number; radius?: number; signal?: string }
interface MapLantern { id: string; x: number; z: number; mapId?: string }
const WM = worldMap as unknown as { poi: MapPoi[]; lanterns: MapLantern[]; lake: { x: number; z: number } };

const V1_SCALE = 0.28;
const MARK_OFFSETS: [number, number][] = [[-34, 22], [18, 46], [52, -14]];

/** All sites for a world version, positions in world metres. */
export function questSites(worldV: 1 | 2 = 1): QuestSite[] {
  const k = worldV === 2 ? 1 : V1_SCALE;
  const out: QuestSite[] = [];
  for (const p of WM.poi) {
    if (!p.signal || !p.signal.startsWith('poi:')) continue;
    out.push({ id: p.id, signal: p.signal, x: p.x * k, z: p.z * k, radius: Math.max(10, (p.radius ?? 12) * (worldV === 2 ? 1 : 1.2)) });
  }
  for (const l of WM.lanterns) {
    if (l.id === 'crossroads') continue;
    out.push({ id: `lantern_${l.id}`, signal: `lantern:${l.id}`, x: l.x * k, z: l.z * k, radius: 7 });
  }
  MARK_OFFSETS.forEach(([dx, dz], i) => {
    out.push({ id: `crew_mark_${i}`, signal: 'find:crew_mark', x: WM.lake.x * k + dx * 1.6, z: WM.lake.z * k + dz * 1.6, radius: 5 });
  });
  return out;
}

const SITES: Record<1 | 2, QuestSite[]> = { 1: questSites(1), 2: questSites(2) };
const isNight = (t: number) => t > 0.85 || t < 0.15;
const nearVillage = (state: GameState, x: number, z: number) => state.villages.some((v) => Math.hypot(x - v.center.x, z - v.center.z) <= 40 + v.radius * 0.5);

/** A claim belongs to an active step, not to exploration before its chapter.
 * Legacy site:* flags are retained for save compatibility but are not proof of a quest claim. */
function siteClaims(state: GameState, site: QuestSite): string[] {
  const q = ensureQuests(state);
  const keys: string[] = [];
  for (const id of Object.keys(q.active)) {
    const cur = currentStep(state, id);
    if (!cur) continue;
    const goals = cur.step.goals ?? (cur.step.goal ? [cur.step.goal] : []);
    if (goals.some(g => g.signal === site.signal)) keys.push(`site-claim:${id}:${cur.step.id}:${site.id}`);
  }
  return keys;
}

/** Current objective sites only. Never advertise or consume a future chapter's location. */
export function activeSites(state: GameState): QuestSite[] {
  const q = ensureQuests(state);
  const sites = SITES[state.worldV === 2 ? 2 : 1];
  return sites.filter(s => {
    const keys = siteClaims(state, s);
    // Canon currently has one step per site signal. If future simultaneous goals share
    // a signal, don't emit a duplicate into a step that has already claimed this site.
    return keys.length > 0 && keys.every(k => !q.flags[k]);
  });
}

let nightT = 0;
let wasNight = false;
let nightNearVillage = true;

/** Once a second from tickQuests' caller. */
export function tickQuestSites(state: GameState, dt: number, env: QuestEnv): void {
  nightT += dt;
  if (nightT < 1) return;
  nightT = 0;
  const q = ensureQuests(state);
  if (!Object.keys(q.active).length) return;
  const flags = q.flags as Record<string, true>;
  const pos = state.player.position;
  const night = isNight(state.timeOfDay);
  if (night && !wasNight) nightNearVillage = true;
  if (night && !nearVillage(state, pos.x, pos.z)) nightNearVillage = false;
  if (!night && wasNight && nightNearVillage) emitSignal(state, 'night:survived', env);
  wasNight = night;
  for (const s of activeSites(state)) {
    if (Math.hypot(pos.x - s.x, pos.z - s.z) > s.radius) continue;
    const keys = siteClaims(state, s);
    if (!keys.length || keys.some(k => flags[k])) continue;
    for (const k of keys) flags[k] = true;
    flags[`site:${s.id}`] = true;
    emitSignal(state, s.signal, env);
  }
}
