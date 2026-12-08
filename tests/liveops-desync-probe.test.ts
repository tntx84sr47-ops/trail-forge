import { describe, it, expect } from 'vitest';
import { Hub, type Store } from '../server/world/hub.ts';
import { DesyncWatch, driftKeys, type ProbeMsg } from '../client/src/net/desync.ts';
import { applyWireInPlace, type Any, type WireFrame } from '../client/src/net/replica.ts';

function memStore(): Store {
  const m = new Map<string, string>();
  return { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v) };
}
let clock = 9_000_000;
const rnd = (() => { let s = 4242; return (n: number) => Uint8Array.from({ length: n }, () => (s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16 & 255); })();
const run = async (hub: Hub, ms: number) => { for (let t = 0; t < ms; t += 50) { clock += 50; await hub.pump(); } };

/** A phone: a live replica fed like tf-client feeds it, plus the desync watch. `dropFrame` loses one frame on the way. */
function phone(hub: Hub, opts: { dropFrameAt?: number } = {}) {
  const w = new DesyncWatch(true);
  const ph = { base: null as Any, w, frames: 0, probes: 0, send: (_o: unknown): Promise<void> | undefined => undefined };
  const h = hub.accept({
    send: (d) => {
      const m = JSON.parse(d);
      if (m.t === 'snap') { ph.base = m.state; w.snap(ph.base, Number(m.tick) || 0); }
      else if (m.t === 'frame' && ph.base) {
        ph.frames++;
        if (ph.frames === opts.dropFrameAt) { w.frame(m as WireFrame); return; } // the shadow got it, the live one did not (wire fault simulated below instead)
        ph.base = applyWireInPlace(ph.base, m as WireFrame);
        w.frame(m as WireFrame);
      } else if (m.t === 'probe') { ph.probes++; w.probe(m as ProbeMsg, ph.base); }
    },
    close: () => {},
  });
  ph.send = (o: unknown) => h.message(JSON.stringify(o));
  return ph;
}

async function room(probeEvery: number) {
  const hub = new Hub(memStore(), { now: () => clock, random: rnd });
  await hub.init();
  if (probeEvery) hub.setProbe(probeEvery);
  const dad = phone(hub);
  await dad.send({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero' });
  await dad.send({ t: 'createRoom', name: 'Family', mode: 'family' });
  return { hub, dad };
}

describe('LIVEOPS S-2388d1c: K2 desync probe', () => {
  it('off by default: a hub without setProbe sends no probe (live players unchanged)', async () => {
    const { hub, dad } = await room(0);
    await run(hub, 2000);
    expect(dad.frames).toBeGreaterThan(5);
    expect(dad.probes).toBe(0);
  });

  it('on: every 4th frame; two phones playing stay bit-identical on the wire', async () => {
    const { hub, dad } = await room(4);
    const kid = phone(hub);
    await kid.send({ t: 'hello', v: 2, name: 'Jac', profile: 'child', char: 'jacqueline' });
    const code = Object.keys((hub as unknown as { rooms: Record<string, unknown> }).rooms)[0]!;
    await kid.send({ t: 'joinRoom', code });
    for (let i = 0; i < 6; i++) {
      await kid.send({ t: 'cmd', seq: i + 1, c: { type: 'move', x: i % 2 ? 1 : -1, z: 0.5 } });
      await dad.send({ t: 'cmd', seq: i + 1, c: { type: 'move', x: 0, z: 1 } });
      await run(hub, 700);
    }
    for (const p of [dad, kid]) {
      expect(p.probes).toBeGreaterThanOrEqual(3); // after every 4th frame tick that had a frame for this viewer
      expect(p.probes).toBeLessThanOrEqual(Math.ceil(p.frames / 2));
      expect(p.w.stats.wireBad).toBe(0);
      expect(p.w.stats.wireOk).toBeGreaterThan(0);
      expect(p.w.stats.drift).toEqual({}); // nothing touched the live replica here
    }
    expect(kid.w.stats.wireOk + kid.w.stats.skipped).toBe(kid.w.stats.probes);
  });

  it('a lost frame is caught on the wire with the tick and the last commands', async () => {
    const { hub } = await room(4);
    const kid = phone(hub);
    await kid.send({ t: 'hello', v: 2, name: 'Jac', profile: 'child', char: 'jacqueline' });
    const code = Object.keys((hub as unknown as { rooms: Record<string, unknown> }).rooms)[0]!;
    // break the shadow's wire on purpose: skip one frame for the shadow only
    const w = kid.w as unknown as { frame: (f: WireFrame) => void };
    const orig = w.frame.bind(kid.w);
    let n = 0;
    w.frame = (f) => { n++; if (n !== 3) orig(f); };
    await kid.send({ t: 'joinRoom', code });
    for (let i = 0; i < 4; i++) { await kid.send({ t: 'cmd', seq: i + 1, c: { type: 'move', x: 1, z: 0 } }); await run(hub, 600); }
    expect(kid.w.stats.wireBad).toBeGreaterThan(0);
    expect(kid.w.stats.firstBad?.cmds?.some((c) => c.type === 'move')).toBe(true);
  });

  it('client-side writes into the live replica are named per key, the wire stays OK', async () => {
    const { hub, dad } = await room(4);
    await run(hub, 600);
    (dad.base as Any).weather = { kind: 'local-only' }; // the game wrote into a linked server object
    await run(hub, 1200);
    expect(dad.w.stats.wireBad).toBe(0);
    expect(Object.keys(dad.w.stats.drift)).toContain('weather');
  });

  it('driftKeys: missing on one side counts, equal subtrees do not', () => {
    expect(driftKeys({ a: { x: 1 }, b: 2 }, { a: { x: 1 }, b: 3, c: 1 })).toEqual(['b', 'c']);
    expect(driftKeys({}, {})).toEqual([]);
  });

  it('off on the client: probes are ignored, nothing is copied', () => {
    const w = new DesyncWatch(false);
    w.snap({ a: 1 }, 1);
    w.probe({ tick: 1, hash: 'x' }, { a: 1 });
    expect(w.stats.probes).toBe(0);
  });
});
