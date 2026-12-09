/* S1 start of the game: title → who is playing → (creator) → world → into the game.
   Runs before the game exists; resolves with who plays and where their login is stored. */
import { defaultAppearance, decodeAppearance, randomAppearance, encodeAppearance, type Appearance } from '../../../shared/appearance.ts';
import { getLocale, setLocale } from '../i18n';
import { TfClient, roomFromSearch, serverUrl, type NetRoom } from '../net/tf-client';
import { NET_WORLD_KEY } from '../net/online-sim';
import { activeSoloSlot, createSoloSlot, deleteSoloSlot, listSoloSlots, selectSoloSlot } from '../save/idb';
import { MAX_SOLO, lastSlot, newSlotId, soloAtCap, type SoloSlot } from '../save/solo-slots'; // LEAD S-455f725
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
  screenReplace,
  screenSettings,
  screenTitle,
  screenWorlds,
  tx,
  type NewWorld,
  type WorldRow,
  type Shell,
} from './start-ui';
import { MAX_WORLDS, atWorldCap, forgetWorld, loadWorlds, newWorldVersion, rememberWorld, replaceable, saveWorlds, type KnownWorld } from './worlds'; // LEAD S-b6a5199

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

function enterWorld(store: StorageLike, w: WorldInfo, mine?: boolean): void {
  store.setItem(WORLD_KEY, JSON.stringify(w));
  saveWorlds(store, rememberWorld(loadWorlds(store), { code: w.code, name: w.name, mapId: w.mapId, worldV: w.worldV === 2 ? 2 : 1, seed: w.seed, ...(mine === undefined ? {} : { mine }) }, Date.now())); // LEAD S-b6a5199
  sessionStorage.setItem(NET_WORLD_KEY, JSON.stringify({ seed: w.seed, mapId: w.mapId, worldV: w.worldV ?? 1 }));
}

type Joined = { room: NetRoom | null; code: string; me?: string };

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
      if (e.k === 'room' && e.room) end({ room: e.room, code: '', me: net.playerId ?? undefined });
      else if (e.k === 'error') end({ room: null, code: e.code });
    });
    if ('create' in act) net.createRoom(act.create.mode, { name: act.create.name, map: act.create.map, pin: act.create.pin, worldV: act.create.worldV, companion: act.create.companion });
    else net.joinRoom(act.join);
  });
}

/** One short connection that deletes a world this profile hosts (server: host only, code typed back, PIN when set). 'ok' or the error code. */
function deleteRemote(profile: DeviceProfile, store: StorageLike, code: string, pin?: string): Promise<string> {
  return new Promise((resolve) => {
    const prevRoom = store.getItem('tf_room'); // the client forgets `tf_room` when a world is deleted: keep the pointer to the world we stay in
    const net = new TfClient({
      url: serverUrl(location, (import.meta.env.VITE_TF_SERVER as string | undefined) ?? ''),
      identity: () => identityOf(profile),
      storage: store,
      resume: false, // ==== LIVEOPS ==== S-017ac69: a delete connection must not enter the last room (the delete answer for another world was ignored → 15 s «no connection»)
    });
    let done = false;
    const end = (r: string) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      net.disconnect();
      if (prevRoom && prevRoom !== code) store.setItem('tf_room', prevRoom);
      resolve(r);
    };
    const timer = setTimeout(() => end('timeout'), 15_000);
    net.on((e) => {
      if (e.k === 'status' && e.status === 'online') net.deleteWorld(code, pin); // the socket must be open and greeted first
      else if (e.k === 'deleted') end('ok');
      else if (e.k === 'error') end(e.code);
    });
    net.connect();
  });
}

/** ==== LEAD ==== S-0519d4d: one short connection for the empty-world cleanup. scan → the worlds nobody ever played; clean → remove the confirmed ones. Best effort: no answer = nothing found / nothing removed. */
function orphanRemote(profile: DeviceProfile, store: StorageLike, op: { scan: true } | { clean: string[]; pin?: string }): Promise<{ code: string; name: string }[] | string[]> {
  return new Promise((resolve) => {
    const prevRoom = store.getItem('tf_room');
    const net = new TfClient({
      url: serverUrl(location, (import.meta.env.VITE_TF_SERVER as string | undefined) ?? ''),
      identity: () => identityOf(profile),
      storage: store,
      resume: false,
    });
    let done = false;
    const end = (r: { code: string; name: string }[] | string[]) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      net.disconnect();
      if (prevRoom) store.setItem('tf_room', prevRoom);
      resolve(r);
    };
    const timer = setTimeout(() => end([]), 6_000);
    net.on((e) => {
      if (e.k === 'status' && e.status === 'online') {
        if ('scan' in op) net.scanOrphans();
        else net.cleanOrphans(op.clean, op.pin);
      } else if (e.k === 'orphans') end(e.list);
      else if (e.k === 'orphansCleaned') end(e.removed);
      else if (e.k === 'error') end([]);
    });
    net.connect();
  });
}

/** The server allows one join/create per 1.5 s per player: a quick second try (after a delete, a wrong code) waits it out once instead of showing an error. */
async function connectPatient(profile: DeviceProfile, store: StorageLike, act: { create: NewWorld } | { join: string }): Promise<Joined> {
  const r = await connectWorld(profile, store, act);
  if (r.code !== 'join_slow') return r;
  await new Promise((ok) => setTimeout(ok, 1700));
  return connectWorld(profile, store, act);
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
  host_only: () => L('Удалить мир может только его владелец', 'Only the world owner can delete it'),
  pin_wrong: () => L('Неверный PIN владельца', 'Wrong owner PIN'),
  join_slow: () => L('Подождите секунду и попробуйте снова', 'Wait a second and try again'),
  world_cap: () => L(`У вас уже ${MAX_WORLDS} миров на сервере — они снова в «Мои миры». Нажмите «Начать» ещё раз и выберите, какой заменить`, `You already host ${MAX_WORLDS} worlds — they are back in My worlds. Tap Start again to choose one to replace`), // ==== LIVEOPS ==== S-225f37e, S-017ac69
  timeout: () => L('Нет связи с сервером. Можно играть без интернета', 'No connection to the server. You can play offline'),
  unreachable: () => L('Нет связи с сервером. Можно играть без интернета', 'No connection to the server. You can play offline'),
};
const errText = (code: string) => (ERRORS[code] ?? (() => L('Не получилось: ', 'Could not do it: ') + code))();

const rng = () => Math.random();
const soloName = (v: 1 | 2) => (v === 2 ? L('Одиночный мир', 'Solo world') : L('Одиночный мир v1', 'Solo world v1'));
/** "My worlds" rows: the server worlds and the offline slots together, most recently played first. */
const rowsOf = (known: KnownWorld[], solos: SoloSlot[]): Array<WorldRow & { last: number }> =>
  [
    ...known.map((w) => ({ id: w.code, kind: 'online' as const, name: w.name, mapId: w.mapId, worldV: w.worldV, mine: w.mine, last: w.last })),
    ...solos.map((w) => ({ id: w.id, kind: 'solo' as const, name: w.name || soloName(w.v), worldV: w.v, last: w.last })),
  ].sort((a, b) => b.last - a.last);
/** Did this profile create the world? (the room's host is this connection's player) */
const hostOf = (r: Joined): boolean | undefined => (r.room && r.me ? r.room.host === r.me : undefined);

/** The worlds this profile keeps on this device. A world remembered before the list existed (the single `tf_world`) joins it on first sight. */
function worldsOf(store: StorageLike): KnownWorld[] {
  const list = loadWorlds(store);
  const cur = readWorld(store);
  if (cur && !list.some((w) => w.code === cur.code)) {
    const next = rememberWorld(list, { code: cur.code, name: cur.name, mapId: cur.mapId, worldV: cur.worldV === 2 ? 2 : 1, seed: cur.seed }, Date.now() - 1);
    saveWorlds(store, next);
    return next;
  }
  return list;
}

/** Take a world off this device's list; a world this profile hosts is deleted on the server first (explicit, confirmed by the player in the UI). 'ok' or an error code. */
async function removeWorld(profile: DeviceProfile, store: StorageLike, w: KnownWorld, pin?: string): Promise<string> {
  if (w.mine !== false) {
    const r = await deleteRemote(profile, store, w.code, pin);
    if (r === 'host_only' && w.mine === undefined) {
      /* remembered before the list existed and it was not ours: just leave it */
    } else if (r !== 'ok' && r !== 'no_room') return r;
  }
  saveWorlds(store, forgetWorld(loadWorlds(store), w.code));
  if (readWorld(store)?.code === w.code || store.getItem('tf_room') === w.code) {
    store.removeItem(WORLD_KEY);
    store.removeItem('tf_room');
  }
  return 'ok';
}

/** Switch the "continue" pointer to one of the kept worlds (the server remembers this profile in it). */
function pickWorld(store: StorageLike, w: KnownWorld): void {
  store.setItem('tf_room', w.code);
  enterWorld(store, { seed: w.seed, mapId: w.mapId, code: w.code, name: w.name, worldV: w.worldV }, w.mine);
}

export async function runStartFlow(): Promise<StartResult> {
  const plain = localStorage;
  let book: ProfileBook = loadBook(plain);
  const hadSave =
    !!plain.getItem('tf_room') ||
    !!plain.getItem('tf.heroLook.v1') ||
    (await listSoloSlots(soloName).catch(() => [] as SoloSlot[])).length > 0;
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
  if (pending === 'hardcore_adults_only') notice = ERRORS.hardcore_adults_only(); // ==== LIVEOPS ==== S-5951608: refused on auto-enter → the same plate here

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
      const r = await connectPatient(profile, store, { join: invite });
      if (r.room) {
        enterWorld(store, worldOfRoom(r.room), hostOf(r));
        return finish(profile, true);
      }
      lastJoinError = errText(r.code);
    }
  }
  for (;;) {
    const me = active();
    const myWorld = me ? readWorld(scopedStorage(plain, me.id)) : null;
    const soloNow = await listSoloSlots(soloName).catch(() => [] as SoloSlot[]);
    const canContinue = !!myWorld || (soloNow.length > 0 && !!me);
    const known = me ? worldsOf(scopedStorage(plain, me.id)) : []; // LEAD S-b6a5199
    const solos = await listSoloSlots(soloName).catch(() => [] as SoloSlot[]); // LEAD S-455f725: offline worlds
    const choice = await screenTitle(sh, { profile: me, canContinue, notice, worldCount: known.length + solos.length });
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

    if (choice === 'worlds') {
      for (;;) {
        const wl = worldsOf(store);
        const sl = await listSoloSlots(soloName).catch(() => [] as SoloSlot[]);
        const rows = rowsOf(wl, sl);
        const c = await screenWorlds(sh, { list: rows, current: readWorld(store)?.code ?? null });
        if (c.k === 'back') break;
        const row = rows.find((x) => x.id === c.id);
        if (!row) break;
        if (c.k === 'play') {
          if (row.kind === 'solo') {
            const slot = sl.find((x) => x.id === row.id)!;
            selectSoloSlot(slot);
            return finish(profile, false);
          }
          pickWorld(store, wl.find((x) => x.code === row.id)!);
          return finish(profile, true);
        }
        let err: string | undefined;
        let askPin = false;
        for (;;) {
          const d = await screenReplace(sh, { list: [row], max: MAX_WORLDS, mode: 'remove', pickCode: row.id, error: err, askPin });
          if (d.k === 'cancel') break;
          const r = row.kind === 'solo' ? await deleteSoloSlot(row.id).then(() => 'ok') : await removeWorld(profile, store, wl.find((x) => x.code === row.id)!, d.pin);
          if (r === 'ok') break;
          err = errText(r);
          askPin = r === 'pin_wrong';
        }
        if (rowsOf(worldsOf(store), await listSoloSlots(soloName).catch(() => [] as SoloSlot[])).length < 2) break;
      }
      continue;
    }

    if (choice === 'continue') {
      const w = readWorld(store);
      const sl = lastSlot(await listSoloSlots(soloName).catch(() => [] as SoloSlot[]), activeSoloSlot()); // LEAD S-455f725: the most recently played of the two kinds
      const onlineLast = w ? (worldsOf(store).find((x) => x.code === w.code)?.last ?? 0) : -1;
      if (sl && (!w || sl.last > onlineLast)) {
        selectSoloSlot(sl);
        return finish(profile, false);
      }
      if (w) {
        enterWorld(store, w);
        return finish(profile, true);
      }
      continue;
    }

    if (choice === 'join') {
      let code: string | null = '';
      for (;;) {
        code = await screenJoin(sh, { error: lastJoinError, code: code ?? '' });
        lastJoinError = '';
        if (!code) break;
        const r = await connectPatient(profile, store, { join: code });
        if (r.room) {
          enterWorld(store, worldOfRoom(r.room), hostOf(r));
          return finish(profile, true);
        }
        lastJoinError = errText(r.code);
      }
      continue;
    }

    // new world
    let error: string | undefined;
    for (;;) {
      const w = await screenNewWorld(sh, { adult: profile.kind === 'adult', error, worldV: newWorldVersion({ automated: navigator.webdriver, url: new URLSearchParams(location.search).get('world') }) });
      error = undefined;
      if (w.k === 'back') break;
      if (w.k === 'offline') {
        // LEAD S-455f725: an offline world is a named slot of its own; the 6th asks which old one to replace (explicit + confirm)
        let sl = await listSoloSlots(soloName).catch(() => [] as SoloSlot[]);
        let ok = true;
        if (soloAtCap(sl)) {
          ok = false;
          let rerr: string | undefined;
          for (;;) {
            const rows = rowsOf([], sl);
            const d = await screenReplace(sh, { list: rows, max: MAX_SOLO, mode: 'replace', error: rerr });
            if (d.k !== 'replace') break; // ==== LEAD ==== S-0519d4d (the empties button exists only for online worlds)
            await deleteSoloSlot(d.id);
            sl = await listSoloSlots(soloName).catch(() => [] as SoloSlot[]);
            ok = true;
            break;
          }
        }
        if (!ok) continue;
        createSoloSlot({ id: newSlotId(sl, Date.now()), name: w.name, v: w.worldV });
        return finish(profile, false, w.companion);
      }
      // LEAD S-b6a5199 (owner): a family keeps up to 5 worlds; the 6th asks which old one to replace, explicitly and confirmed
      let freed = true;
      while (atWorldCap(worldsOf(store))) {
        let rerr: string | undefined;
        let askPin = false;
        freed = false;
        let empties = (await orphanRemote(profile, store, { scan: true })) as { code: string; name: string }[]; // ==== LEAD ==== S-0519d4d
        for (;;) {
          const d = await screenReplace(sh, { list: replaceable(worldsOf(store)).map((x) => ({ id: x.code, kind: 'online' as const, name: x.name, mapId: x.mapId, worldV: x.worldV, mine: x.mine })), max: MAX_WORLDS, mode: 'replace', error: rerr, askPin, empties }); // ==== LEAD ==== S-0519d4d
          if (d.k === 'cancel') break;
          if (d.k === 'empties') { // ==== LEAD ==== S-0519d4d: the player confirmed «remove the empty worlds»
            const gone = (await orphanRemote(profile, store, { clean: empties.map((x) => x.code), pin: d.pin })) as string[];
            for (const code of gone) saveWorlds(store, forgetWorld(loadWorlds(store), code));
            empties = empties.filter((x) => !gone.includes(x.code));
            if (!atWorldCap(worldsOf(store))) { freed = true; break; }
            rerr = gone.length ? undefined : errText('pin_wrong');
            askPin = !gone.length;
            continue;
          }
          const old = worldsOf(store).find((x) => x.code === d.id);
          if (!old) break;
          const r = await removeWorld(profile, store, old, d.pin);
          if (r === 'ok') {
            freed = true;
            break;
          }
          rerr = errText(r);
          askPin = r === 'pin_wrong';
        }
        break;
      }
      if (!freed) continue;
      const r = await connectPatient(profile, store, { create: w.w });
      if (r.room) {
        enterWorld(store, worldOfRoom(r.room), hostOf(r) ?? true);
        return finish(profile, true);
      }
      error = errText(r.code);
    }
  }
}

