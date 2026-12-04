/**
 * G06 progression panel: the data the panel reads and the one request it sends. Level, XP and skill ranks are the real shapes
 * of shared/progression.ts and shared/skills.ts. The read model and `learn` are a PROPOSAL until the lead confirms the schema;
 * the panel never computes an authoritative result, it only previews and then shows the source's answer.
 */
import type { SkillBranch, SkillRanks } from '../../../shared/skills.ts';

export type Lang = 'ru' | 'en';
export type { SkillBranch, SkillRanks };

export interface PrName {
  ru: string;
  en: string;
}
export interface PrLogEntry {
  id: string;
  /** ms since epoch; entries of the same source close in time are shown as one line */
  t: number;
  xp: number;
  srcKey: string;
  src: PrName;
}
export interface PrState {
  revision: number;
  /** member whose panel this is, and the other family member whose ranks also feed family effects */
  viewerId: string;
  partnerId: string;
  names: Record<string, PrName>;
  level: number;
  xp: number;
  ranks: Record<string, SkillRanks>;
  log: PrLogEntry[];
}
export interface PrLearnReq {
  branch: SkillBranch;
  toRank: number;
  /** the revision the preview was built from; a stale revision is refused, never silently applied */
  revision: number;
  requestId: string;
}
export type PrLearnFail = 'stale' | 'no_points' | 'bad_rank' | 'maxed' | 'unknown_branch';
export type PrLearnResult = { ok: true; state: PrState; replay?: boolean } | { ok: false; reason: PrLearnFail; state: PrState };

export interface ProgressionSource {
  read(): Promise<PrState>;
  learn(req: PrLearnReq): Promise<PrLearnResult>;
}
