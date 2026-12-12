/* LIVEOPS W2-05 SAVE-SERVER-ACCEPT: ChatGPT Agent05's acceptance cases (PR #1036, copied verbatim into tests/qa05/) run on the
   REAL Hub / RoomSim / PreMigrate / save code, in memory (no live data). Before the W2-05 stage-1 fixes these groups were
   12 of these 21 rows green (22 of 37 in the full runner, docs/liveops/W2-05-SAVE-ACCEPT.md); every row must pass now:
   - restore of a world copy: a missing or damaged copy is refused BEFORE the live world is detached; pending progress is kept;
   - starting capital is not granted a second time when a solo world made with «New game» is reloaded;
   - sequential undo: repeated / alternating restores never overwrite an earlier undo copy (same clock tick);
   - acknowledged-sale replay across a reconnect and two-client rejoin keep the ledger;
   - stage 2: pre-update copies survive a failed write / a real SIGKILL at every store step; both slot writers keep the menu right. */
import { describe, it, expect } from 'vitest';
import { Hub } from '../server/world/hub.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { PreMigrate, preKey } from '../server/world/room-premigrate.ts';
import { keepPreMigration } from '../server/world/room-daily.ts';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import { createGame } from '../shared/index.ts';
import { serializeState, deserializeSave, applySaveBlob } from '../shared/save.ts';
import { fairPrice } from '../shared/shops.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { MEMBERS, phaseA, at, economyPrint } from './economy-parity.ts';
// @ts-expect-error plain .mjs fixtures without types
import { runHubRestoreCases } from './qa05/AGENT05-HUB-RESTORE.mjs';
// @ts-expect-error plain .mjs fixtures without types
import { runRestoreUndoCases } from './qa05/AGENT05-RESTORE-UNDO-CANDIDATE.mjs';
// @ts-expect-error plain .mjs fixtures without types
import { runActualCapitalRoundtrip, runAckLostReconnect } from './qa05/AGENT05-CAPITAL-AND-ACK-RECONNECT.mjs';
// @ts-expect-error plain .mjs fixtures without types
import { runHubTwoClientRejoin } from './qa05/AGENT05-HUB-TWO-CLIENT-REJOIN.mjs';
// @ts-expect-error plain .mjs fixtures without types
import { runPreMigrationFaults } from './qa05/AGENT05-PREMIGRATION-FAULTS.mjs';
// @ts-expect-error plain .mjs fixtures without types
import { runSharedPreKeys } from './qa05/AGENT05-SHARED-PREKEYS.mjs';
// @ts-expect-error plain .mjs fixtures without types
import { runRotationEdgeCases } from './qa05/AGENT05-ROTATION-RECOVERY-CANDIDATE.mjs';

type Row = { name?: string; scenario?: string; pass: boolean };
const allPass = (rows: Row[], n: number) => {
  expect(rows).toHaveLength(n);
  expect(rows.filter((r) => !r.pass).map((r) => JSON.stringify(r))).toEqual([]);
};

describe('W2-05 save/restore acceptance (Agent05 #1036 cases on the real server code)', () => {
  it('Hub restore of a world copy: refuse missing/damaged copies before detaching, keep pending progress, guest denied', async () => {
    allPass(await runHubRestoreCases(Hub, preKey), 4);
  });
  it('sequential undo of PreMigrate.restore (7 scenarios)', async () => {
    allPass(await runRestoreUndoCases(PreMigrate), 7);
  });
  it('starting capital survives «New game» + reload once, not twice (worlds v1 and v2)', () => {
    allPass(runActualCapitalRoundtrip({ createGame, serializeState, deserializeSave, applySaveBlob }), 4);
  });
  it('an acknowledged sale replayed after a reconnect is applied once', () => {
    allPass(runAckLostReconnect({ RoomSim, MEMBERS, phaseA, at, fairPrice, economyPrint, ledger, ledgerDiff }), 2);
  });
  it('two clients over the Hub wire: drop + rejoin keeps the ledger', async () => {
    allPass(await runHubTwoClientRejoin(Hub, ledger, ledgerDiff), 4);
  });
  // ==== stage 2: crash-safe slot rotation (pending record) and the shared slots of the two writers ====
  it('pre-migration copy survives a failed store write at every step of beforeOpen (9 cases)', async () => {
    allPass(await runPreMigrationFaults(PreMigrate), 9);
  });
  it('PreMigrate and keepPreMigration share the slots without mislabelled menu records (3 cases)', async () => {
    allPass(await runSharedPreKeys(PreMigrate, keepPreMigration), 3);
  });
  it('rotation edge cases: interrupted build, then a different build (4 cases)', async () => {
    allPass(await runRotationEdgeCases(PreMigrate), 4);
  });
  it('REAL process kills (SIGKILL before/after each store write) on the Node file store: every case recovers on the next open', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w205-crash-'));
    try {
      const src = fs.readFileSync('server/world/room-premigrate.ts', 'utf8').replace("import { SAVE_VERSION } from '../../shared/save.ts';", 'const SAVE_VERSION = 4;');
      const js = stripTypeScriptTypes(src, { mode: 'transform' } as unknown as { mode: 'strip' }); // the installed @types/node knows only 'strip'
      for (const m of ['baseline', 'candidate']) fs.writeFileSync(path.join(tmp, m + '.mjs'), js); // both = the module on this branch
      fs.copyFileSync('tests/qa05/AGENT05-NODE-CRASH-RUNNER.mjs', path.join(tmp, 'runner.mjs'));
      const r = spawnSync(process.execPath, ['--no-warnings', path.join(tmp, 'runner.mjs')], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
      expect(r.status).toBe(0);
      const rows = (JSON.parse(r.stdout) as { rows: { pass: boolean; checks: { killed: boolean } }[] }).rows;
      expect(rows).toHaveLength(40);
      expect(rows.every((x) => x.checks.killed)).toBe(true);
      expect(rows.filter((x) => !x.pass).map((x) => JSON.stringify(x).slice(0, 300))).toEqual([]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }, 120_000);
});
