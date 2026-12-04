/**
 * G05 LAB ONLY. Stand-in for the ITEMS storage adapter: bag, a shared crate, a big home warehouse and a read-only drop box,
 * kept in localStorage so a reload (a "reconnect") keeps everything. Transfers are applied with `planTransfer` (the same
 * function that drives the preview, so preview == answer here; the live server will be the real check), idempotent by
 * requestId, with a switch that loses the reply AFTER applying it to prove a retry never duplicates or loses units.
 * Nothing outside client/src/labs may import this file (tests/g05-storage.test.ts checks).
 */
import type { StPlace, StReq, StResult, StorageSource } from '../storage/dto.ts';
import { planTransfer } from '../storage/derive.ts';

const KEY = 'tf-g05-lab-v1';

interface Stored {
  places: StPlace[];
  done: Record<string, StResult>;
}

function fresh(): Stored {
  const bag: StPlace = {
    id: 'bag',
    kind: 'bag',
    name: { ru: 'Рюкзак', en: 'Bag' },
    where: { ru: 'с вами', en: 'on you' },
    owner: { ru: 'Анна', en: 'Anna' },
    access: 'personal',
    canPut: true,
    canTake: true,
    rowsCap: 20,
    stackMax: 9999,
    massCap: 140,
    revision: 1,
    rows: [
      { itemId: 'wood', qty: 40 },
      { itemId: 'wood', qty: 10, g: 2 },
      { itemId: 'stone', qty: 20 },
      { itemId: 'plank', qty: 12 },
      { itemId: 'fiber', qty: 40 },
      { itemId: 'meat', qty: 8 },
      { itemId: 'bread', qty: 6 },
      { itemId: 'axe', qty: 1, g: 2, dur: 0.82, uid: 'a7f3', by: 'Anna' },
      { itemId: 'pick', qty: 1, g: 1, dur: 0.5, uid: 'p2c9' },
      { itemId: 'hammer', qty: 1, g: 0, dur: 1, uid: 'h31b' },
      { itemId: 'hide_vest', qty: 1, g: 3, dur: 0.9, uid: 'v4d0' },
    ],
  };
  const crate: StPlace = {
    id: 'crate:shared',
    kind: 'crate',
    name: { ru: 'Общий ящик у дома', en: 'Shared crate by the house' },
    where: { ru: 'Озёрный берег, 4 м', en: 'Lakeside, 4 m' },
    owner: { ru: 'Анна (семья)', en: 'Anna (family)' },
    access: 'family',
    canPut: true,
    canTake: true,
    rowsCap: 12,
    stackMax: 999,
    revision: 1,
    rows: [
      ['wood', 980], ['stone', 400], ['plank', 300], ['fiber', 120], ['rope', 40], ['leather', 30],
      ['charcoal', 80], ['cloth', 60], ['flour', 50], ['brick', 12], ['bone', 25],
    ].map(([itemId, qty]) => ({ itemId: itemId as string, qty: qty as number })),
  };
  const wh: StPlace = {
    id: 'wh:home',
    kind: 'warehouse',
    name: { ru: 'Склад Анны', en: "Anna's warehouse" },
    where: { ru: 'Озёрный берег, северный причал, 9 м', en: 'Lakeside, north pier, 9 m' },
    owner: { ru: 'Анна', en: 'Anna' },
    access: 'family',
    canPut: true,
    canTake: true,
    rowsCap: 40,
    stackMax: 9999,
    revision: 1,
    rows: [
      ...([['wood', 4200], ['stone', 3100], ['plank', 1800], ['ingot', 260], ['brick', 700], ['hide', 90], ['scrap', 500]] as [string, number][]).map(([itemId, qty]) => ({ itemId, qty })),
      { itemId: 'axe', qty: 1, g: 4, dur: 0.97, uid: 'a9e1', by: 'Anna' },
    ],
  };
  const drop: StPlace = {
    id: 'drop:forest',
    kind: 'crate',
    name: { ru: 'Ящик для сдачи у соседа', en: "Neighbour's drop box" },
    where: { ru: 'Лесной посёлок, 31 м', en: 'Forest village, 31 m' },
    owner: { ru: 'Бен', en: 'Ben' },
    access: 'public',
    canPut: true,
    canTake: false,
    rowsCap: 12,
    stackMax: 999,
    revision: 1,
    rows: [],
  };
  return { places: [bag, crate, wh, drop], done: {} };
}

export interface StorageMock extends StorageSource {
  reset(): void;
  /** The next transfer is applied, then the reply is lost (the client sees a network error). */
  dropNext(): void;
  /** Lab helper: set the rows of a place. */
  setRows(id: string, rows: StPlace['rows']): void;
}

export function createStorageMock(): StorageMock {
  let drop = false;
  const load = (): Stored => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw) as Stored;
    } catch {
      /* fresh world */
    }
    const f = fresh();
    localStorage.setItem(KEY, JSON.stringify(f));
    return f;
  };
  const save = (s: Stored): void => localStorage.setItem(KEY, JSON.stringify(s));
  return {
    viewerName: () => 'Anna',
    async places() {
      return structuredClone(load().places);
    },
    async transfer(req: StReq): Promise<StResult> {
      const s = load();
      const prior = s.done[req.requestId];
      let res: StResult;
      if (prior) res = prior;
      else {
        const from = s.places.find((p) => p.id === req.fromId);
        const to = s.places.find((p) => p.id === req.toId);
        if (!from || !to) res = { ok: false, reason: 'unknown_place' };
        else if (from.id === to.id) res = { ok: false, reason: 'same' };
        else if (!req.moves.some((m) => m.qty > 0)) res = { ok: false, reason: 'nothing' };
        else {
          const plan = planTransfer(from, to, req.moves);
          from.rows = plan.fromRows;
          to.rows = plan.toRows;
          if (plan.moved.length) {
            from.revision++;
            to.revision++;
          }
          res = { ok: true, moved: plan.moved, retained: plan.retained, from: structuredClone(from), to: structuredClone(to) };
        }
        s.done[req.requestId] = res;
        const keys = Object.keys(s.done);
        if (keys.length > 60) delete s.done[keys[0]!];
        save(s);
      }
      if (drop) {
        drop = false;
        throw new Error('network lost after apply');
      }
      return structuredClone(res);
    },
    reset() {
      save(fresh());
    },
    dropNext() {
      drop = true;
    },
    setRows(id, rows) {
      const s = load();
      const p = s.places.find((x) => x.id === id);
      if (p) p.rows = rows;
      save(s);
    },
  };
}
