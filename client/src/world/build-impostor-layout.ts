/**
 * G212: three-free atlas key / cell layout for building impostors (CI-safe).
 */
export const IMPOSTOR_KEYS = [
  'house',
  'warehouse',
  'market',
  'hall',
  'workshop',
  'forge',
  'tower',
  'hearth',
  'field',
  'default',
] as const;

export type ImpostorKey = (typeof IMPOSTOR_KEYS)[number];

export const IMPOSTOR_TILE = 64;
export const IMPOSTOR_COLS = 5;
export const IMPOSTOR_ROWS = 2;

export function impostorKeyFor(type: string | undefined): ImpostorKey {
  if (type && (IMPOSTOR_KEYS as readonly string[]).includes(type)) return type as ImpostorKey;
  return 'default';
}

export function impostorAtlasLayout(): {
  keys: readonly ImpostorKey[];
  cols: number;
  rows: number;
  tile: number;
} {
  return {
    keys: IMPOSTOR_KEYS,
    cols: IMPOSTOR_COLS,
    rows: IMPOSTOR_ROWS,
    tile: IMPOSTOR_TILE,
  };
}
