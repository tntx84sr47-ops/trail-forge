import { describe, expect, it } from 'vitest';
import {
  BOOK_KEY, cleanName, emptyBook, exportProfile, identityOf, importProfile, loadBook, makeProfile, migrateToDad,
  removeProfile, saveBook, scopedStorage, setActive, upsertProfile, type StorageLike,
} from '../client/src/start/profiles.ts';
import { createRng, decodeAppearance, defaultAppearance, encodeAppearance } from '../shared/index.ts';

const mem = (): StorageLike & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const rng = (s = 1) => { const r = createRng(s); return () => r.next(); };

describe('S1 device profiles', () => {
  it('several profiles per phone, saved and loaded; broken data is ignored', () => {
    const st = mem();
    let b = emptyBook();
    const dad = makeProfile(b, { name: 'Dad', kind: 'adult' }, rng());
    b = upsertProfile(b, dad);
    const jac = makeProfile(b, { name: '  Жаклин<b> ', kind: 'child', lang: 'ru' }, rng(2));
    b = setActive(upsertProfile(b, jac), jac.id);
    saveBook(st, b);
    const back = loadBook(st);
    expect(back.list.map((p) => p.name)).toEqual(['Dad', 'Жаклинb']);
    expect(back.active).toBe(jac.id);
    expect(jac.controls).toBe('explorer');
    st.setItem(BOOK_KEY, '{nope');
    expect(loadBook(st)).toEqual(emptyBook());
    st.setItem(BOOK_KEY, JSON.stringify({ list: [{ id: 'x' }, { id: 'ok-id', name: 'N', kind: 'toddler', app: 'bad', controls: 'zzz' }], active: 'gone' }));
    const odd = loadBook(st);
    expect(odd.list).toHaveLength(1);
    expect(odd.list[0]).toMatchObject({ kind: 'toddler', controls: 'little' });
    expect(decodeAppearance(odd.list[0]!.app)!.body).toBe(2);
    expect(odd.active).toBeNull();
  });

  it('delete and active selection; the cap is 8', () => {
    let b = emptyBook();
    for (let i = 0; i < 10; i++) b = upsertProfile(b, makeProfile(b, { name: 'P' + i, kind: 'adult' }, rng(i + 5)));
    expect(b.list).toHaveLength(8);
    const id = b.list[3]!.id;
    b = setActive(b, id);
    expect(removeProfile(b, id).active).toBeNull();
    expect(setActive(b, 'nobody').active).toBe(id);
  });

  it('an existing save becomes the Dad profile with the default look; a fresh phone gets none', () => {
    const b = migrateToDad(emptyBook(), { lang: 'ru', hadSave: true }, rng());
    expect(b.list).toHaveLength(1);
    expect(b.list[0]).toMatchObject({ name: 'Папа', kind: 'adult' });
    expect(b.list[0]!.app).toBe(encodeAppearance(defaultAppearance()));
    expect(b.active).toBe(b.list[0]!.id);
    expect(migrateToDad(emptyBook(), { lang: 'en', hadSave: false }, rng()).list).toHaveLength(0);
    expect(migrateToDad(b, { lang: 'en', hadSave: true }, rng())).toBe(b);
  });

  it('each profile logs in as its own player: scoped keys, plain keys without a profile', () => {
    const base = mem();
    const a = scopedStorage(base, 'p-aaa');
    const c = scopedStorage(base, 'p-bbb');
    a.setItem('tf_token', 'A');
    c.setItem('tf_token', 'B');
    expect(a.getItem('tf_token')).toBe('A');
    expect(c.getItem('tf_token')).toBe('B');
    expect(base.getItem('tf_token')).toBeNull();
    scopedStorage(base, null).setItem('tf_token', 'plain');
    expect(base.getItem('tf_token')).toBe('plain');
    a.removeItem('tf_token');
    expect(a.getItem('tf_token')).toBeNull();
  });

  it('identity for the server: kind, guest flag and look', () => {
    const b = emptyBook();
    expect(identityOf(makeProfile(b, { name: 'G', kind: 'guest' }, rng()))).toMatchObject({ profile: 'adult', guest: true });
    const kid = identityOf(makeProfile(b, { name: 'Adam', kind: 'toddler' }, rng()));
    expect(kid).toMatchObject({ profile: 'child', guest: false });
    expect(decodeAppearance(kid.app)!.body).toBe(2);
  });

  it('export code round trips and rejects junk', () => {
    const b = emptyBook();
    const p = makeProfile(b, { name: 'Жаклин', kind: 'child', lang: 'en' }, rng(9));
    const code = exportProfile(p);
    const q = importProfile(code, b, rng(10))!;
    expect(q).toMatchObject({ name: 'Жаклин', kind: 'child', app: p.app, lang: 'en', controls: p.controls });
    expect(q.id).not.toBe(p.id);
    expect(importProfile('nope', b, rng())).toBeNull();
    expect(importProfile('TFP1.@@@', b, rng())).toBeNull();
    expect(cleanName('  a\u0000   b ')).toBe('a b');
    expect(cleanName('')).toBe('Player');
  });
});

describe('J1 #10: age at registration', () => {
  it('the kind follows the age: toddler ≤ 4, child 5–15, adult 16+; out-of-range ages are dropped', async () => {
    const { kindForAge, cleanAge, ADULT_AGE } = await import('../client/src/start/profiles.ts');
    expect([1, 4].map(kindForAge)).toEqual(['toddler', 'toddler']);
    expect([5, 9, 15].map(kindForAge)).toEqual(['child', 'child', 'child']);
    expect([ADULT_AGE, 35, 99].map(kindForAge)).toEqual(['adult', 'adult', 'adult']);
    expect([cleanAge(0), cleanAge(100), cleanAge('x'), cleanAge(null), cleanAge(9.4)]).toEqual([undefined, undefined, undefined, undefined, 9]);
  });
  it('the age is saved, exported and imported; old profiles without it still load', () => {
    const st = mem();
    let b = emptyBook();
    const kid = makeProfile(b, { name: 'Kid', kind: 'child', age: 9 }, rng(3));
    b = upsertProfile(b, kid);
    const old = makeProfile(b, { name: 'Old', kind: 'adult' }, rng(4));
    b = upsertProfile(b, old);
    saveBook(st, b);
    const back = loadBook(st);
    expect(back.list.find((p) => p.name === 'Kid')!.age).toBe(9);
    expect('age' in back.list.find((p) => p.name === 'Old')!).toBe(false);
    const again = importProfile(exportProfile(kid), emptyBook(), rng(5))!;
    expect(again).toMatchObject({ kind: 'child', age: 9 });
    expect(identityOf(again).profile).toBe('child'); // a child never reaches the adult-only Hardcore
  });
});
