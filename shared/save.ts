import type { GameState, SaveBlob } from './types.ts';
import { sanitizeHeroLook } from './hero-look.ts';
import { levelStats } from './balance.ts';

const SAVE_VERSION = 3;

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
    state: {
      inventory: state.inventory,
      vitals: state.vitals,
      builds: state.builds,
      farms: state.farms,
      journal: state.journal,
      album: state.album,
      captureScore: state.captureScore,
      ward: state.ward,
      labor: state.labor,
      tradePack: state.tradePack,
      villages: state.villages,
      caravans: state.caravans,
      raids: state.raids,
      npcs: state.npcs,
      simTime: state.simTime,
      coins: state.coins,
      selectedVillageId: state.selectedVillageId,
      familyMode: state.familyMode,
      companion: state.companion,
      companions: state.companions,
      parental: state.parental,
      heroLook: state.heroLook,
      activeQuest: state.activeQuest,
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

export function deserializeSave(code: string): SaveBlob | null {
  try {
    const raw = decodeSaveCode(code.trim());
    const parsed = JSON.parse(raw) as SaveBlob;
    if (!parsed || typeof parsed.v !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function applySaveBlob(state: GameState, blob: SaveBlob): void {
  if (blob.seed) state.seed = blob.seed;
  if (blob.mapId) state.mapId = blob.mapId;
  if (typeof blob.score === 'number') state.captureScore = blob.score;
  const partial = blob.state;
  if (!partial) return;
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  if (partial.inventory) state.inventory = clone(partial.inventory);
  if (partial.vitals) Object.assign(state.vitals, partial.vitals);
  if (partial.builds) state.builds = clone(partial.builds);
  if (partial.farms) state.farms = clone(partial.farms);
  if (partial.journal) state.journal = [...partial.journal];
  if (partial.album) state.album = [...partial.album];
  if (partial.ward) state.ward = { ...state.ward, ...partial.ward };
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
  if (partial.selectedVillageId !== undefined) state.selectedVillageId = partial.selectedVillageId;
  if (typeof partial.familyMode === 'boolean') state.familyMode = partial.familyMode;
  if (partial.companion) state.companion = { ...state.companion, ...clone(partial.companion) };
  if (partial.companions?.jacqueline) {
    state.companions.jacqueline = {
      ...state.companions.jacqueline,
      ...clone(partial.companions.jacqueline),
    };
  }
  if (partial.activeQuest !== undefined) state.activeQuest = partial.activeQuest ?? null;
  if (partial.heroLook) state.heroLook = sanitizeHeroLook(partial.heroLook, state.heroLook);
  if (partial.parental) state.parental = { ...state.parental, ...clone(partial.parental) };
  if (partial.player) {
    state.player.id = partial.player.id;
    state.player.position = { ...partial.player.position };
    state.player.yaw = partial.player.yaw;
    state.player.slots = { ...partial.player.slots };
  }
}