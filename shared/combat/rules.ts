/**
 * B1 K7 — which combat rules apply. Harm (health, knock-outs, kills, Strike damage) only in Hardcore = Family off AND the
 * Hardcore unlock (adult + PIN in single player; a Hardcore room on the server). Family and Classic (Family off, not
 * unlocked) are "gentle": calm, capture, fatigue — never health (CLAUDE.md). Same rule as create-game's `isHardcore()`.
 */
export interface RulesState {
  familyMode?: boolean;
  parental?: { hardcoreUnlocked?: boolean };
  /** `combat.hc = 1`: a Hardcore room (set by the server; phones keep `parental` for themselves). */
  combat?: unknown;
}
export const gentle = (s: RulesState): boolean =>
  !!s.familyMode || !(s.parental?.hardcoreUnlocked || (s.combat as { hc?: number } | undefined)?.hc === 1);
export const hardcoreRules = (s: RulesState): boolean => !gentle(s);
