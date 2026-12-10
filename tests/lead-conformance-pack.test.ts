/* LEAD conformance pack (APPLE-FIRST): the recorded economy sessions are stored in docs/conformance/ so any other
   client or a native port can replay the same bytes. This test replays the files from disk, so a logic change that
   alters the economy fails here until the pack is regenerated on purpose:  UPDATE_CONFORMANCE=1 npx vitest run tests/lead-conformance-pack.test.ts */
import { describe, it, expect } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { RoomSim, type RoomLog } from '../server/world/room-sim.ts';
import { scriptedEconomy } from './economy-parity.ts';

const DIR = new URL('../docs/conformance/', import.meta.url);
const file = (i: number) => new URL(`economy-session-${i}.json`, DIR);

if (process.env.UPDATE_CONFORMANCE) {
  mkdirSync(DIR, { recursive: true });
  for (const i of [0, 1, 2]) {
    const log = scriptedEconomy(i);
    const out = RoomSim.replay(log);
    writeFileSync(file(i), JSON.stringify({ format: 'trail-frontier-roomlog-1', session: i, finalHash: out.hash, log }) + '\n');
  }
}

describe('conformance pack', () => {
  it.each([0, 1, 2])('economy-session-%i.json replays from disk to the pinned final hash', (i) => {
    expect(existsSync(file(i))).toBe(true);
    const pack = JSON.parse(readFileSync(file(i), 'utf8')) as { format: string; finalHash: string; log: RoomLog };
    expect(pack.format).toBe('trail-frontier-roomlog-1');
    const out = RoomSim.replay(pack.log);
    const how = 'The recorded economy sessions no longer replay to their pinned hashes: some game logic that changes the world state landed. If the change is intended, regenerate the pack ON THE LATEST MAIN and commit it: UPDATE_CONFORMANCE=1 npx vitest run tests/lead-conformance-pack.test.ts (never keep sim state in module-level tables: it does not survive a restore).';
    expect(out.ok, how).toBe(true);
    expect(out.hash, how).toBe(pack.finalHash);
  });
});
