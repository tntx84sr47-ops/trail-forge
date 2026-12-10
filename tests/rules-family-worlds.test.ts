/* L3 RULES AUDIT, rule 9 (CLAUDE.md, owner): "Family worlds are never auto-deleted or broken by updates." Thin pins on the two
   mechanisms (their full suites: d1-hub-limits.test.ts, items-i10.test.ts, lead-save-safe-*.test.ts):
   (1) the room server's 24 h clean-up collects ONLY temporary guest / test rooms, never a family or Hardcore world, however
       long nobody visits, and never a room with someone online;
   (2) every historic save format (tests/fixtures/saves, v1..current) still loads, keeps the Family flag where the save had it,
       keeps every item (broken gear included) and plays on without throwing. */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { Hub, EMPTY_ROOM_TTL_MS, PROTOCOL, type Store } from '../server/world/hub.ts';
import { createGame } from '../shared/create-game.ts';
import { codeFromSaveText, deserializeSave, SAVE_VERSION, MIN_SAVE_VERSION } from '../shared/save.ts';
import { checkInvariants } from '../shared/invariants.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let clock = 9_000_000;
const rnd = (() => { let s = 4242; return (n: number) => Uint8Array.from({ length: n }, () => (s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16 & 255); })();
function client(hub: Hub) {
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  return {
    send: (o: unknown) => h.message(JSON.stringify(o)),
    take: (t: string) => { const i = msgs.findIndex((m) => m.t === t); return i >= 0 ? msgs.splice(i, 1)[0]! : null; },
    close: h.close,
  };
}

describe('rules: family worlds are never auto-deleted', () => {
  it('a Family room survives years of nobody visiting; a temp room does not', async () => {
    const store = memStore();
    const hub = new Hub(store, { now: () => clock, random: rnd });
    await hub.init();
    const dad = client(hub);
    await dad.send({ t: 'hello', v: PROTOCOL, name: 'Dad', profile: 'adult', char: 'hero' });
    await dad.send({ t: 'createRoom', mode: 'family', name: 'Family' });
    const fam = (dad.take('room') as { room: { code: string } }).room.code;
    const guest = client(hub);
    await guest.send({ t: 'hello', v: PROTOCOL, name: 'Guest', profile: 'adult', char: 'hero' });
    await guest.send({ t: 'createRoom', mode: 'family', name: 'Guest', temp: true });
    const tmp = (guest.take('room') as { room: { code: string } }).room.code;
    await hub.save();
    expect(store.m.has('sim:' + fam)).toBe(true);
    dad.close();
    guest.close();
    clock += EMPTY_ROOM_TTL_MS * 800; // about two years
    const gone = await hub.gc();
    expect(gone).not.toContain(fam);
    expect(store.m.has('sim:' + fam)).toBe(true);
    expect(gone).toContain(tmp); // control: the sweep does run, and takes only the temporary one
  });

  it('a room with someone online is never swept, even a temporary one', async () => {
    const hub = new Hub(memStore(), { now: () => clock, random: rnd });
    await hub.init();
    const a = client(hub);
    await a.send({ t: 'hello', v: PROTOCOL, name: 'A', profile: 'adult', char: 'hero' });
    await a.send({ t: 'createRoom', mode: 'family', name: 'T', temp: true });
    clock += EMPTY_ROOM_TTL_MS * 3;
    expect(await hub.gc()).toEqual([]);
  });
});

describe('rules: updates never break an old family save', () => {
  const dir = 'tests/fixtures/saves';
  const files = readdirSync(dir).filter((f) => f.endsWith('.tfsave'));
  it('there is a fixture for every save version from the oldest supported to the current one', () => {
    for (let v = MIN_SAVE_VERSION; v <= SAVE_VERSION; v++) expect(files.some((f) => f.startsWith(`v${v}-`)), `v${v}`).toBe(true);
  });
  it('the v3 save that had the Family flag still has it after loading', () => {
    const f = files.find((x) => x.startsWith('v3-family-flag'))!;
    const code = codeFromSaveText(readFileSync(`${dir}/${f}`, 'utf8'));
    const raw = deserializeSave(code)!.state as { familyMode?: boolean };
    const g = createGame({ seed: 5 });
    g.command({ type: 'importSave', code, silent: true } as never);
    expect(g.state.familyMode).toBe(!!raw.familyMode);
    expect(g.state.familyMode).toBe(true);
  });
  for (const f of files)
    it(`${f}: loads, plays 6 s without throwing, no invariant broken, nothing gentle turned violent`, () => {
      const code = codeFromSaveText(readFileSync(`${dir}/${f}`, 'utf8'));
      const g = createGame({ seed: 5 });
      g.command({ type: 'importSave', code, silent: true } as never);
      expect(() => { for (let i = 0; i < 60; i++) g.step(); }).not.toThrow();
      expect(checkInvariants(g.state)).toEqual([]);
      expect(!!g.state.parental.hardcoreUnlocked, 'an old save never arrives with Hardcore unlocked').toBe(false);
    });
});
