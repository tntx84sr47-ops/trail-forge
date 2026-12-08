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

/** W50 (S-913dac5): a companion badge drawn on the map, in map pixels. */
export interface CompanionHit {
  id: MapCompanion['id'];
  /** Badge centre on the map, px. */
  px: number;
  py: number;
  /** Tap radius, px. */
  r: number;
  /** Where the companion stands in the world. */
  x: number;
  z: number;
}

/** The badge a map tap at (px, py) lands on (nearest within its radius), or null. */
export function companionAtTap(hits: readonly CompanionHit[], px: number, py: number): CompanionHit | null {
  let best: CompanionHit | null = null;
  let bd = Infinity;
  for (const h of hits) {
    const d = Math.hypot(px - h.px, py - h.py);
    if (d <= h.r && d < bd) {
      best = h;
      bd = d;
    }
  }
  return best;
}

/** Where to walk to meet a companion: `gap` m short of them on the line from (fx, fz), so the hero stops beside them. */
export function besideCompanion(c: { x: number; z: number }, fx: number, fz: number, gap = 2): { x: number; z: number } {
  const d = Math.hypot(c.x - fx, c.z - fz);
  if (d <= gap) return { x: c.x, z: c.z };
  return { x: c.x - ((c.x - fx) / d) * gap, z: c.z - ((c.z - fz) / d) * gap };
}
