/** O1: four control profiles. Each one is a bundle of REAL switches that already exist in the game rules. */
import type { GameState } from './types.ts';

export const PROFILE_IDS = ['little', 'explorer', 'adventurer', 'advanced'] as const;
export type ProfileId = (typeof PROFILE_IDS)[number];

export interface ProfileDef {
  id: ProfileId;
  /** K5 child mode: big buttons, minimal HUD, auto-run, tap-to-walk. */
  childMode: boolean;
  oneHand: boolean;
  textScale: number;
  btnScale: number;
  opacity: number;
  lookSense: number;
  autoCam: boolean;
  /** Story goal pin in the world (and the edge arrow). Advanced players find the way on their own. */
  markers: boolean;
  /** Little Explorer: the three tap mini-games are offered in the menu. */
  miniGames: boolean;
}

export const PROFILES: Record<ProfileId, ProfileDef> = {
  little: { id: 'little', childMode: true, oneHand: true, textScale: 1.25, btnScale: 1.3, opacity: 0.9, lookSense: 0.7, autoCam: true, markers: true, miniGames: true },
  explorer: { id: 'explorer', childMode: true, oneHand: false, textScale: 1.1, btnScale: 1.15, opacity: 0.85, lookSense: 0.9, autoCam: true, markers: true, miniGames: false },
  adventurer: { id: 'adventurer', childMode: false, oneHand: false, textScale: 1, btnScale: 1, opacity: 0.78, lookSense: 1, autoCam: true, markers: true, miniGames: false },
  advanced: { id: 'advanced', childMode: false, oneHand: false, textScale: 1, btnScale: 0.9, opacity: 0.7, lookSense: 1.2, autoCam: false, markers: false, miniGames: false },
};

export function isProfileId(x: unknown): x is ProfileId {
  return typeof x === 'string' && (PROFILE_IDS as readonly string[]).includes(x);
}

/** Writes the profile into the rule switches. Leaves handedness and Y inversion to the player. */
export function applyProfile(state: GameState, id: ProfileId): void {
  const p = PROFILES[id];
  state.childMode = p.childMode;
  if (!p.childMode) state.walkTarget = null;
  state.a11y.oneHand = p.oneHand;
  state.a11y.textScale = p.textScale;
  state.controls.btnScale = p.btnScale;
  state.controls.opacity = p.opacity;
  state.controls.lookSense = p.lookSense;
  state.controls.autoCam = p.autoCam;
  state.controlProfile = id;
}
