import { describe, it, expect } from 'vitest';
import { settleBuilds, warnFloating } from '../shared/world/collapse-rules';

/* S-7384c65: Family / Classic — nothing falls (W18), but a part left without support is pointed out once. */
const piece = (uid: string) => ({ uid, id: 'wall', mat: 'wood', x: 1, y: 2, z: 3, hp: 100 }) as never;
const st = (mode: 'family' | 'classic' | 'hardcore', builds: unknown[]) =>
  ({ familyMode: mode === 'family', parental: { hardcoreUnlocked: mode === 'hardcore' }, builds, drops: [], tickNo: 1 }) as never;
const flat = () => 0;

describe('S-7384c65 floating parts hint', () => {
  it('Family and Classic: nothing falls, each floating part gets a puff and one toast with the count', () => {
    for (const mode of ['family', 'classic'] as const) {
      const builds = [piece('a'), piece('b'), piece('c')];
      const s = st(mode, builds);
      const ev: Array<{ type: string; name?: string; key?: string; args?: { n: number } }> = [];
      expect(settleBuilds(s, (bs) => bs.filter((b) => (b as { uid: string }).uid !== 'a') as never, flat, ev as never)).toBe(0);
      expect((s as { builds: unknown[] }).builds.length).toBe(3);
      expect(ev.filter((e) => e.name === 'nosupport').length).toBe(2);
      expect(ev.filter((e) => e.key === 'toast.floating')).toEqual([{ type: 'toast', key: 'toast.floating', args: { n: 2 } }]);
    }
  });
  it('told once per piece; told again only after it was supported and lost support again', () => {
    const b = piece('x');
    const s = st('family', [b]);
    const ev: Array<{ key?: string }> = [];
    expect(warnFloating(s, [b], ev as never)).toBe(1);
    expect(warnFloating(s, [b], ev as never)).toBe(0);
    expect(warnFloating(s, [], ev as never)).toBe(0); // supported again
    expect(warnFloating(s, [b], ev as never)).toBe(1);
    expect(ev.filter((e) => e.key === 'toast.floating').length).toBe(2);
  });
  it('Hardcore: unsupported parts still fall (W18) and no floating hint is sent', () => {
    const s = st('hardcore', [piece('a'), piece('b')]);
    const ev: Array<{ name?: string; key?: string }> = [];
    let first = true;
    const fell = settleBuilds(s, (bs) => (first ? ((first = false), bs.filter((b) => (b as { uid: string }).uid === 'b')) : []) as never, flat, ev as never);
    expect(fell).toBe(1);
    expect(ev.some((e) => e.name === 'nosupport' || e.key === 'toast.floating')).toBe(false);
    expect(ev.some((e) => e.key === 'toast.collapse')).toBe(true);
  });
});
