/**
 * T-24 — producers of the quest signals nobody emitted yet: poi:*, lantern:*, find:crew_mark, night:survived.
 * Sites come from data/world-map.json (v2 coordinates); the small v1 map scales them toward the camp.
 * Deterministic, no randomness. Visited sites are remembered in quests.flags as `site:<id>`.
 */
import type { GameState } from './types.ts';
import worldMap from '../data/world-map.json';
import { currentStep, emitSignal, ensureQuests, type QuestEnv } from './quests.ts';
import { spaceSlot, world2Spaces } from './world/spaces.ts';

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
const V2_MARK_R = 100;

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
    // v2: on the dry shore, V2_MARK_R from the lake centre (the v2 shore is ~83 m out); v1 unchanged.
    const l = Math.hypot(dx, dz);
    const m = worldV === 2 ? V2_MARK_R / l : 1.6;
    out.push({ id: `crew_mark_${i}`, signal: 'find:crew_mark', x: WM.lake.x * k + dx * m, z: WM.lake.z * k + dz * m, radius: 5 });
  });
  return out;
}

const SITES: Record<1 | 2, QuestSite[]> = { 1: questSites(1), 2: questSites(2) };
const V2_SITES = new Map<string, QuestSite[]>();
/** v2 sites of one world: a lantern standing in a dungeon space is at its `lantern:<id>` slot (W8, docs/world/SPACES.md);
 *  e.g. lantern:lake, authored in the middle of the lake, is inside the flooded shrine near its door. */
export function questSitesV2(seed: number, mapId: GameState['mapId']): QuestSite[] {
  const key = `${seed}|${mapId}`;
  let out = V2_SITES.get(key);
  if (!out) {
    const spaces = world2Spaces(seed, mapId).dungeons;
    out = SITES[2].map((s) => {
      if (!s.signal.startsWith('lantern:')) return s;
      for (const d of spaces) {
        const slot = spaceSlot(d, s.signal);
        if (slot) return { ...s, x: slot.x, z: slot.z };
      }
      return s;
    });
    if (V2_SITES.size > 8) V2_SITES.clear();
    V2_SITES.set(key, out);
  }
  return out;
}
const isNight = (t: number) => t > 0.85 || t < 0.15;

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
  const sites = state.worldV === 2 ? questSitesV2(state.seed, state.mapId) : SITES[1];
  return sites.filter(s => {
    const keys = siteClaims(state, s);
    // Canon currently has one step per site signal. If future simultaneous goals share
    // a signal, don't emit a duplicate into a step that has already claimed this site.
    return keys.length > 0 && keys.every(k => !q.flags[k]);
  });
}

/** Once a second for sites; night eligibility is checked on each simulation tick.
 *  Track the actual forest defence step, not an arbitrary village or another game's clock.
 *  No credit for loading an old save at midnight. Never trust a client signal for a completed night.
 */
export function tickQuestSites(state: GameState, dt: number, env: QuestEnv): void {
  if(!Number.isFinite(dt)||dt<=0)return;
  const q = ensureQuests(state);
  const t=q.siteNight??=( {elapsed:0,phase:'unknown',qualified:false} );
  if(!Number.isFinite(t.elapsed)||t.elapsed<0||!['unknown','day','night'].includes(t.phase)){
    t.elapsed=0;t.phase='unknown';t.qualified=false;
  }
  const flags = q.flags as Record<string, true>;
  const pos = state.player.position;
  const night=isNight(state.timeOfDay);
  const defending=q.active.ch4_thorn?.step==='night_defense';
  const forest=state.villages.find(v=>v.id==='forest');
  // Shared quest: at least one online human must remain in the defence area at every tick.
  const ids=Object.values(state.players).filter(m=>m.online).map(m=>m.id);
  const defended=defending&&!!forest&&(ids.length?ids:[state.activeId]).some(id=>{
    const p=id===state.activeId?pos:state.slices[id]?.player.position;
    return !!p&&Math.hypot(p.x-forest.center.x,p.z-forest.center.z)<=40+forest.radius*.5;
  });
  if(night){
    if(t.phase!=='night')t.qualified=t.phase==='day'&&defended;
    else t.qualified=t.qualified===true&&defended;
    t.phase='night';
  }else{
    const survived=t.phase==='night'&&t.qualified===true&&defended;
    t.phase='day';t.qualified=false;
    if(survived)emitSignal(state,'night:survived',env);
  }
  t.elapsed+=dt;
  if(t.elapsed<1)return;
  t.elapsed%=1;
  if (!Object.keys(q.active).length) return;
  for (const s of activeSites(state)) {
    if (Math.hypot(pos.x - s.x, pos.z - s.z) > s.radius) continue;
    const keys = siteClaims(state, s);
    if (!keys.length || keys.some(k => flags[k])) continue;
    for (const k of keys) flags[k] = true;
    flags[`site:${s.id}`] = true;
    emitSignal(state, s.signal, env);
  }
}
