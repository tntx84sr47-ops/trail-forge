/**
 * G05 storage and cargo UI: data contract (proposal for the ITEMS adapter; the server stays the authority).
 *
 * Two different limits, never mixed up on screen:
 *   MASS  kg carried. Only the bag has it, and it is SOFT: over capacity slows you down, nothing is blocked or destroyed
 *         (shared/weight.ts). Containers have no mass cap.
 *   ROWS  distinct stacks. The bag and every container have a hard row cap and a per-row stack maximum
 *         (shared/container.ts: 12 rows, 999 per row for a crate). One row per (item, grade) for plain stacks;
 *         every unique instance (uid, durability) takes its own row and is never merged.
 * A transfer is applied move by move; whatever does not fit is RETAINED in the source and reported with a reason.
 * Nothing is deleted on a partial or full destination. Replaying a requestId returns the first answer.
 */
export type Lang = 'ru' | 'en';
export type Name = { ru: string; en: string };
export type Grade = 0 | 1 | 2 | 3 | 4;

export interface StRow {
  itemId: string;
  qty: number;
  g?: Grade;
  /** 0..1 durability of a unique item. */
  dur?: number;
  uid?: string;
  by?: string;
}

export type PlaceKind = 'bag' | 'crate' | 'warehouse';
export type Access = 'personal' | 'family' | 'public';
export interface StPlace {
  id: string;
  kind: PlaceKind;
  name: Name;
  /** Where it stands, for the "which warehouse is this" question. */
  where: Name;
  owner: Name;
  access: Access;
  canPut: boolean;
  canTake: boolean;
  rowsCap: number;
  stackMax: number;
  /** Soft mass limit in kg, bag only. */
  massCap?: number;
  rows: StRow[];
  revision: number;
}

export interface StMove {
  itemId: string;
  g?: Grade;
  uid?: string;
  qty: number;
}
export type StReason = 'full_rows' | 'stack_max' | 'denied_put' | 'denied_take' | 'missing';
export interface StLeft {
  move: StMove;
  /** Units that stayed in the source. */
  qty: number;
  reason: StReason;
}
export interface StReq {
  fromId: string;
  toId: string;
  requestId: string;
  moves: StMove[];
}
export type StResult =
  | { ok: true; moved: StMove[]; retained: StLeft[]; from: StPlace; to: StPlace }
  | { ok: false; reason: 'same' | 'nothing' | 'unknown_place'; from?: StPlace; to?: StPlace };

export interface StorageSource {
  viewerName(): string;
  places(): Promise<StPlace[]>;
  transfer(req: StReq): Promise<StResult>;
}
