/**
 * G04 staged construction planner: data contract (proposal for the WORLD/Lead DTO; the server stays the authority).
 *
 * Meaning of the numbers, per stage line:
 *   need       total units the stage costs (from the blueprint, `shared/blueprints.ts`)
 *   delivered  units already consumed by finished stage progress; never refundable
 *   reserved   units deposited into the site but not yet consumed (the stage is not fully covered); each unit remembers
 *              the source it came from, so a cancel can give it back
 *   missing    max(0, need - delivered - reserved), derived on the client
 * A stage is committed by the server the moment every line is covered: reserved -> delivered, next stage becomes active.
 * Deposits go only into the active stage. Quantities are integers; no prices anywhere in this contract.
 */
export type Lang = 'ru' | 'en';
export type Name = { ru: string; en: string };

export type SourceKind = 'bag' | 'crate' | 'warehouse';
export type SourceDenied = 'not_member' | 'locked' | 'far';

export interface CnSource {
  id: string;
  kind: SourceKind;
  name: Name;
  /** Metres from the viewer to the source; a deposit works only within `reachM`. */
  distM: number;
  authorized: boolean;
  why?: SourceDenied;
  stock: Record<string, number>;
}

export interface CnLine {
  itemId: string;
  need: number;
  delivered: number;
  reserved: number;
}

export type StageId = 'foundation' | 'walls' | 'fittings';
export interface CnStage {
  id: StageId;
  pieces: number;
  lines: CnLine[];
}

export interface CnReserve {
  itemId: string;
  qty: number;
  sourceId: string;
  by: string;
}

export type LogKind = 'deposit' | 'commit' | 'refund' | 'held' | 'cancel';
export interface CnLog {
  seq: number;
  at: number;
  who: string;
  kind: LogKind;
  itemId?: string;
  qty?: number;
  sourceId?: string;
  stage?: StageId;
}

export type SiteStatus = 'building' | 'complete' | 'cancelled';
export type Role = 'owner' | 'member' | 'visitor';

export interface CnSite {
  siteId: string;
  blueprintId: string;
  name: Name;
  mat: 'wood' | 'stone';
  status: SiteStatus;
  role: Role;
  revision: number;
  asOf: number;
  stages: CnStage[];
  reserves: CnReserve[];
  log: CnLog[];
}

export interface CnPick {
  sourceId: string;
  itemId: string;
  qty: number;
}
export interface CnDepositReq {
  siteId: string;
  revision: number;
  requestId: string;
  picks: CnPick[];
}
export type CnFail = 'stale' | 'denied' | 'far' | 'stock' | 'nothing' | 'over' | 'closed';
export type CnDepositResult = { ok: true; site: CnSite; committed: StageId[] } | { ok: false; reason: CnFail; site: CnSite };

export interface CnRefund {
  sourceId: string;
  itemId: string;
  qty: number;
}
export type CnCancelResult =
  | { ok: true; site: CnSite; refunds: CnRefund[]; held: CnRefund[] }
  | { ok: false; reason: 'denied' | 'stale' | 'closed'; site: CnSite };

export interface ConstructionSource {
  /** Metres within which a source can be used. */
  reachM: number;
  viewerName(): string;
  sites(): Promise<CnSite[]>;
  sources(siteId: string): Promise<CnSource[]>;
  deposit(req: CnDepositReq): Promise<CnDepositResult>;
  cancel(siteId: string, revision: number, requestId: string): Promise<CnCancelResult>;
}
