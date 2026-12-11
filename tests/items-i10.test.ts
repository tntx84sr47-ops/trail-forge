/**
 * ITEMS I10: save hardening. (1) Saves the game writes are never changed by the guard; (2) nothing is lost on a solo save
 * round trip or a room snapshot (exact ledger: every unit, uid, grade, maker and coin, escrows included); (3) every historic
 * format v1..current loads (fixtures in tests/fixtures/saves); (4) corrupted input never throws, never half-replaces the
 * running game and says why; (5) the save code stays inside its size budget.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { decodeSaveCode, deserializeSave, encodeSaveCode, serializeState, codeFromSaveText, SAVE_VERSION, MIN_SAVE_VERSION } from '../shared/save.ts';
import { guardSaveBlob, saveErrorKey } from '../shared/migrate/items-save-guard.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { richGame, richness } from './items-i10-helpers.ts';
import type { GameState } from '../shared/types.ts';

const blobOf = (code: string) => JSON.parse(decodeSaveCode(code));
const load = (code: string, seed = 99) => {
  // a save only loads into a game of its own world version (saveFitsWorld; the client boots the save's version, FIN-4)
  const worldV = (blobOf(code) as { worldV?: number }).worldV === 2 ? 2 : 1;
  const g = createGame({ seed, ...(worldV === 2 ? { worldV: 2 } : {}) } as never);
  g.command({ type: 'importSave', code, silent: true } as never);
  return g;
};
/** The ledger without what the world regenerates on its own (village stocks are not player wealth). */
const player = (s: GameState) => ledger(s);

describe('I10 guard leaves game-written saves alone', () => {
  it('fresh and played worlds over 12 seeds, v2 world and the rich world: nothing dropped', () => {
    const codes: string[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const g = createGame({ seed });
      codes.push(serializeState(g.state));
      for (let i = 0; i < 300; i++) g.step();
      codes.push(serializeState(g.state));
    }
    codes.push(serializeState(createGame({ seed: 5, worldV: 2 } as never).state));
    codes.push(serializeState(richGame().state));
    for (const c of codes) expect(guardSaveBlob(blobOf(c))!.dropped).toEqual([]);
  });
});

describe('I10 nothing is lost', () => {
  it('solo round trip of the rich world: exact ledger, uids, grades, worn gear, broken gear, crate, escrows', () => {
    const a = richGame();
    const r0 = richness(a.state);
    expect(r0).toMatchObject({ worn: 2, broken: true, crate: 2, wo: 1, fr: 1 });
    expect(r0.graded).toBeGreaterThan(8);
    expect(r0.orders).toBeGreaterThan(0);
    const b = load(serializeState(a.state));
    expect(richness(b.state)).toEqual(r0);
    expect(ledgerDiff(player(a.state), player(b.state))).toEqual([]);
    expect(b.state.equipQ).toEqual(a.state.equipQ);
    expect(b.state.itemSeq).toBe(a.state.itemSeq);
    expect(checkInvariants(b.state)).toEqual([]);
    // and again (load → save → load is stable)
    const c = load(serializeState(b.state));
    expect(ledgerDiff(player(b.state), player(c.state))).toEqual([]);
  });

  it('room snapshot: every member (online and offline) keeps everything', () => {
    const r = new RoomSim({ seed: 8 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'hero' } as never);
    const s = r.game.state;
    s.familyMode = true;
    for (const id of ['dad', 'kid']) {
      const acc = id === s.activeId ? s : (s.slices[id] as unknown as GameState);
      acc.coins = 300;
      addItem(acc.inventory, 'hide' as never, 40);
      addItem(acc.inventory, 'fiber' as never, 40);
    }
    r.command('dad', { type: 'craft', recipeId: 'craft_hide_vest' } as never);
    r.command('kid', { type: 'craft', recipeId: 'craft_cloth_hat' } as never);
    r.leave('kid');
    const L0 = ledger(s);
    const r2 = new RoomSim({ seed: 8, save: r.save() });
    expect(r2.loadFailed).toBe(false);
    expect(ledgerDiff(L0, ledger(r2.game.state))).toEqual([]);
    expect(checkInvariants(r2.game.state)).toEqual([]);
  });
});

describe('I10 historic formats', () => {
  const dir = 'tests/fixtures/saves';
  const files = readdirSync(dir).filter((f) => f.endsWith('.tfsave'));
  it('there is a fixture for every version v1..current', () => {
    for (let v = MIN_SAVE_VERSION; v <= SAVE_VERSION; v++) expect(files.some((f) => f.startsWith(`v${v}-`)), `v${v}`).toBe(true);
  });
  for (const f of files)
    it(`${f} loads, plays and keeps its items`, () => {
      const code = codeFromSaveText(readFileSync(`${dir}/${f}`, 'utf8'));
      const blob = deserializeSave(code)!;
      expect(blob).not.toBeNull();
      expect(blob.v).toBe(SAVE_VERSION);
      const g = load(code);
      expect(() => {
        for (let i = 0; i < 60; i++) g.step();
      }).not.toThrow();
      expect(checkInvariants(g.state)).toEqual([]);
      const raw = blobOf(code).state.inventory as { id: string; qty: number; uid?: string }[];
      for (const id of new Set(raw.map((r) => r.id))) {
        const want = raw.filter((r) => r.id === id).reduce((n, r) => n + (r.uid !== undefined ? 1 : r.qty), 0);
        expect(ledger(g.state).units[id] ?? 0, `${f} ${id}`).toBeGreaterThanOrEqual(want);
      }
    });
});

describe('I10 corrupted input', () => {
  const good = serializeState(richGame(4).state);
  it('wrong types at every level never throw and the game keeps running', () => {
    const blob = blobOf(good);
    const BAD = ['x', -5, null, true, [], {}, [1, 'a', null]];
    const paths: (string | number)[][] = [];
    for (const k of ['v', 'seed', 'mapId', 'score']) paths.push([k]);
    for (const [k, v] of Object.entries(blob.state)) {
      paths.push(['state', k]);
      if (Array.isArray(v) && v[0] && typeof v[0] === 'object') for (const f of Object.keys(v[0])) paths.push(['state', k, 0, f]);
      else if (v && typeof v === 'object') for (const f of Object.keys(v)) paths.push(['state', k, f]);
    }
    let n = 0;
    for (const p of paths)
      for (const b of BAD) {
        const c = JSON.parse(JSON.stringify(blob));
        let o = c;
        for (const k of p.slice(0, -1)) o = o[k];
        o[p.at(-1)!] = b;
        const g = createGame({ seed: 3 });
        expect(() => {
          g.command({ type: 'importSave', code: encodeSaveCode(JSON.stringify(c)), silent: true } as never);
          for (let i = 0; i < 20; i++) g.step();
          serializeState(g.state);
        }, `${p.join('.')}=${JSON.stringify(b)}`).not.toThrow();
        n++;
      }
    expect(n).toBeGreaterThan(500);
  });

  it('a cut or garbled code is refused with a reason and the running game is untouched', () => {
    const g = createGame({ seed: 6 });
    g.state.coins = 123;
    const before = serializeState(g.state);
    const json = decodeSaveCode(good);
    const cuts = [10, 100, Math.floor(json.length / 2), json.length - 3];
    for (const at of cuts) {
      const code = encodeSaveCode(json.slice(0, at));
      expect(deserializeSave(code)).toBeNull();
      expect(saveErrorKey(code)).toBe('toast.save_err_cut');
      g.command({ type: 'importSave', code } as never);
    }
    g.command({ type: 'importSave', code: '%%%' } as never);
    g.command({ type: 'importSave', code: '' } as never);
    expect(serializeState(g.state)).toBe(before);
    expect(saveErrorKey('')).toBe('toast.save_err_empty');
    expect(saveErrorKey('bm90IGEgc2F2ZQ==')).toBe('toast.save_err_decode'); // "not a save"
    expect(saveErrorKey(encodeSaveCode(JSON.stringify({ v: SAVE_VERSION + 1 })))).toBe('toast.save_err_future');
    expect(saveErrorKey(encodeSaveCode(JSON.stringify({ v: 0 })))).toBe('toast.save_err_old');
    const keys = g.events.filter((e) => e.type === 'toast').map((e) => (e as { key: string }).key);
    expect(keys).toContain('toast.save_err_cut');
    expect(keys).toContain('toast.save_err_empty');
  });

  it('broken item rows: junk dropped, counts made sane, graded rows and their stats kept', () => {
    const blob = blobOf(good);
    const graded = blob.state.inventory.filter((r: { uid?: string }) => r.uid !== undefined).length;
    blob.state.inventory.push(null, 7, { qty: 3 }, { id: 'wood', qty: 'many' }, { id: 'stone', qty: 2.7 }, { id: 'fiber', qty: -4 });
    const rep = guardSaveBlob(blob)!;
    expect(rep.dropped.length).toBeGreaterThan(0);
    const inv = blob.state.inventory as { id: string; qty: number; uid?: string }[];
    expect(inv.filter((r) => r.uid !== undefined).length).toBe(graded);
    expect(inv.every((r) => typeof r.id === 'string' && Number.isInteger(r.qty) && r.qty >= 0)).toBe(true);
    const g = load(encodeSaveCode(JSON.stringify(blob)));
    expect(itemQty(g.state.inventory, 'stone' as never)).toBeGreaterThan(0);
    expect(checkInvariants(g.state)).toEqual([]);
  });
});

describe('I10 size budget', () => {
  it('fresh world ≤ 60 KB, rich world ≤ 100 KB of save code (measured in docs/SAVES.md)', () => {
    const fresh = serializeState(createGame({ seed: 1 }).state).length;
    const rich = serializeState(richGame().state).length;
    console.log('I10 save code size', { fresh, rich });
    expect(fresh).toBeLessThanOrEqual(60_000);
    expect(rich).toBeLessThanOrEqual(100_000);
  });
});
