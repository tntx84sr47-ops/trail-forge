/**
 * WORLD W47 (S-3c89c35): the companions on the world map — Adam (unless the hero carries him) and Jacqueline while
 * she is AI-led (a person playing her is a member: the map already draws members). Same rules as the HUD's name tags
 * (client/src/ui/hud.ts collectWorldTags), so the map and the world never disagree. Pure.
 */
export interface MapCompanion {
  id: 'adam' | 'jacqueline';
  x: number;
  z: number;
  icon: string;
}

interface CompanionView {
  player: { id?: string };
  companion?: { x: number; z: number; carried: boolean };
  companions?: { jacqueline?: { x: number; z: number; controller: string; present?: boolean; claimedBy?: string } };
}

export function mapCompanions(st: CompanionView): MapCompanion[] {
  const out: MapCompanion[] = [];
  const c = st.companion;
  if (c && !c.carried && Number.isFinite(c.x) && Number.isFinite(c.z)) out.push({ id: 'adam', x: c.x, z: c.z, icon: '🧒' });
  const j = st.companions?.jacqueline;
  if (j && st.player.id !== 'jacqueline' && j.claimedBy !== 'server' && j.present !== false && j.controller === 'ai' && Number.isFinite(j.x) && Number.isFinite(j.z)) {
    out.push({ id: 'jacqueline', x: j.x, z: j.z, icon: '👧' });
  }
  return out;
}
