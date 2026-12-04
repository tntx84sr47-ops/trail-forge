/**
 * G07 estate dashboard: the read model the panel shows and the single mutation it can send. The shape is a PROPOSAL until the
 * lead confirms it; rights come from shared/rights.ts (Access, Act, can) so the buttons match what the server will accept.
 * The panel owns no property data: Route/Open/Repair are navigation hooks into the map, crate UI and repair panel that exist.
 */
import type { Access } from '../../../shared/rights.ts';

export type Lang = 'ru' | 'en';
export type { Access };

export interface EsName {
  ru: string;
  en: string;
}
export type EsKind = 'land' | 'building' | 'workshop' | 'storage' | 'transport';
export type EsStatus = 'ok' | 'building' | 'damaged' | 'idle' | 'blocked';

export interface EsProperty {
  id: string;
  kind: EsKind;
  /** blueprint / vehicle id, e.g. house, workbench, crate, cart */
  type: string;
  name: EsName;
  region: EsName;
  x: number;
  z: number;
  /** member id; missing = ownerless legacy piece */
  owner?: string;
  access: Access;
  landmark?: boolean;
  status: EsStatus;
  /** 0..1 durability or construction progress, when it applies */
  hp?: number;
  progress?: number;
  stage?: EsName;
  /** why the status is not ok, in words */
  statusNote?: EsName;
  workers?: { assigned: number; capacity: number; names?: string[] };
  storage?: { rowsUsed: number; rowsCap: number; kg?: number };
  transport?: { loadPct: number; capacityKg: number; parked: boolean };
  /** bumped by the server on every change of this property; a stale one is refused */
  revision: number;
}
export interface EsViewer {
  id: string;
  name: string;
  host: boolean;
  profile: 'adult' | 'child' | 'guest';
  x: number;
  z: number;
}
export interface EsState {
  revision: number;
  viewer: EsViewer;
  owners: Record<string, EsName>;
  props: EsProperty[];
}
export interface EsAccessReq {
  id: string;
  access: Access;
  revision: number;
  requestId: string;
}
export type EsAccessFail = 'denied' | 'stale' | 'unknown';
export type EsAccessResult = { ok: true; state: EsState; replay?: boolean } | { ok: false; reason: EsAccessFail; state: EsState };

export interface EstateSource {
  read(): Promise<EsState>;
  setAccess(req: EsAccessReq): Promise<EsAccessResult>;
}
/** Navigation hooks the host provides; the panel never performs these itself. */
export interface EstateHooks {
  onRoute?(p: EsProperty): void;
  onOpenStorage?(p: EsProperty): void;
  onRepair?(p: EsProperty): void;
}
