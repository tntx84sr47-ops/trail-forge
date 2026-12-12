# Agent 05 SAVE-REJOIN — P0 checkpoint 2026-12-09 ET

Base: 59eb985af04fd587bddc0b81c94599f779f648b7. Assignment: ce3069ecc26a69ed4115f9cb3556f96c31eb08bf/coord/next-agents-20261209/05.md. REAL-1 #181; T-41 #928 already integrated. LEAD/LIVEOPS retain runtime ownership; no approval implied. Only isolated acceptance fixtures/receipt in this branch.

## SHA-linked evidence
- d3393cbafc10a1d3c42f78c251605ab9d06feed9 — AGENT05-PREMIGRATION-FAULTS.mjs: 6/9 cases pass, 3 fail. Actual PreMigrate source blob 94112c54a375e7df220ffa2b4a960cd2303a3722, TS syntax erased, V8 synthetic Store. Failed writes #3(info) and #4(stamp) followed by retry duplicate W2 and lose W1; same-clock repeated restore overwrites first undo. Invalid slots and restore write faults #1/2 followed by retry pass. Suggest LEAD make copy rotation retry-safe and undo immutable/idempotent.
- a5326d2445d0de7a03dc0809304d17a7c2f227b5 — AGENT05-SHARED-PREKEYS.mjs: 1/3 pass, 2 fail. Actual PreMigrate and keepPreMigration body (room-daily.ts aec5f2a1f50ad0f3d18838e3a780d1ca2d46fdce); synthetic sim.save. New-build copy not duplicated. Same-build normalization rotates W1/W0 but info still lists slot0 as old W0; next build labels W1 as W0. Actual Hub.sim calls both in that order (source only). Suggest single ownership of shared ring metadata/provenance and compatibility review of existing keys, no third persistence layer.
- 774ce58f5a0e5f85204f52d49a5d27629ee49eba — AGENT05-HUB-RESTORE.mjs: four actual Hub API fixtures authored, NOT executed on real Hub. Separately executed actual restoreWorld case body + save() body (TS non-null syntax erased) from hub.ts blob 1d597a372993ca98438821aa3e3e911c48b3c33d with mocked room, sim, Store, watchers and pin check; actual PreMigrate. 1/4 isolated cases pass (guest denied; disk/dirty preserved); 3 fail: missing slot returns no_copy but dirty marker removed, immediate save retains W2-disk not W3-live; malformed slot is written to sim and worldRestored emitted; valid restore retains only W2-disk in undo, not pending W3-live. These are isolated source-path results, not actual Hub or live data; later pump can re-mark dirty, so missing-slot result is a crash-window risk, not proof permanent loss. Suggest LEAD validate candidate before detaching live sim, leave dirty state unchanged on refusal, and persist latest live snapshot in undo before discarding it; inspect concurrent autosave interaction before applying any patch.

Total: 8/16 isolated case outcomes pass, 8 fail (not eight independent defects). No Vitest, full TypeScript, build, real Hub, browser, native, device or deployment run. No family save accessed. No production code or registry changed.

## Resume / runner
From the root of a checkout of this branch, with existing locked dependencies installed and a private execution environment, use existing esbuild (already used by build:server) to bundle an ephemeral entry importing the three fixture exports and actual PreMigrate, keepPreMigration and Hub. Example below is proposed, not executed here. Keep generated outputs untracked and remove after run.
```sh
mkdir -p .qa05-tmp
cat > .qa05-tmp/entry.mjs <<'EOF'
import {PreMigrate,preKey} from '../server/world/room-premigrate.ts';
import {keepPreMigration} from '../server/world/room-daily.ts';
import {Hub} from '../server/world/hub.ts';
import {runPreMigrationFaults} from '../coord/replies/chatgpt/AGENT05-PREMIGRATION-FAULTS.mjs';
import {runSharedPreKeys} from '../coord/replies/chatgpt/AGENT05-SHARED-PREKEYS.mjs';
import {runHubRestoreCases} from '../coord/replies/chatgpt/AGENT05-HUB-RESTORE.mjs';
const rows=[...await runPreMigrationFaults(PreMigrate),...await runSharedPreKeys(PreMigrate,keepPreMigration),...await runHubRestoreCases(Hub,preKey)];
console.log(JSON.stringify(rows,null,2));
if(rows.some(x=>!x.pass))process.exitCode=1;
EOF
npx esbuild .qa05-tmp/entry.mjs --bundle --platform=node --format=esm --packages=external --outfile=.qa05-tmp/run.mjs
node .qa05-tmp/run.mjs
# Inspect output and exit code before cleaning generated files.
rm -f .qa05-tmp/entry.mjs .qa05-tmp/run.mjs
rmdir .qa05-tmp
```
Existing baseline suites to run separately: npx vitest run tests/lead-save-safe-1.test.ts tests/lead-save-safe-restore.test.ts tests/b1-room-backup.test.ts tests/b1-room-restart.test.ts tests/k2-saves.test.ts tests/items-i10.test.ts tests/lead-start-capital.test.ts tests/lead-economy-parity.test.ts. Existing expected failures are not to be skipped. Merge independent regressions into existing suites only after owner review and correction. Then two-client private browser rejoin, exact resource ledger and old fixtures; no public deploy.

Owner questions pending: LEAD/LIVEOPS acknowledge scope, select owner for T-41 fault fix; 04/07/ITEMS confirm actual new-origin zero coin path separately from existing legacy grants. Deploy owner TF_BUILD_SHA remains pending; don't edit workflows. Rollback: branch-only tests can be dropped without production effect. Next: real runner reproduction before minimal patch, cross-client transaction/rejoin tests, hand verified pins to 04. Suggestions: prioritize keeping one immutable safe copy over more slots; use exact byte comparisons before relying on UI timestamps; real private build over further synthetic diagnostics.
