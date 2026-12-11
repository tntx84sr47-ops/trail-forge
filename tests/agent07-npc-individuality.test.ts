import { describe, expect, it } from 'vitest';
import { NPC_IDS, NPC_PROFILES, npcProfile } from '../client/src/mobs/npc-profiles';
import { sanitizeHeroLook } from '../shared/hero-look';

describe('agent 07 story NPC individuality', () => {
  it('preserves the canonical 19 identities and portrait lookup', () => {
    expect(NPC_IDS).toHaveLength(19);
    expect(NPC_PROFILES.map(p => p.id)).toEqual([...NPC_IDS]);
    expect(new Set(NPC_PROFILES.map(p => p.id)).size).toBe(19);
    for (const p of NPC_PROFILES) {
      expect(npcProfile(p.id)).toBe(p);
      expect(p.portrait).toBe(`assets/painted/set9/portraits/${p.id}.webp`);
    }
    expect(npcProfile('missing')).toBeUndefined();
  });
  it('preserves existing root scale and the only spirit identity', () => {
    const scaled: Record<string, number> = {
      elder_forest: .94, elder_meadow: .94, elder_coast: .94,
      resident_child_girl: .66, resident_child_boy: .68,
    };
    for (const p of NPC_PROFILES) expect(p.scale).toBe(scaled[p.id] ?? 1);
    expect(NPC_PROFILES.filter(p => p.spirit).map(p => p.id)).toEqual(['keeper_iva']);
  });
  it('has unique bounded proportions per resident and survives sanitization', () => {
    const keys = new Set<string>();
    for (const p of NPC_PROFILES) {
      const look = sanitizeHeroLook(p.look);
      expect(look.height).toBe(p.look.height);
      expect(look.build).toBe(p.look.build);
      expect(look.height).toBeGreaterThanOrEqual(.28);
      expect(look.height).toBeLessThanOrEqual(.83);
      expect(look.build).toBeGreaterThanOrEqual(.28);
      expect(look.build).toBeLessThanOrEqual(.91);
      keys.add(`${look.height}:${look.build}`);
    }
    expect(keys.size).toBe(19);
    expect(npcProfile('resident_smith')!.look.build).toBeGreaterThan(npcProfile('resident_herbalist')!.look.build!);
    expect(npcProfile('resident_lumberjack')!.look.height).toBeGreaterThan(npcProfile('resident_miner')!.look.height!);
  });
});
