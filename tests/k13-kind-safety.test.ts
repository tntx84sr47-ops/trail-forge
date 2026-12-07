// COMBAT K13 — safety by kind: the hub hello `kind` (G5: the age asked at registration) reaches the rules. A toddler is
// never a target in any mode (so never hit, never knocked out); a child-kind member is protected like a child profile in
// Family / Classic; an adult rule profile never carries a kind. No damage numbers exist anywhere (client feel.ts), so
// none can show on or near a toddler. Hub pattern: tests/lead-g5-member-kind.test.ts.
import { describe, it, expect } from 'vitest';
import { Hub, PROTOCOL, type Store } from '../server/world/hub.ts';
import { createGame } from '../shared/index.ts';
import { isChildMember, isToddler, setMemberKind, setSoloBody, targetable } from '../shared/combat/companions.ts';
import { knockOut } from '../shared/combat/hardcore.ts';
import type { GameEvent, GameState } from '../shared/types.ts';

function memStore(): Store { const m = new Map<string, string>(); return { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) }; }
let clock = 12_000_000;
const rnd = (() => { let s = 7; return (n: number) => Uint8Array.from({ length: n }, () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255); })();
function client(hub: Hub) {
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  return { send: (o: unknown) => h.message(JSON.stringify(o)), last: (t: string) => [...msgs].reverse().find((m) => m.t === t) ?? null };
}
type Room = { room: { code: string; members: { id: string; name: string }[] } };

async function room(mode: 'family' | 'hardcore', guests: [string, string, string][]) {
  const hub = new Hub(memStore(), { now: () => (clock += 2000), random: rnd });
  await hub.init();
  const dad = client(hub);
  await dad.send({ t: 'hello', v: PROTOCOL, name: 'Dad', profile: 'adult', kind: 'adult', char: 'hero' });
  await dad.send({ t: 'createRoom', mode: 'family', name: 'F' });
  const code = (dad.last('room') as Room).room.code;
  for (const [name, profile, kind] of guests) {
    const c = client(hub);
    await c.send({ t: 'hello', v: PROTOCOL, name, profile, kind, char: 'hero' });
    await c.send({ t: 'joinRoom', code });
  }
  const members = (dad.last('room') as Room).room.members;
  const sim = hub.peekSim(code)!;
  const st = sim.game.state as GameState;
  if (mode === 'hardcore') {
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
  }
  return { st, id: (n: string) => members.find((m) => m.name === n)!.id };
}

describe('K13 safety by kind', () => {
  it('a toddler in a room is never a target — not in Family, not even in Hardcore; a child kind is safe in Family', async () => {
    const fam = await room('family', [['Kid', 'child', 'child'], ['Tot', 'child', 'toddler']]);
    expect(isToddler(fam.st, fam.id('Tot'))).toBe(true);
    expect(targetable(fam.st, fam.id('Tot'))).toBe(false);
    expect(targetable(fam.st, fam.id('Kid'))).toBe(false);
    expect(targetable(fam.st, fam.id('Dad'))).toBe(true);
    const hc = await room('hardcore', [['Tot', 'child', 'toddler']]);
    expect(targetable(hc.st, hc.id('Tot'))).toBe(false);
    expect(targetable(hc.st, hc.id('Dad'))).toBe(true);
  });

  it('an adult rule profile never carries a kind (a stale child label cannot change the rules either way)', async () => {
    const r = await room('hardcore', [['Liar', 'adult', 'toddler']]);
    expect(isToddler(r.st, r.id('Liar'))).toBe(false);
    expect(targetable(r.st, r.id('Liar'))).toBe(true);
  });

  it('a toddler is never knocked out, even if something brought the health to 0', async () => {
    const r = await room('hardcore', [['Tot', 'child', 'toddler']]);
    const vit = { ...r.st.vitals, hp: 0 };
    const pos = { x: 5, y: 0, z: 5 };
    const ev: GameEvent[] = [];
    expect(knockOut(r.st, r.id('Tot'), pos, vit, 'mob', () => 0, ev)).toBe(false);
    expect(vit.hp).toBeGreaterThanOrEqual(1);
    expect(pos.x).toBe(5); // not moved to camp
    expect(ev.some((e) => e.type === 'toast')).toBe(false);
  });

  it('solo: the phone kind toddler protects the active player in every mode; adult clears it', () => {
    const g = createGame({ seed: 3 });
    const s = g.state;
    s.familyMode = false;
    s.parental.hardcoreUnlocked = true;
    setSoloBody(s, 'toddler');
    expect(isToddler(s, s.activeId)).toBe(true);
    expect(isChildMember(s, s.activeId)).toBe(true);
    expect(targetable(s, s.activeId)).toBe(false);
    setSoloBody(s, 'child');
    expect(isToddler(s, s.activeId)).toBe(false);
    expect(targetable(s, s.activeId)).toBe(true); // a child is protected in Family / Classic only (K9)
    setSoloBody(s, 'adult');
    expect(isChildMember(s, s.activeId)).toBe(false);
  });

  it('setMemberKind keeps only child / toddler and cleans up', () => {
    const g = createGame({ seed: 4 });
    setMemberKind(g.state, 'p1', 'toddler');
    expect(isToddler(g.state, 'p1')).toBe(true);
    setMemberKind(g.state, 'p1', 'adult');
    expect(isToddler(g.state, 'p1')).toBe(false);
    expect((g.state.combat as { kinds?: unknown }).kinds).toBeUndefined();
    setMemberKind(g.state, 'p2', 'wizard');
    expect(isChildMember(g.state, 'p2')).toBe(false);
  });
});
