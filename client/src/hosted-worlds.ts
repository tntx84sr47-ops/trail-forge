/* ==== LIVEOPS ==== S-017ac69: the server's welcome lists the worlds this player HOSTS (server/world/world-cap.ts hostedList).
   A phone whose «My worlds» list was wiped (Safari's 7-day rule, cleared history) or a second phone with the same player key
   gets them back here: every hosted world it does not know is added as its own (mine: true, oldest place in the list).
   Never removes a world, never reorders the ones it has, never touches joined worlds. Pure merge + a thin storage step. */
import { loadWorlds, saveWorlds, type KnownWorld } from './start/worlds';
import type { StorageLike } from './start/profiles';

const CODE_RE = /^[A-Z0-9]{4,8}$/;

interface HostedWire {
  code: string;
  name: string;
  map: 'moontrail' | 'florida';
  worldV: 1 | 2;
  seed: number;
}

/** Only well-formed entries from the wire (never trust its shape). */
export function parseHosted(raw: unknown): HostedWire[] {
  if (!Array.isArray(raw)) return [];
  const out: HostedWire[] = [];
  for (const h of raw.slice(0, 20)) {
    const x = h as Partial<HostedWire> | null;
    if (!x || typeof x.code !== 'string' || !CODE_RE.test(x.code) || !Number.isFinite(x.seed)) continue;
    out.push({ code: x.code, name: String(x.name ?? '').slice(0, 24), map: x.map === 'florida' ? 'florida' : 'moontrail', worldV: x.worldV === 2 ? 2 : 1, seed: Number(x.seed) });
  }
  return out;
}

/** Add the hosted worlds the list does not have (at the end, `last: 0`), and mark a known one as ours when it was unknown. */
export function mergeHosted(list: KnownWorld[], hosted: HostedWire[]): { list: KnownWorld[]; added: number } {
  let added = 0;
  const out = list.map((w) => (w.mine === undefined && hosted.some((h) => h.code === w.code) ? { ...w, mine: true } : w));
  for (const h of hosted) {
    if (out.some((w) => w.code === h.code)) continue;
    out.push({ code: h.code, name: h.name, mapId: h.map, worldV: h.worldV, seed: h.seed, mine: true, last: 0 });
    added++;
  }
  return { list: out, added };
}

/** tf-client welcome hook. Returns how many worlds came back. Never throws. */
export function applyHosted(store: StorageLike, raw: unknown): number {
  try {
    const hosted = parseHosted(raw);
    if (!hosted.length) return 0;
    const before = loadWorlds(store);
    const { list, added } = mergeHosted(before, hosted);
    if (added || list.some((w, i) => w !== before[i])) saveWorlds(store, list);
    return added;
  } catch {
    return 0;
  }
}
