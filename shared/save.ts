import type { GameState, SaveBlob } from './types.ts';
import { sanitizeSkills } from './skills.ts';
import { sanitizeHeroLook } from './hero-look.ts';
import { levelStats } from './balance.ts';
import { isProfileId } from './profiles.ts';
import { migrateStory } from './story.ts';
import { ensureMarket } from './market.ts';
import { applyItemsSave } from './migrate/items-save.ts'; // ==== ITEMS ====
import { restoreHorseGear } from './horse-gear-play.ts'; // ==== LEAD ====
import { grantStartCapital } from './start-capital.ts'; // ==== LEAD ==== starting capital
import { clearNodesUnderBuilds } from './resource-clear.ts'; // ==== LIVEOPS ==== W2-02
import { guardSaveBlob } from './migrate/items-save-guard.ts'; // ==== ITEMS ==== I10
import { loadDungeons, saveDungeons } from './combat/dungeons.ts'; // ==== COMBAT ====
import { sanitizeDelta } from './world/terrain-delta.ts'; // ==== WORLD ==== T-36 WE10b
import { sanitizeLogs } from './world/logs.ts'; // ==== WORLD ==== W-C1
import { sanitizeHorseLife } from './world/horse-life.ts'; // ==== WORLD ==== WQ3 H1a
import { sanitizeBoats } from './world/boats.ts'; // ==== WORLD ==== WQ3 B1
import { sanitizeHotbar, sanitizePrefs } from './loadout.ts'; // ==== LEAD ====

export const SAVE_VERSION = 4;
export const MIN_SAVE_VERSION = 1;

function utf8ToBytes(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function bytesToUtf8(b: Uint8Array): string {
  return new TextDecoder().decode(b);
}

/** Base64 encode (Node + browser, no DOM atob/btoa required). */
function hasNodeBuffer(): boolean {
  return typeof globalThis !== 'undefined' && 'Buffer' in globalThis;
}

export function encodeSaveCode(json: string): string {
  if (hasNodeBuffer()) {
    const Buf = (globalThis as unknown as { Buffer: { from(s: string, enc: string): { toString(enc: string): string } } })
      .Buffer;
    return Buf.from(json, 'utf8').toString('base64');
  }
  const bytes = utf8ToBytes(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

export function decodeSaveCode(code: string): string {
  if (hasNodeBuffer()) {
    const Buf = (globalThis as unknown as { Buffer: { from(s: string, enc: string): { toString(enc: string): string } } })
      .Buffer;
    return Buf.from(code, 'base64').toString('utf8');
  }
  const binary = atob(code);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytesToUtf8(bytes);
}

export function serializeState(state: GameState): string {
  const blob: SaveBlob = {
    v: SAVE_VERSION,
    seed: state.seed,
    mapId: state.mapId,
    score: state.captureScore,
    // ==== WORLD begin ====
    ...(state.worldV === 2 ? { worldV: 2 as const } : {}), // T-36 A4: v1 saves stay byte-identical
    // ==== WORLD end ====
    state: {
      ...(state.terrainDelta ? { terrainDelta: state.terrainDelta } : {}), // ==== WORLD ==== T-36 WE10b: saved only when present
      ...(state.logs?.length ? { logs: state.logs } : {}), // ==== WORLD ==== W-C1 felled logs stay until picked up
      ...(state.horseLife ? { horseLife: state.horseLife } : {}), // ==== WORLD ==== WQ3 H1a
      ...(state.boats?.length ? { boats: state.boats } : {}), // ==== WORLD ==== WQ3 B1
      inventory: state.inventory,
      vitals: state.vitals,
      builds: state.builds,
      farms: state.farms,
      journal: state.journal,
      album: state.album,
      captureScore: state.captureScore,
      ward: state.ward,
      ...(state.spawnBed ? { spawnBed: state.spawnBed } : {}), // ==== GROK:spawnBed ====
      labor: state.labor,
      equipment: state.equipment,
      equipQ: state.equipQ, itemSeq: state.itemSeq, toolDurability: state.toolDurability, // ==== ITEMS ====
      bossPay: state.bossPay, // ==== ITEMS ==== OD-1b
      hotbar: state.hotbar, hotbarIndex: state.hotbarIndex, // ==== LEAD ==== what is in hand survives a reload (it did not)
      ...(state.loadout ? { loadout: state.loadout } : {}),
      ...(state.craftQueue?.length ? { craftQueue: state.craftQueue } : {}), // ==== ITEMS ==== IQ1 queued jobs keep their reserved materials
      toolLevels: state.toolLevels,
      tradePack: state.tradePack,
      villages: state.villages,
      caravans: state.caravans,
      raids: state.raids,
      npcs: state.npcs,
      simTime: state.simTime,
      coins: state.coins,
      cart: state.cart,
      traderSales: state.traderSales,
      selectedVillageId: state.selectedVillageId,
      discovered: state.discovered,
      childMode: state.childMode,
      controlProfile: state.controlProfile,
      skills: state.skills,
      horses: state.horses,
      familyMode: state.familyMode,
      companion: state.companion,
      companions: state.companions,
      parental: state.parental,
      heroLook: state.heroLook,
      activeQuest: state.activeQuest,
      market: state.market,
      quests: state.quests,
      combat: saveDungeons(state), // ==== COMBAT ==== K4 dungeon checkpoints
      story: state.story ? ({ ...state.story, sites: undefined } as unknown as GameState['story']) : undefined,
      player: {
        id: state.player.id,
        position: state.player.position,
        yaw: state.player.yaw,
        slots: state.player.slots,
      } as GameState['player'],
    },
  };
  return encodeSaveCode(JSON.stringify(blob));
}

/**
 * Upgrade an older save blob to the current format. Each step only fills what the previous
 * format did not know about; fields a version never had are left absent so `applySaveBlob`
 * keeps the new-game defaults. Returns null for unknown (future or corrupt) versions.
 */
export function migrateSave(blob: SaveBlob): SaveBlob | null {
  if (!blob || typeof blob.v !== 'number') return null;
  if (blob.v > SAVE_VERSION || blob.v < MIN_SAVE_VERSION) return null;
  const out: SaveBlob = { ...blob, state: blob.state ? { ...blob.state } : {} };
  const st = out.state!;
  if (out.v < 2) {
    // v1: only inventory/vitals/builds existed; world sim (villages, npcs) is regenerated from the seed
    delete st.villages;
    delete st.npcs;
    delete st.caravans;
    delete st.raids;
  }
  if (out.v < 3) {
    if (st.familyMode === undefined) st.familyMode = true;
  }
  if (out.v < 4) {
    // v4 re-derives level maxima on load and records the format explicitly
    if (st.vitals && typeof st.vitals.level !== 'number') st.vitals = { ...st.vitals, level: 1 };
  }
  out.v = SAVE_VERSION;
  return out;
}

export function deserializeSave(code: string): SaveBlob | null {
  try {
    const raw = decodeSaveCode(code.trim());
    const parsed = JSON.parse(raw) as SaveBlob;
    if (!parsed || typeof parsed.v !== 'number') return null;
    if (!guardSaveBlob(parsed)) return null; // ==== ITEMS ==== I10 drop wrong-typed fields before they reach applySaveBlob
    return migrateSave(parsed);
  } catch {
    return null;
  }
}

/** Backup file payload: the same code as «export», wrapped with a readable header. */
export function saveFilePayload(state: GameState): { name: string; text: string } {
  const code = serializeState(state);
  return { name: `trail-frontier-save-v${SAVE_VERSION}-${state.mapId}.tfsave`, text: `TRAILFRONTIER-SAVE v${SAVE_VERSION}\n${code}\n` };
}

/** Extract the save code from a backup file (or a bare code pasted as text). */
export function codeFromSaveText(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const body = lines.filter((l) => !l.startsWith('TRAILFRONTIER-SAVE'));
  return body.join('');
}

export function applySaveBlob(state: GameState, blob: SaveBlob): void {
  if (blob.seed) state.seed = blob.seed;
  if (blob.mapId) state.mapId = blob.mapId;
  if (typeof blob.score === 'number') state.captureScore = blob.score;
  const partial = blob.state;
  if (!partial) return;
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  if (partial.terrainDelta) state.terrainDelta = sanitizeDelta(partial.terrainDelta); else delete state.terrainDelta; // ==== WORLD ==== T-36 WE10b
  if (Array.isArray(partial.logs) && partial.logs.length) state.logs = sanitizeLogs(partial.logs); else delete state.logs; // ==== WORLD ==== W-C1
  const hl = sanitizeHorseLife(partial.horseLife); if (hl) state.horseLife = hl; else delete state.horseLife; // ==== WORLD ==== WQ3 H1a
  const bt = sanitizeBoats((partial as { boats?: unknown }).boats); if (bt) state.boats = bt; else delete state.boats; // ==== WORLD ==== WQ3 B1
  if (partial.inventory) state.inventory = clone(partial.inventory);
  if (partial.vitals) Object.assign(state.vitals, partial.vitals);
  if (partial.builds) state.builds = clone(partial.builds);
  if (partial.farms) state.farms = clone(partial.farms);
  if (partial.journal) state.journal = [...partial.journal];
  if (partial.album) state.album = [...partial.album];
  if (partial.ward) state.ward = { ...state.ward, ...partial.ward };
  if (partial.spawnBed) state.spawnBed = clone(partial.spawnBed); else delete state.spawnBed; // ==== GROK:spawnBed ====
  if (partial.equipment) state.equipment = clone(partial.equipment);
  { const hb = sanitizeHotbar(partial.hotbar); if (hb) { state.hotbar = hb; const i = Number(partial.hotbarIndex); state.hotbarIndex = Number.isInteger(i) && i >= 0 && i < 6 ? i : 0; state.activeSlot = state.hotbarIndex; } } // ==== LEAD ====
  { const lp = sanitizePrefs(partial.loadout); if (lp) state.loadout = lp; else delete state.loadout; } // ==== LEAD ====
  if (partial.toolLevels) state.toolLevels = { ...state.toolLevels, ...partial.toolLevels };
  if (partial.labor) {
    const now = Date.now();
    const last = partial.labor.lastWallMs ?? now;
    const offlineSec = Math.max(0, (now - last) / 1000);
    state.labor = {
      points: Math.min(partial.labor.max ?? state.labor.max, (partial.labor.points ?? 0) + offlineSec / 12),
      max: partial.labor.max ?? state.labor.max,
      lastWallMs: now,
    };
  }
  {
    const st = levelStats(state.vitals.level);
    state.vitals.maxHp = st.maxHp;
    state.vitals.maxStamina = st.maxStamina;
    state.labor.max = st.maxLp;
    state.vitals.hp = Math.min(state.vitals.hp, st.maxHp);
    state.vitals.stamina = Math.min(state.vitals.stamina, st.maxStamina);
    state.labor.points = Math.min(state.labor.points, st.maxLp);
  }
  if (partial.tradePack !== undefined) state.tradePack = partial.tradePack ? { ...partial.tradePack } : null;
  if (partial.villages) state.villages = clone(partial.villages);
  if (partial.caravans) state.caravans = clone(partial.caravans);
  if (partial.raids) state.raids = clone(partial.raids);
  if (partial.npcs) state.npcs = clone(partial.npcs);
  if (typeof partial.simTime === 'number') state.simTime = partial.simTime;
  if (typeof partial.coins === 'number') state.coins = partial.coins;
  if (partial.cart !== undefined) state.cart = partial.cart ? clone(partial.cart) : null;
  if (partial.traderSales) state.traderSales = clone(partial.traderSales);
  if (partial.selectedVillageId !== undefined) state.selectedVillageId = partial.selectedVillageId;
  if (typeof partial.childMode === 'boolean') state.childMode = partial.childMode;
  if (isProfileId(partial.controlProfile)) state.controlProfile = partial.controlProfile;
  if (partial.skills) state.skills = sanitizeSkills(partial.skills);
  if (partial.discovered) state.discovered = [...new Set(['camp', ...partial.discovered])];
  if (partial.horses) {
    for (const h of partial.horses) {
      const cur = state.horses.find((x) => x.id === h.id);
      if (cur) cur.tamed = !!h.tamed;
    }
  }
  if (typeof partial.familyMode === 'boolean') state.familyMode = partial.familyMode;
  if (partial.companion) state.companion = { ...state.companion, ...clone(partial.companion) };
  if (partial.companions?.jacqueline) {
    state.companions.jacqueline = {
      ...state.companions.jacqueline,
      ...clone(partial.companions.jacqueline),
    };
  }
  if (partial.activeQuest !== undefined) state.activeQuest = partial.activeQuest ?? null;
  if (partial.story && typeof partial.story === 'object') {
    const sites = state.story.sites;
    state.story = { ...state.story, ...clone(partial.story), sites };
    const legacy = (partial.story as { profile?: unknown }).profile;
    if (!isProfileId(partial.controlProfile) && isProfileId(legacy)) state.controlProfile = legacy;
    migrateStory(state);
  }
  if (partial.quests && typeof partial.quests === 'object') state.quests = clone(partial.quests);
  loadDungeons(state, partial.combat); // ==== COMBAT ==== K4 dungeon checkpoints
  if (partial.market && typeof partial.market === 'object') {
    state.market = clone(partial.market);
    ensureMarket(state);
  }
  if (partial.heroLook) state.heroLook = sanitizeHeroLook(partial.heroLook, state.heroLook);
  if (partial.parental) state.parental = { ...state.parental, ...clone(partial.parental) };
  if (partial.player) {
    state.player.id = partial.player.id;
    state.player.position = { ...partial.player.position };
    state.player.yaw = partial.player.yaw;
    state.player.slots = { ...partial.player.slots };
  }
  applyItemsSave(state, partial, clone); // ==== ITEMS ==== T-18 worn grade/uid, tool wear, migration
  restoreHorseGear(state, partial.horses); // ==== LEAD ==== HORSE-2 gear on the horse survives a reload
  grantStartCapital(state, { fromSave: true }); // ==== LEAD ==== starting capital once for worlds saved before it existed
  clearNodesUnderBuilds(state); // ==== LIVEOPS ==== W2-02: regenerated nodes never stand inside a player's build
}