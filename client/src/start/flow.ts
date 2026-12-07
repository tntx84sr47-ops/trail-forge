/* S1 start of the game: title → who is playing → (creator) → world → into the game.
   Runs before the game exists; resolves with who plays and where their login is stored. */
import { defaultAppearance, decodeAppearance, randomAppearance, encodeAppearance, type Appearance } from '../../../shared/appearance.ts';
import { getLocale, setLocale } from '../i18n';
import { TfClient, roomFromSearch, serverUrl, type NetRoom } from '../net/tf-client';
import { NET_WORLD_KEY } from '../net/online-sim';
import { newestAutosaveCode } from '../save/idb';
import {
  bodyOfKind,
  exportProfile,
  identityOf,
  importProfile,
  kindForAge,
  loadBook,
  makeProfile,
  migrateToDad,
  removeProfile,
  saveBook,
  scopedStorage,
  setActive,
  upsertProfile,
  type DeviceProfile,
  type ProfileBook,
  type ProfileKind,
  type StorageLike,
} from './profiles';
import {
  L,
  mountShell,
  openCreator,
  screenAge,
  screenJoin,
  screenNewWorld,
  screenProfiles,
  screenSettings,
  screenTitle,
  tx,
  type NewWorld,
  type Shell,
} from './start-ui';

export interface StartResult {
  profile: DeviceProfile | null;
  /** Where this player's server login (token, room, identity) lives. */
  store: StorageLike;
  /** false: the player chose to play without a server. */
  online: boolean;
  /** J1: a NEW solo world asked for no companion (main sends setCompanion once, only when no save was loaded). */
  companion?: boolean;
}

export const NOTICE_KEY = 'tf_start_notice';
const WORLD_KEY = 'tf_world';

/** The title is for people. Automated browsers keep the old direct start, unless ?title=1 asks for it. */
export function titleWanted(): boolean {
  const q = new URLSearchParams(location.search);
  if (q.get('title') === '0') return false;
  if (q.get('title') === '1') return true;
  if (navigator.webdriver) return false;
  return !(q.has('bench') || q.has('gpu') || q.has('animlab') || q.has('moblab') || q.has('mem'));
}

interface WorldInfo {
  seed: number;
  mapId: 'moontrail' | 'florida';
  code: string;
  name: string;
  worldV?: 1 | 2;
}

const worldOfRoom = (r: NetRoom): WorldInfo => ({
  seed: r.seed ?? parseInt(r.code.slice(0, 5), 36) % 100000,
  mapId: r.map === 'florida' ? 'florida' : 'moontrail',
  code: r.code,
  name: r.name,
  worldV: r.worldV === 2 ? 2 : 1,
});

function readWorld(store: StorageLike): WorldInfo | null {
  try {
    const w = JSON.parse(store.getItem(WORLD_KEY) ?? 'null') as WorldInfo | null;
    return w && store.getItem('tf_room') === w.code && Number.isFinite(w.seed) ? w : null;
  } catch {
    return null;
  }
}

function enterWorld(store: StorageLike, w: WorldInfo): void {
  store.setItem(WORLD_KEY, JSON.stringify(w));
  sessionStorage.setItem(NET_WORLD_KEY, JSON.stringify({ seed: w.seed, mapId: w.mapId, worldV: w.worldV ?? 1 }));
}

type Joined = { room: NetRoom | null; code: string };

/** One short connection that creates or joins a world and remembers it; the game itself reconnects afterwards. */
function connectWorld(profile: DeviceProfile, store: StorageLike, act: { create: NewWorld } | { join: string }): Promise<Joined> {
  return new Promise((resolve) => {
    const net = new TfClient({
      url: serverUrl(location, (import.meta.env.VITE_TF_SERVER as string | undefined) ?? ''),
      identity: () => identityOf(profile),
      storage: store,
    });
    let done = false;
    const end = (r: Joined) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      net.disconnect();
      resolve(r);
    };
    const timer = setTimeout(() => end({ room: null, code: 'timeout' }), 15_000);
    net.on((e) => {
      if (e.k === 'room' && e.room) end({ room: e.room, code: '' });
      else if (e.k === 'error') end({ room: null, code: e.code });
    });
    if ('create' in act) net.createRoom(act.create.mode, { name: act.create.name, map: act.create.map, pin: act.create.pin, worldV: act.create.worldV, companion: act.create.companion });
    else net.joinRoom(act.join);
  });
}

const ERRORS: Record<string, () => string> = {
  no_room: () => tx('join.not_found'),
  room_full: () => tx('join.full'),
  kicked: () => L('Владелец убрал вас из этого мира', 'The owner removed you from this world'),
  hardcore_adults_only: () => L('Хардкор — только для взрослых профилей', 'Hardcore is for adult profiles only'),
  join_failed: () => L('Не получилось войти в этот мир', 'Could not join this world'),
  bad_code: () => L('Код мира — 6 букв и цифр', 'World code is 6 letters and digits'),
  pin_needed: () => L('Нужен PIN владельца', 'Owner PIN required'),
  pin_format: () => L('PIN — 4 цифры', 'PIN is 4 digits'),
  join_slow: () => L('Подождите секунду и попробуйте снова', 'Wait a second and try again'),
  timeout: () => L('Нет связи с сервером. Можно играть без интернета', 'No connection to the server. You can play offline'),
  unreachable: () => L('Нет связи с сервером. Можно играть без интернета', 'No connection to the server. You can play offline'),
};
const errText = (code: string) => (ERRORS[code] ?? (() => L('Не получилось: ', 'Could not do it: ') + code))();

const rng = () => Math.random();

export async function runStartFlow(): Promise<StartResult> {
  const plain = localStorage;
  let book: ProfileBook = loadBook(plain);
  const hadSave =
    !!plain.getItem('tf_room') ||
    !!plain.getItem('tf.heroLook.v1') ||
    (await newestAutosaveCode().catch(() => null)) !== null;
  const migrated = migrateToDad(book, { lang: getLocale(), hadSave }, rng);
  if (migrated !== book && migrated.active) {
    // the old login of this phone now belongs to Dad: he keeps his world
    const dadStore = scopedStorage(plain, migrated.active);
    for (const k of ['tf_token', 'tf_room', 'tf_identity']) {
      const v = plain.getItem(k);
      if (v) dadStore.setItem(k, v);
    }
    const nw = sessionStorage.getItem(NET_WORLD_KEY);
    if (nw && plain.getItem('tf_room')) {
      try {
        const j = JSON.parse(nw) as { seed: number; mapId: 'moontrail' | 'florida'; worldV?: 1 | 2 };
        dadStore.setItem(WORLD_KEY, JSON.stringify({ seed: j.seed, mapId: j.mapId, worldV: j.worldV === 2 ? 2 : 1, code: plain.getItem('tf_room'), name: '' }));
      } catch {
        /* no remembered world */
      }
    }
    book = migrated;
    saveBook(plain, book);
  }
  const hasSolo = (await newestAutosaveCode().catch(() => null)) !== null;

  const sh: Shell = mountShell();
  const commit = (b: ProfileBook) => {
    book = b;
    saveBook(plain, book);
  };
  const active = () => book.list.find((p) => p.id === book.active) ?? null;
  const finish = (profile: DeviceProfile | null, online: boolean, companion?: boolean): StartResult => {
    sh.close();
    return { profile, store: scopedStorage(plain, profile?.id ?? null), online, ...(companion === false ? { companion } : {}) };
  };
  const pending = sessionStorage.getItem(NOTICE_KEY);
  sessionStorage.removeItem(NOTICE_KEY);
  let notice = pending === 'kicked' ? L('Владелец убрал вас из мира', 'The owner removed you from the world') : pending === 'deleted' ? L('Мир удалён владельцем', 'The world was deleted by its owner') : undefined;

  const create = async (preset: 'dad' | 'jacqueline' | 'adam' | 'guest' | 'other'): Promise<DeviceProfile | null> => {
    let kind: ProfileKind = preset === 'jacqueline' ? 'child' : preset === 'adam' ? 'toddler' : preset === 'guest' ? 'guest' : 'adult';
    let age: number | undefined;
    if (preset !== 'guest') {
      // J1 #10 (owner): the age is asked at registration; it decides child / adult (Hardcore is adults only)
      const a = await screenAge(sh, { start: preset === 'jacqueline' ? 9 : preset === 'adam' ? 3 : 30 });
      if (a === null) return null;
      age = a;
      kind = kindForAge(a);
    }
    const name = preset === 'other' ? '' : tx(`profiles.${preset}`);
    const base: Appearance = defaultAppearance(bodyOfKind(kind));
    if (preset === 'jacqueline') base.cast = 1;
    if (preset === 'guest') {
      const p = makeProfile(book, { name, kind, app: randomAppearance(rng, 'adult', base), lang: getLocale() }, rng);
      commit(upsertProfile(book, p));
      return p;
    }
    const r = await openCreator(sh, { name, app: base, kind });
    if (!r) return null;
    const p = makeProfile(book, { name: r.name, kind, app: r.app, lang: getLocale(), age }, rng); // the kind follows the age, not the body shape
    commit(upsertProfile(book, p));
    return p;
  };

  /** Shows "who is playing" until somebody is chosen. null: the player backed out. */
  const choose = async (canBack: boolean): Promise<DeviceProfile | null> => {
    for (;;) {
      const c = await screenProfiles(sh, { list: book.list, active: book.active, canBack });
      if (c.k === 'back') return null;
      if (c.k === 'pick') {
        const p = book.list.find((x) => x.id === c.id);
        if (p) {
          commit(setActive(book, p.id));
          setLocale(p.lang);
          return p;
        }
      } else if (c.k === 'delete') {
        commit(removeProfile(book, c.id));
      } else if (c.k === 'edit') {
        const p = book.list.find((x) => x.id === c.id);
        if (!p) continue;
        const r = await openCreator(sh, { name: p.name, app: decodeAppearance(p.app) ?? defaultAppearance(), kind: p.kind });
        if (r) {
          commit(upsertProfile(book, { ...p, name: r.name, app: encodeAppearance(r.app) })); // J1 #10: editing the look never changes the kind
        }
      } else {
        const p = await create(c.preset);
        if (p) {
          commit(setActive(book, p.id));
          return p;
        }
      }
    }
  };

  const ensure = async (): Promise<DeviceProfile | null> => active() ?? (await choose(true));

  let lastJoinError = '';
  const invite = roomFromSearch(location.search);
  if (invite) {
    // an invite link: pick who plays, then straight into that world
    const profile = await ensure();
    if (profile) {
      const store = scopedStorage(plain, profile.id);
      const r = await connectWorld(profile, store, { join: invite });
      if (r.room) {
        enterWorld(store, worldOfRoom(r.room));
        return finish(profile, true);
      }
      lastJoinError = errText(r.code);
    }
  }
  for (;;) {
    const me = active();
    const myWorld = me ? readWorld(scopedStorage(plain, me.id)) : null;
    const canContinue = !!myWorld || (hasSolo && !!me);
    const choice = await screenTitle(sh, { profile: me, canContinue, notice });
    notice = undefined;

    if (choice === 'who') {
      await choose(true);
      continue;
    }
    if (choice === 'settings') {
      let exported: string | undefined;
      let error: string | undefined;
      for (;;) {
        const c = await screenSettings(sh, { exported, error });
        error = undefined;
        if (c.k === 'back') break;
        if (c.k === 'lang') continue;
        if (c.k === 'export') {
          const a = active();
          if (a) exported = exportProfile(a);
          else error = tx('profiles.who');
        }
        if (c.k === 'import') {
          const p = importProfile(c.code, book, rng);
          if (p) commit(upsertProfile(book, p));
          else error = L('Код не подходит', 'That code does not work');
        }
      }
      continue;
    }

    const profile = await ensure();
    if (!profile) continue;
    const store = scopedStorage(plain, profile.id);

    if (choice === 'continue') {
      const w = readWorld(store);
      if (w) {
        enterWorld(store, w);
        return finish(profile, true);
      }
      if (hasSolo) return finish(profile, false);
      continue;
    }

    if (choice === 'join') {
      let code: string | null = '';
      for (;;) {
        code = await screenJoin(sh, { error: lastJoinError, code: code ?? '' });
        lastJoinError = '';
        if (!code) break;
        const r = await connectWorld(profile, store, { join: code });
        if (r.room) {
          enterWorld(store, worldOfRoom(r.room));
          return finish(profile, true);
        }
        lastJoinError = errText(r.code);
      }
      continue;
    }

    // new world
    let error: string | undefined;
    for (;;) {
      const w = await screenNewWorld(sh, { adult: profile.kind === 'adult', error });
      error = undefined;
      if (w.k === 'back') break;
      if (w.k === 'offline') return finish(profile, false, w.companion);
      const r = await connectWorld(profile, store, { create: w.w });
      if (r.room) {
        enterWorld(store, worldOfRoom(r.room));
        return finish(profile, true);
      }
      error = errText(r.code);
    }
  }
}

