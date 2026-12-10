/* S-1e31130 — a native-village raid is Hardcore only, and the crate it breaks spills its contents (never deleted). */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { RAID_REFUSED_KEY } from '../shared/combat/native-raid.ts';
import type { PlacedBuild } from '../shared/types.ts';

function setup(hardcore: boolean) {
  const g = createGame({ seed: 42, mapId: 'moontrail' });
  const st = g.state;
  st.familyMode = false;
  st.parental.hardcoreUnlocked = hardcore;
  const n = st.npcs.find((x) => x.role !== 'child' && x.profession !== 'child')!;
  for (let i = st.builds.length - 1; i >= 0; i--) {
    const b = st.builds[i]!;
    if (b.native && (b.id === 'crate' || b.id === 'workbench') && Math.hypot(b.x - n.x, b.z - n.z) < 10) st.builds.splice(i, 1);
  }
  const crate = { uid: 'qa-crate', id: 'crate', x: n.x + 2, y: 0, z: n.z, rot: 0, mat: 'wood', hp: 100, maxHp: 100, native: true, store: { slots: [{ id: 'wood', qty: 7 }, { id: 'axe', qty: 1, uid: 'qa-ax', g: 2, dur: 50 }] } } as unknown as PlacedBuild;
  st.builds.push(crate);
  st.nearNativeId = n.id;
  st.player.position.x = n.x + 1;
  st.player.position.z = n.z;
  const toasts: string[] = [];
  const raid = () => {
    g.command({ type: 'nativeAct', act: 'raid' });
    for (const e of g.drainEvents?.() ?? []) if (e.type === 'toast') toasts.push(e.key);
  };
  return { g, st, n, crate, raid, toasts };
}

describe('S-1e31130 native raid', () => {
  it('Family / Classic: refused with a line; the village stays calm, the crate and its things stay', () => {
    for (const family of [true, false]) {
      const { st, n, raid, toasts } = setup(false);
      st.familyMode = family;
      const hp = st.vitals.hp;
      raid();
      expect(toasts).toContain(RAID_REFUSED_KEY);
      expect(n.hostile).not.toBe(true);
      expect(st.vitals.hp).toBe(hp);
      expect(st.builds.some((b) => b.uid === 'qa-crate')).toBe(true);
      expect((st.drops ?? []).some((d) => d.id.includes('qa-crate'))).toBe(false);
    }
  });

  it('Hardcore: the crate breaks and every row lands on the ground (the graded axe whole)', () => {
    const { st, n, raid, toasts } = setup(true);
    raid();
    expect(toasts).toContain('toast.native_raid');
    expect(n.hostile).toBe(true);
    expect(st.builds.some((b) => b.uid === 'qa-crate')).toBe(false);
    const piles = (st.drops ?? []).filter((d) => d.id.includes('qa-crate'));
    expect(piles.map((d) => [d.item, d.qty])).toEqual([['wood', 7], ['axe', 1]]);
    expect(piles[1]!.row).toMatchObject({ uid: 'qa-ax', g: 2, dur: 50 });
  });

  it('the refusal key is translated in RU and EN', async () => {
    const ru = (await import('../client/src/i18n/ru.json')).default as Record<string, string>;
    const en = (await import('../client/src/i18n/en.json')).default as Record<string, string>;
    expect(ru[RAID_REFUSED_KEY]).toMatch(/Хардкор/);
    expect(en[RAID_REFUSED_KEY]).toMatch(/Hardcore/);
  });
});
