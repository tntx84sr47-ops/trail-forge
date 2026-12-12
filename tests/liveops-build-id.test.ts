/* LIVEOPS BUILD-ID: the deploy's build id reaches SAVE-SAFE-1 through HubOpts.build (the Cloudflare worker has no process.env). */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { Hub, type Store } from '../server/world/hub.ts';
import { preKey, verKey } from '../server/world/room-premigrate.ts';
import { buildIdFromSha } from '../server/world/build-id.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let seed = 11;
const random = (n: number) => Uint8Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
async function login(hub: Hub, token?: string) {
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d: string) => msgs.push(JSON.parse(d)), close: () => {} });
  await h.message(JSON.stringify({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero', ...(token ? { token } : {}) }));
  return { msgs, send: (o: unknown) => h.message(JSON.stringify(o)) };
}
const SHA_A = 'aaaa1111bbbb2222cccc3333dddd4444eeee5555';
const SHA_B = 'ffff6666aaaa7777bbbb8888cccc9999dddd0000';

describe('buildIdFromSha', () => {
  it('first 12 characters of a plain id; nothing for missing or odd values', () => {
    expect(buildIdFromSha(SHA_A)).toBe('aaaa1111bbbb');
    expect(buildIdFromSha('  abc123 ')).toBe('abc123');
    for (const bad of [undefined, null, '', '   ', 'a b', 'x'.repeat(81), '<script>', 'sha;rm']) expect(buildIdFromSha(bad)).toBeUndefined();
  });
});

describe('Hub with opts.build (what the worker passes from env.TF_BUILD_SHA)', () => {
  it('stamps the room with the build, a new build copies the world first, the same build again does not; /health shows saveBuild', async () => {
    const store = memStore();
    const hubA = new Hub(store, { now: () => 1_000_000, random, build: buildIdFromSha(SHA_A) });
    await hubA.init();
    expect(hubA.stats().saveBuild).toBe('aaaa1111bbbb');
    const a = await login(hubA);
    const token = (a.msgs.find((x) => x.t === 'welcome') as { token: string }).token;
    await a.send({ t: 'createRoom', name: 'Family', mode: 'family' });
    const code = (a.msgs.find((x) => x.t === 'room') as { room: { code: string } }).room.code;
    await hubA.pump();
    await hubA.save();
    expect(store.m.get(verKey(code))).toBe('aaaa1111bbbb');
    const world = store.m.get('sim:' + code);
    expect(world).toBeTruthy();

    // a deploy: build B opens the same store
    const hubB = new Hub(store, { now: () => 2_000_000, random, build: buildIdFromSha(SHA_B) });
    await hubB.init();
    const b = await login(hubB, token);
    await b.send({ t: 'joinRoom', code });
    expect(store.m.get(preKey(code, 0))).toBe(world);
    await b.send({ t: 'worldCopies' });
    const listed = b.msgs.filter((x) => x.t === 'worldCopies').pop() as { copies: { from: string; to: string }[] };
    expect(listed.copies).toEqual([expect.objectContaining({ slot: 0, from: 'aaaa1111bbbb', to: 'ffff6666aaaa' })]);
    await hubB.save();

    // a restart of build B is not a deploy: no second copy
    const hubB2 = new Hub(store, { now: () => 3_000_000, random, build: buildIdFromSha(SHA_B) });
    await hubB2.init();
    const c = await login(hubB2, token);
    await c.send({ t: 'joinRoom', code });
    await c.send({ t: 'worldCopies' });
    expect((c.msgs.filter((x) => x.t === 'worldCopies').pop() as { copies: unknown[] }).copies).toHaveLength(1);
    expect(store.m.has(preKey(code, 1))).toBe(false);
  });

  it('without opts.build the hub keeps the old fallback (Node server: process.env.TF_BUILD_SHA or sv<N>)', async () => {
    const hub = new Hub(memStore(), { random, build: undefined });
    await hub.init();
    expect(String(hub.stats().saveBuild)).toMatch(process.env.TF_BUILD_SHA ? /^[0-9A-Za-z._-]{1,12}$/ : /^sv\d+$/);
  });

  it('the worker hands env.TF_BUILD_SHA to the hub and the deploy sets it (guards against a silent revert)', () => {
    const worker = fs.readFileSync('server/cf/worker.ts', 'utf8');
    expect(worker).toMatch(/new Hub\(chunkedStore\(ctx\.storage\), \{ build: buildIdFromSha\(env\.TF_BUILD_SHA\) \}\)/);
    const yml = fs.readFileSync('.github/workflows/deploy-server.yml', 'utf8');
    expect(yml).toContain('--var "TF_BUILD_SHA:${GITHUB_SHA}"');
  });
});
