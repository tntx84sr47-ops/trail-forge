import type { GameState, SaveBlob } from './types.ts';

const SAVE_VERSION = 2;

function utf8ToBytes(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function bytesToUtf8(b: Uint8Array): string {
  return new TextDecoder().decode(b);
}

/** Base64 encode (Node + browser, no DOM atob/btoa required). */
export function encodeSaveCode(json: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(json, 'utf8').toString('base64');
  }
  const bytes = utf8ToBytes(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

export function decodeSaveCode(code: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(code, 'base64').toString('utf8');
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
  if (partial.inventory) state.inventory = structuredClone(partial.inventory);
  if (partial.vitals) Object.assign(state.vitals, partial.vitals);
  if (partial.builds) state.builds = structuredClone(partial.builds);
  if (partial.farms) state.farms = structuredClone(partial.farms);
  if (partial.journal) state.journal = [...partial.journal];
  if (partial.album) state.album = [...partial.album];
  if (partial.ward) state.ward = { ...state.ward, ...partial.ward };
  if (partial.player) {
    state.player.id = partial.player.id;
    state.player.position = { ...partial.player.position };
    state.player.yaw = partial.player.yaw;
    state.player.slots = { ...partial.player.slots };
  }
}