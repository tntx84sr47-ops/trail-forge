/* QA-INBOX-1 (LIVEOPS): the owner's in-game QA report travels from the phone to the studio.
   Pure and storage-agnostic: the Cloudflare Durable Object (server/cf/qa-inbox-do.ts) and the Node server
   (server/world/qa-inbox-node.ts) both run this class over a plain string key-value store.

   Rules
   - Consent: nothing is sent without the explicit «Send to the studio» tap; the report carries no names, only
     ids, positions, build and the note the player typed. A device key (random, per install) lets the sender delete
     their own report; the server keeps only a hash of it.
   - Bounded: at most QA_LIMITS.keep reports, QA_LIMITS.totalBytes in all, QA_LIMITS.keepDays old; oldest go first.
     Rate limits per device (per hour) and for the whole inbox (per day).
   - A report is read by its code (QA-XXXX-XXXX, 40 random bits, shown on the phone). Listing every report needs the
     studio token (Worker secret QA_READ_TOKEN); without it the list is closed.
   No imports: this file also runs under plain `node --experimental-strip-types` (scripts/qa-pull.mts). */

export const QA_VERSION = 1;

export const QA_LIMITS = Object.freeze({
  /** Report text (the QA tester's plain-text dump). */
  textMax: 16_000,
  noteMax: 500,
  /** TFREPORT1.<base64> code from client/src/bug-report.ts. */
  tfMax: 9_000,
  /** JPEG screenshot, decoded bytes. */
  shotMax: 400_000,
  /** Whole POST body (base64 shot + JSON). */
  bodyMax: 600_000,
  keep: 300,
  keepDays: 45,
  totalBytes: 40_000_000,
  perDeviceHour: 12,
  perDay: 200,
});

/** QA categories of the in-game tester (client/src/ui/qa-tester.ts CATS) → the lane that usually fixes them (CLAUDE.md). */
export const QA_LANES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  'npc-air': ['WORLD'],
  'npc-tp': ['WORLD'],
  sound: ['GROK'],
  stuck: ['WORLD'],
  unclear: ['CHATGPT', 'WORLD'],
  gfx: ['CHATGPT', 'WORLD'],
  ctrl: ['LEAD', 'GROK'],
  other: ['LEAD'],
});
export const QA_CATS = Object.freeze(Object.keys(QA_LANES));

/** Code alphabet without look-alikes (no I, O, 0, 1): easy to read aloud and to type on a phone. */
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const QA_CODE_RE = /^QA-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

export function newQaCode(rand: () => number): string {
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHA[Math.floor(rand() * 32) & 31];
  return `QA-${s.slice(0, 4)}-${s.slice(4)}`;
}

/** «qa abcd efgh», «ABCDEFGH», «QA-ABCD-EFGH» → «QA-ABCD-EFGH»; anything else → null. Look-alikes are mapped (O→0 is not in
    the alphabet, so O and 0 both become… nothing: such a code is rejected rather than guessed). */
export function normalizeQaCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length === 10 && s.startsWith('QA')) s = s.slice(2);
  if (s.length !== 8) return null;
  const code = `QA-${s.slice(0, 4)}-${s.slice(4)}`;
  return QA_CODE_RE.test(code) ? code : null;
}

/** FNV-1a 32 bit ×2 (different seeds) → 16 hex chars. Only to compare device keys; never reversible to anything personal. */
export function qaHash(s: string): string {
  const h = (seed: number) => {
    let x = seed >>> 0;
    for (let i = 0; i < s.length; i++) {
      x ^= s.charCodeAt(i);
      x = Math.imul(x, 0x01000193) >>> 0;
    }
    return x.toString(16).padStart(8, '0');
  };
  return h(0x811c9dc5) + h(0x9e3779b9);
}

export type QaPos = { x: number; y: number; z: number };
export type QaWorld = { v: number; mode: string; room: string };

/** What the phone sends. */
export interface QaSubmit {
  v: typeof QA_VERSION;
  device: string;
  sha: string;
  ver: string;
  lang: 'ru' | 'en';
  cats: string[];
  note: string;
  text: string;
  tf: string;
  screen: string;
  pos?: QaPos;
  world?: QaWorld;
  /** Base64 JPEG without the data: prefix. */
  shot?: string;
}

/** What the studio reads (no device key, no shot body). */
export interface QaRecord {
  v: typeof QA_VERSION;
  id: string;
  at: number;
  sha: string;
  ver: string;
  lang: 'ru' | 'en';
  cats: string[];
  lanes: string[];
  note: string;
  text: string;
  tf: string;
  screen: string;
  pos: QaPos | null;
  world: QaWorld | null;
  /** Decoded JPEG bytes, 0 = none. */
  shot: number;
  dev: string;
}

export type QaIndexRow = { id: string; at: number; dev: string; bytes: number; cats: string[]; sha: string; note: string };

export type QaErr = 'bad_json' | 'bad_version' | 'bad_device' | 'empty' | 'too_big' | 'bad_shot' | 'rate_device' | 'rate_day';

/** Keep printable text, newlines and tabs; drop other control characters (they can hide text in a terminal). */
function clean(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f‪-‮⁦-⁩]/g, '').slice(0, max);
}
const word = (v: unknown, max: number): string => clean(v, max).replace(/[^A-Za-z0-9._:@x+-]/g, '');
const num = (v: unknown, lim: number): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-lim, Math.min(lim, Math.round(v * 100) / 100)) : null);

/** JPEG bytes of a base64 string, or -1 when it is not a plausible JPEG. */
export function jpegBytes(b64: string): number {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64) || b64.length % 4 !== 0) return -1;
  if (!b64.startsWith('/9j/')) return -1; // FF D8 FF
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return (b64.length / 4) * 3 - pad;
}

export type QaChecked = { ok: true; rec: Omit<QaRecord, 'id' | 'at'>; shot: string | null; devKey: string } | { ok: false; err: QaErr };

/** Validate and normalise a submit body. Never throws. */
export function checkQaSubmit(raw: unknown): QaChecked {
  if (!raw || typeof raw !== 'object') return { ok: false, err: 'bad_json' };
  const r = raw as Record<string, unknown>;
  if (r.v !== QA_VERSION) return { ok: false, err: 'bad_version' };
  const devKey = typeof r.device === 'string' ? r.device : '';
  if (!/^[A-Za-z0-9_-]{12,64}$/.test(devKey)) return { ok: false, err: 'bad_device' };
  if (typeof r.text === 'string' && r.text.length > QA_LIMITS.textMax * 2) return { ok: false, err: 'too_big' };
  const cats = Array.isArray(r.cats) ? [...new Set(r.cats.filter((c): c is string => typeof c === 'string' && QA_CATS.includes(c)))].slice(0, QA_CATS.length) : [];
  const note = clean(r.note, QA_LIMITS.noteMax).trim().replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]').replace(/\+?\d(?:[\s()-]{0,2}\d){6,}/g, '[number]'); // ==== LIVEOPS ==== QA-INBOX-2 (old clients too)
  const text = clean(r.text, QA_LIMITS.textMax).replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]'); // ==== LIVEOPS ==== QA-INBOX-2
  if (!cats.length && !note && !text.trim()) return { ok: false, err: 'empty' };
  const tfRaw = clean(r.tf, QA_LIMITS.tfMax);
  const tf = /^TFREPORT1\.[A-Za-z0-9+/=]+$/.test(tfRaw) ? tfRaw : '';
  let shot: string | null = null;
  let shotN = 0;
  if (typeof r.shot === 'string' && r.shot.length) {
    const b64 = r.shot.replace(/^data:image\/jpeg;base64,/, '');
    shotN = jpegBytes(b64);
    if (shotN < 0) return { ok: false, err: 'bad_shot' };
    if (shotN > QA_LIMITS.shotMax) return { ok: false, err: 'too_big' };
    shot = b64;
  }
  const p = r.pos as Record<string, unknown> | undefined;
  const px = num(p?.x, 1e5), py = num(p?.y, 1e5), pz = num(p?.z, 1e5);
  const w = r.world as Record<string, unknown> | undefined;
  const lanes = [...new Set((cats.length ? cats : ['other']).flatMap((c) => QA_LANES[c] ?? []))];
  return {
    ok: true,
    devKey,
    shot,
    rec: {
      v: QA_VERSION,
      sha: word(r.sha, 40) || 'unknown',
      ver: word(r.ver, 16),
      lang: r.lang === 'ru' ? 'ru' : 'en',
      cats,
      lanes,
      note,
      text,
      tf,
      screen: word(r.screen, 24),
      pos: px !== null && py !== null && pz !== null ? { x: px, y: py, z: pz } : null,
      world: w && typeof w === 'object' ? { v: num(w.v, 9) ?? 1, mode: word(w.mode, 16), room: word(w.room, 8) } : null,
      shot: shotN,
      dev: qaHash(devKey),
    },
  };
}

/** Same contract as the hub's Store (server/world/hub.ts): strings in, strings out. */
export interface QaStore {
  get(key: string): Promise<string | undefined>;
  put(key: string, value: string): Promise<void>;
  del(key: string): Promise<void>;
}

const K_INDEX = 'qa:index';
const kRec = (id: string) => `qa:r:${id}`;
const kShot = (id: string) => `qa:s:${id}`;
const HOUR = 3600_000;
const DAY = 24 * HOUR;

export type QaSubmitResult = { ok: true; code: string; at: number; keepDays: number } | { ok: false; err: QaErr };

export class QaInbox {
  private store: QaStore;
  private now: () => number;
  private rand: () => number;
  private index: QaIndexRow[] | null = null;

  constructor(store: QaStore, now: () => number = Date.now, rand: () => number = Math.random) {
    this.store = store;
    this.now = now;
    this.rand = rand;
  }

  private async rows(): Promise<QaIndexRow[]> {
    if (this.index) return this.index;
    try {
      const raw = await this.store.get(K_INDEX);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      this.index = Array.isArray(parsed) ? (parsed as QaIndexRow[]).filter((r) => r && typeof r.id === 'string') : [];
    } catch {
      this.index = []; // a torn index loses the list, never the inbox: new reports keep coming in
    }
    return this.index;
  }
  private async saveIndex(): Promise<void> {
    await this.store.put(K_INDEX, JSON.stringify(this.index ?? []));
  }
  private async drop(row: QaIndexRow): Promise<void> {
    await this.store.del(kRec(row.id));
    await this.store.del(kShot(row.id));
  }

  async submit(raw: unknown): Promise<QaSubmitResult> {
    const c = checkQaSubmit(raw);
    if ('err' in c) return { ok: false, err: c.err }; // 'in' narrows also under the client's non-strict tsconfig
    const rows = await this.rows();
    const now = this.now();
    if (rows.filter((r) => r.dev === c.rec.dev && now - r.at < HOUR).length >= QA_LIMITS.perDeviceHour) return { ok: false, err: 'rate_device' };
    if (rows.filter((r) => now - r.at < DAY).length >= QA_LIMITS.perDay) return { ok: false, err: 'rate_day' };
    let id = newQaCode(this.rand);
    for (let i = 0; i < 8 && rows.some((r) => r.id === id); i++) id = newQaCode(this.rand);
    const rec: QaRecord = { ...c.rec, id, at: now };
    const body = JSON.stringify(rec);
    await this.store.put(kRec(id), body);
    if (c.shot) await this.store.put(kShot(id), c.shot);
    rows.push({ id, at: now, dev: rec.dev, bytes: body.length + (c.shot?.length ?? 0), cats: rec.cats, sha: rec.sha, note: rec.note.slice(0, 80) });
    await this.trim();
    await this.saveIndex();
    return { ok: true, code: id, at: now, keepDays: QA_LIMITS.keepDays };
  }

  /** Expired first, then the oldest until count and bytes fit. Returns how many were dropped. */
  private async trim(): Promise<number> {
    const rows = await this.rows();
    const now = this.now();
    rows.sort((a, b) => a.at - b.at);
    let total = rows.reduce((s, r) => s + r.bytes, 0);
    let n = 0;
    while (rows.length && (now - rows[0]!.at > QA_LIMITS.keepDays * DAY || rows.length > QA_LIMITS.keep || total > QA_LIMITS.totalBytes)) {
      const r = rows.shift()!;
      total -= r.bytes;
      await this.drop(r);
      n++;
    }
    return n;
  }

  /** Daily sweep (alarm / interval). */
  async gc(): Promise<number> {
    const n = await this.trim();
    if (n) await this.saveIndex();
    return n;
  }

  async get(code: unknown): Promise<QaRecord | null> {
    const id = normalizeQaCode(code);
    if (!id || !(await this.rows()).some((r) => r.id === id)) return null;
    const raw = await this.store.get(kRec(id));
    try {
      return raw ? (JSON.parse(raw) as QaRecord) : null;
    } catch {
      return null;
    }
  }

  /** Base64 JPEG of a report, or null. */
  async shot(code: unknown): Promise<string | null> {
    const id = normalizeQaCode(code);
    if (!id || !(await this.rows()).some((r) => r.id === id)) return null;
    return (await this.store.get(kShot(id))) ?? null;
  }

  /** Newest first. */
  async list(limit = 50): Promise<QaIndexRow[]> {
    const rows = await this.rows();
    return [...rows].sort((a, b) => b.at - a.at).slice(0, Math.max(1, Math.min(QA_LIMITS.keep, limit)));
  }

  /** Only the device that sent a report may delete it. */
  async remove(code: unknown, deviceKey: unknown): Promise<boolean> {
    const id = normalizeQaCode(code);
    if (!id || typeof deviceKey !== 'string') return false;
    const rows = await this.rows();
    const i = rows.findIndex((r) => r.id === id);
    if (i < 0 || rows[i]!.dev !== qaHash(deviceKey)) return false;
    const [row] = rows.splice(i, 1);
    await this.drop(row!);
    await this.saveIndex();
    return true;
  }

  async stats(): Promise<{ count: number; bytes: number; newest: number | null }> {
    const rows = await this.rows();
    return { count: rows.length, bytes: rows.reduce((s, r) => s + r.bytes, 0), newest: rows.length ? Math.max(...rows.map((r) => r.at)) : null };
  }
}

/** TFREPORT1.<base64 JSON> (client/src/bug-report.ts) → the JSON object, or null. Works in Node and in the browser. */
export function decodeTfReport(code: unknown): Record<string, unknown> | null {
  if (typeof code !== 'string' || !code.startsWith('TFREPORT1.')) return null;
  const b64 = code.slice('TFREPORT1.'.length);
  try {
    const g = globalThis as { Buffer?: { from(s: string, e: string): { toString(e: string): string } }; atob?: (s: string) => string };
    let json: string;
    if (g.Buffer) json = g.Buffer.from(b64, 'base64').toString('utf8');
    else {
      const bin = g.atob!(b64);
      json = new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
    }
    const v = JSON.parse(json) as unknown;
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
