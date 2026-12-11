# INPUT-06 integration candidate — exact Git tree receipt

Status: review-only; no commit/ref points at candidate tree created here. Owner approval required.

- Base main commit: `645b1fc51886aafcce7d1d76aa44d45ae0c61a7d`
- Base tree: `f64e90f46357f363d1a742695a9cd335db5d8f00`
- Candidate tree: `bcd38d80f94d92a4e225de79d884e1cda664c13d`
- Reverse tree: `f64e90f46357f363d1a742695a9cd335db5d8f00` (exact base)
- Review input head: `f6a763ba7a11c4fbbfc1884e26fc2d76f6539782`

## Immutable content pins

All entries regular files (100644). Seven original blobs independently recreated through Git database and matched their existing SHA before patching. 37 combined hunks + 3 supplemental hunks, exact unique context. 14 changed paths; recursive leaf comparison nontruncated: 6685 before, 6692 after. No other mode/content changes.

| Path | Base blob (absent = new) | Candidate blob |
|---|---|---|
| client/src/input/dispatch.ts | 67fc95be7ca38677aa15329bd8da1efe335a76f3 | c5bd7f7bcd1701fc28e307bd90495dca908372ad |
| client/src/input/controls.ts | 737dfa34983207c59d5e7c0e32a062ecd490fb4e | ea792f940045946c59602b9cd0057663d4c842b5 |
| client/src/ui/hud.ts | e40c27a20c8947a3f83abf15373b131933d3e730 | 9c82ee4ab8b96d5b95cf6e7c450ac4a1f0a227e0 |
| client/src/main.ts | 61e2a8f2164f7a7ed5f7211e44b23b53b6c21004 | b115c1e22aafdf60fc60ec1c4de9aff3f4ffbb7c |
| client/src/ui/qa-tester.ts | f55cdc8a246032bf577ca34b6c31dc2ebe57419a | e674768e236d5ef075b8526e7493f1e17f52f664 |
| client/src/combat/sling-charge.ts | e2d2e519ccfd96f79922e8e64fe26cd5db65d69d | 849b44487430a1d73d82ea3a3678cc03157cc228 |
| client/src/ui/touch-rescue.ts | e15a021016117094622d343f939029022becb741 | 5eb8fb2c3223b5d741e4cae96c762bdb60a20647 |
| tests/e2e/input06-qa-geometry.spec.ts | absent | 1ffbd678ed4eec93773b9a60d7e6ba3629f3bc65 |
| tests/e2e/input06-qa-modal-keyboard.spec.ts | absent | c31e17a70d0b676e7413c96a60d2033a1be310ed |
| tests/e2e/input06-qa-report-contract.spec.ts | absent | 6716efbeaf2558bde305f30c444f9b55947ba051 |
| tests/e2e/input06-stick-interruption.spec.ts | absent | 5ced9add5db69032fc9bad8a2f4a033cfbec81c1 |
| tests/e2e/input06-touch-cancel.spec.ts | absent | d2b02e5e92d58e8519d6e82589ced6e0e20253de |
| tests/input06-aim-cancellation.test.ts | absent | a9bb3e3440ff0269fcb6b6b4bd379500be8aa126 |
| tests/input06-device-ownership.test.ts | absent | 64d878a1094f5c685286560583512dbad763a011 |

## Reproduction and acceptance

1. LEAD/GROK/COMBAT approve design and source scope. Pin actual base. For this exact base use the candidate tree if it still exists. Unreferenced Git objects may be garbage-collected; regenerate from original blobs and the two patches if needed.
2. On a private clean checkout apply **only** AGENT06-combined-review.patch (blob c2d628119fcf586775f9c962b34f8aedbdeb3030), then AGENT06-touch-rescue-epoch-review.patch (blob 6b5d3515fc5fa7dfb257d41d2a581e1d79266864). Do not apply four earlier patches in addition. Bring seven exact regression blobs. Check final tree against candidate above for this base. If base advances, re-review conflicts and produce fresh tree receipt; do not restore unrelated files from old base.
3. Commit approved candidate privately to obtain actual full build SHA, install dependencies, then use AGENT06-run-private.sh (blob bf7df81c29c53c58b184bbf1fc864eb600e2bcea). Runner verifies combined patch only; independently check supplemental reverse context before execution:
   `git apply --reverse --check /absolute/path/AGENT06-touch-rescue-epoch-review.patch`.
   `TF_AGENT06_OWNER_APPROVED=1 bash /absolute/path/AGENT06-run-private.sh <40-char-clean-candidate-SHA> /absolute/path/AGENT06-combined-review.patch`.
4. Collect root/client tsc, actual Vitest, e2e, HUD/T29, and strict separate geometry logs. Include 44px target decision, mixed-device/reconnect, delayed/native touch interactions, charge/projectile/ammo, network, and iPhone/Mac evidence. Do not present existing 84 isolated scenarios and 21 mocked runner checks as combined acceptance.

## Limitations

Git database object creation and complete tree diff/reversal are real, not a build. No actual candidate commit/ref, branch movement, runtime edit, workflow execution, push, merge, deploy or private game run in this stage. Initial tool batch exceeded tool call limit and was retried in smaller batches. PR review list empty at inspection. Candidate can be regenerated from this receipt; unreferenced object retention is not guaranteed.


## Stage 24 — superseding integration receipt (review-only)

The original receipt above is retained for history; **use the following current pins**, not its obsolete runner/test invocation.

- Main: `645b1fc51886aafcce7d1d76aa44d45ae0c61a7d` (ref checked; tree `f64e90f46357f363d1a742695a9cd335db5d8f00`).
- INPUT-06 review source: `b60413227f294b9f0074f0b271715d64f637983d`.
- Agent01 review source: `818d263022fae901b3bd57ecc7a6b32d94b4c8bc`.
- New INPUT-06 standalone tree: `3af9080cd141aa63f3576c6071e8622b2e00f24c`; 16 changed paths relative to main, 6692 leaves. Previous INPUT tree `bcd38d80f94d92a4e225de79d884e1cda664c13d` changed only three paths below (touch-rescue already present). Reverse all 16 changes reproduced the exact main tree.
- Agent01 prior 31-path tree: `6e21ee747615584e04dadbc61b0e1524accfd07e`.
- Proposed shared 34-path review tree: `3a72b1e190bdac5dcde92190f5ff0ea41376ee2a`; 6696 leaves. Actual complete recursive diff: 13 shared paths, 12 identical, one deliberately updated INPUT-06 regression blob. Only the four paths below differ from Agent01's previous tree. Reversing all four reproduced the exact prior Agent01 tree. No unrelated paths/modes changed.

| Path | Agent01 prior blob | Shared candidate blob |
|---|---|---|
| client/src/ui/hold-make.ts | 9c0f2903e992305d3ca7833da07e8847434b3c55 | 3f4d579509513032f41bfb43fb8d12b2d9f6bf20 |
| client/src/ui/touch-rescue.ts | e15a021016117094622d343f939029022becb741 | 5eb8fb2c3223b5d741e4cae96c762bdb60a20647 |
| tests/e2e/input06-touch-cancel.spec.ts | d2b02e5e92d58e8519d6e82589ced6e0e20253de | 5b45f36f300cd83d77e99b273a44d72b3a23bff9 |
| tests/e2e/lead-hold-make.spec.ts | 6e5be475c777701f3e8efb1ec66b8cdd836674c5 | f8b8bbc7639046ed7687eb75b92c948d79c8bd83 |

The hold-Make test blob was created by exact 65-line preimage and 211-line postimage reconstruction from patch a4f088fd24699ca311b268b7e91c0eaaff356918; no fuzzy application. Existing 12 matching shared files remain untouched. This is a **proposal** for LEAD/Agent01, not a replacement for their manifest or a branch update. Review the four-file delta and policy decisions before selecting a private candidate; do not apply both combined and individual patches.

Current runner blob: `fcb02a91bd30e4642cc9566400754c5337213d8c`. After authorized private checkout/commit, dependency installation, and clean worktree:

```bash
TF_AGENT06_OWNER_APPROVED=1 bash /absolute/path/AGENT06-run-private.sh <40-char-clean-candidate-SHA> /absolute/path/AGENT06-combined-review.patch /absolute/path/AGENT06-touch-rescue-epoch-review.patch /absolute/path/AGENT06-hold-make-game-acceptance-review.patch
```

Use combined patch c2d628119fcf586775f9c962b34f8aedbdeb3030, rescue patch 6b5d3515fc5fa7dfb257d41d2a581e1d79266864, latest hold-Make acceptance patch a4f088fd24699ca311b268b7e91c0eaaff356918. Do not set owner approval without authorization. No actual shell, build, Playwright, tsc, game, network or device run at stage 24. Tree objects exist at inspection but are unreferenced and may be garbage-collected. No production commit/ref, main push, merge, workflow dispatch, or deploy. Next: LEAD/Agent01 select approved shared candidate, run actual private acceptance; fix real failures instead of expanding proxy counts. Suggestions #363: preserve reversible tree identities and use one shared candidate for meaningful testing.


## Stage 25 — rebase proposed shared candidate to current main

- Main at inspection: `3b567db8d43c1075e8ee67fa16443b9759368fbe`, tree `eaf8e773436d3c0ec0461a8153214e95fa3484f7`.
- Prior shared 34-path tree: `3a72b1e190bdac5dcde92190f5ff0ea41376ee2a`.
- New proposed shared 34-path tree: `b3adcc137017a496141fc156d62525054cb80b69`.
- Main delta since 645b1fc: 6 files, sole overlap with candidate is HUD. Existing combined patch exact blob c2d628119fcf586775f9c962b34f8aedbdeb3030: all 11 HUD hunks replayed with unique context and line count validation. Old HUD preimage replay independently reproduced previous candidate blob 9c82ee4ab8b96d5b95cf6e7c450ac4a1f0a227e0. New base HUD a76eb9796637de6d68949b3cda609ae450ceb517 → rebased 91472483903e4354a2347d700d4868b0f84bf568; reverse matched full new base bytes. Preserve new craft profession row.
- Actual complete recursive tree comparison: 6685 base / 6696 candidate leaves; exactly 34 changed paths. Relative to prior shared tree, only HUD and five current coordination/registry files differ; all 33 other candidate paths unchanged. Reversing all 34 paths returned exact new main tree eaf8e773436d3c0ec0461a8153214e95fa3484f7.
- Existing four-argument private runner and patch/test pins from stage 24 unchanged. No candidate commit/ref; objects may be garbage-collected. Agent01 must reconcile into the existing manifest, not merge this receipt branch.
- Actual current main Tests run [48475138754](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48475138754) in progress; Pages run [48475138862](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48475138862) success. Neither tests the candidate. Pages workflow exact blob b66bfeb477feaa246fca8488c67831ba311abd06 still triggers main pushes and unconditional deploy job; do not push main or dispatch release. Existing #337 remains LEAD/LIVEOPS gate.
- No actual shell, build, E2E, device run, production edit, main push, workflow dispatch or deployment performed in stage 25. Next: select approved private candidate and execute actual suite on authorized host. Suggestions #363: preserve updated craft UI during input integration and keep one shared candidate, separate baseline CI from candidate acceptance; don't keep expanding proxy tests.


## Stage 26 — preserve new live hero, execution decision

Main at inspection `6f9074d3319a8341f390755aada845f54ae3fe51` (#1064), tree `bd3dcad306282af1388a6c3e949994ebc2ad1712`. Updated shared candidate `1b5ff8d226200f2078e280c0195a855ee378ae00` supersedes stage 25 tree. Main advanced 11 paths, only main.ts overlaps. Both exact main.ts hunks from combined patch replayed and reversed; old replay reproduced b115c1e22aafdf60fc60ec1c4de9aff3f4ffbb7c, new main.ts 6910cfc70a705d600db988ed568d42bd96f70f00 → dc06a0a1d26ae3a97ac12cf84fd2c1eab4f28002. New hero-art-live import and integration preserved; no claim of animation or renderer acceptance. Full recursive comparison 6689→6700 leaves, exactly 34 candidate changes, reverse tree exact new main. All other 33 candidate paths unchanged. Existing runner and patch pins remain unchanged.

Execution blocker rechecked locally: actual git ls-remote failed DNS resolving github.com, no mounted checkout in /mnt/data. GitHub connector access remains working for object/metadata operations but not a local checkout or running build. Previous main 3b567db8 Tests48475138754 SUCCESS per coordinator receipt #181 comment7575634115 (4258 passed, 14 skipped); that is not current main or candidate acceptance. #337 still open; no production release authorized. No new test cases, no candidate commit/ref, workflow dispatch or game execution. LEAD/Agent01 need a single approved runnable commit from current tree, dependency-ready isolated host, and actual existing gate invocation. Do not set approval variable without explicit authorization. If unable to supply host, park this lane at this receipt rather than more speculative proxy counts. Suggestions #363: keep real game test as next acceptance gate; preserve new hero and craft UI, don't use main to obtain test evidence while automatic deploy remains enabled.


## Stage 27 — fixed review commit, no public test branch

Owner continued after proposal for a separate non-production test branch. Repository metadata explicitly reports public visibility; a branch in this repository would not be private. Do not create a public ref while the intended execution is closed/private. Instead created a Git commit object (not referenced by a branch) for the already-reviewed *scope*, without implying semantic approval.

- Parent/base `60996ba8dde7e38a43aded51b7fb6a4cc8ae1749` (#1065 forge art), base tree `b7afe3c8a0f77267f345f625db5713a9e0c4f884`.
- Main advanced nine paths since stage 26; zero overlap with 34 candidate paths. Exact previous candidate changes preserved, including live hero, new forge art and craft UI; no additional candidate code added.
- Candidate commit `395e8e0b2a3d38b5e7fd1f0832e5752aaec4410c`, tree `f7a09e96950662f9df8dfd3e94497dd91b9a1c2c`. Git API reread confirms exact parent and tree. Complete nontruncated comparison: 6691→6702 leaves; 34 changed paths, 0 workflow changes. Reverse all changes = exact base tree. No branch/PR ref moved to this candidate; no merge or dispatch.
- This object is in a public repository, NOT a private commit or guaranteed durable ref. It may be accessible by SHA and may be garbage-collected; fetching it by Git has not been verified. Existing receipt and blob pins allow reconstruction in an authorized isolated checkout. Existing Agent01 manifest not changed.
- Actual local git 2.47.3: git ls-remote to GitHub exit 128, could not resolve host; /mnt/data has no checkout. Connector has no workflow dispatch tool; do not rerun unrelated baseline jobs as candidate tests. No owner execution flag set, no build, tsc, Playwright, actual game, physical device, main change, or publication performed.

For LEAD/Agent01: review the fixed candidate SHA and use a dependency-ready private host. If fetching the object is not available, reconstruct tree from this receipt in private checkout, verify tree hash, then run the existing four-argument gate (stage 24). Do not keep rebasing against moving main while trying to obtain an actual test receipt; first test this fixed parent/candidate pair, then rebase only at approved integration. Suggestions #363: a pinned runnable commit identity is necessary but not sufficient; actual game result remains the next milestone.


## Stage 28 — actual combined-browser defect and corrected fixed candidate

**Do not use stage 27 candidate 395e8e0 or its old rescue patch.** Local Git access still fails DNS (actual exit 128); no full checkout. However, the exact two helper sources were reconstructed locally and verified by git hash-object: hold-make.ts 3f4d579509513032f41bfb43fb8d12b2d9f6bf20, touch-rescue.ts 5eb8fb2c3223b5d741e4cae96c762bdb60a20647. TypeScript 5.8.3 strict ES2022 CommonJS compilation passed. Actual Python Playwright with Chromium 144.0.7559.96, minimal HTML, both helpers installed concurrently, trusted CDP touch input. No game renderer or save fixture. Two actual cross-target partial release traces also confirmed nonempty CDP touchEnd identifies the released contact. 

| Scenario | Old combined helper (tap, hold, other) | Corrected helper | Expected |
|---|---|---|---|
| Second Make finger released first | 1,1,0 | 0,1,0 | 0,1,0 |
| Primary Make finger released early | 1,0,0 | 0,0,0 | 0,0,0 |
| Single tap | 1,0,0 | 1,0,0 | 1,0,0 |
| Single long hold | 0,1,0 | 0,1,0 | 0,1,0 |
| Ordinary secondary button tap | 0,0,1 | 0,0,1 | 0,0,1 |
| touchCancel | 0,0,0 | 0,0,0 | 0,0,0 |
| QA rapid open-close | 0,0,0 | 0,0,0 | 0,0,0 |

Actual observed outcomes: 5/7 old vs 7/7 corrected. The erroneous click was untrusted detail=0 from generic touch-rescue, bypassing hold-Make ownership. Narrow exclusion `if (d.el.matches('[data-make]')) return;` prevents generic delayed synthetic click on the dedicated press/release control, leaves other buttons and epoch handling unchanged. Policy to review: Make cannot use generic multi-touch rescue even if second finger elsewhere; single native tap and hold proven only in Chromium, not Safari/physical touch. Real game resource/queue and iOS behavior remain required, not claimed.

- Exact corrected touch-rescue source blob `dd464de6ed1f39f43f7b22ef1321a59408e1e001` matches local Git hash and remote created blob.
- Existing rescue patch replaced (same filename), blob `1877a1bb7363cb0a2fc9a7df531ef195a01c72f2` at a69baa9f53bc4347dcb4d1510f0171ca8d9c8a74. Full 44→62 line exact pre/postimage, includes prior epoch fix; use instead of old rescue patch, not in addition.
- Existing runner updated to require new patch hash: `92ebdfa031329ff7cb233e37ee37fc0e867c4cc4` at 908328b3d7711e240feb54a9019bd6f6f5827ba5; four-argument invocation unchanged.
- Corrected fixed commit `cd9448cab1ce726c8f8a9d1ab94419b7ed242ce6`, tree `6f33d695515138eb9417c51db3142ef963e66c5d`, same parent `60996ba8dde7e38a43aded51b7fb6a4cc8ae1749`. Complete recursive tree comparison: exactly one path changed from stage 27, still 34 candidate paths vs base. Commit parent/tree verified. No new ref or public deployment. Object is not guaranteed private/durable.

Next: LEAD/CRAFT/Agent01 review the narrow ownership policy, use existing game acceptance with updated pins; no extra test suite necessary because existing primary/secondary release game tests target this defect. No actual project tsc, full Playwright/game, CI, iOS, main/merge/dispatch/deploy. Suggestions #363: test interacting subsystems rather than isolated helpers alone; preserve generic button recovery without bypassing dedicated hold ownership.


## Stage 30 — cross-target touch rescue suppression (new observed defect)

Fixed stage28 reference remains `cd9448cab1ce726c8f8a9d1ab94419b7ed242ce6`. Local git ls-remote still fails DNS; no checkout. System Chromium 144.0.7559.96 launched through Python Playwright using /usr/bin/chromium. Exact local candidate source touch-rescue.ts verified via git hash-object `dd464de6ed1f39f43f7b22ef1321a59408e1e001`; strict ES2022 CommonJS tsc compilation of that source and proposed variant both passed. Minimal HTML, no renderer, actual CDP touch sequences; event trace recorded target, pointerId, isPrimary, and clicks' isTrusted/detail.

| Scenario (click counts A,B,Make) | Stage28 | Proposed stage30 |
|---|---|---|
| Stick held, two rapid different secondary buttons | 1,0,0 FAIL | 1,1,0 PASS |
| Single native tap A | 1,0,0 PASS | 1,0,0 PASS |
| Stick held, secondary tap B | 0,1,0 PASS | 0,1,0 PASS |
| QA open event cancels pending B | 0,0,0 PASS | 0,0,0 PASS |
| Make excluded from generic rescue | 0,0,0 PASS | 0,0,0 PASS |
| Pending B, trusted mouse click A | 1,0,0 FAIL | 1,1,0 PASS |
| Secondary movement >14px | 0,0,0 PASS | 0,0,0 PASS |
| Pending A, trusted mouse click A | 1,0,0 PASS | 1,0,0 PASS |

16 actual isolated browser scenarios, 6/8 vs 8/8. First failure trace: stick primary pointer 2; A pointer 3 down/up; B pointer 4 down/up; only A synthetic click (isTrusted=false, detail=0). Second failure: B pointer 3 down/up, trusted mouse A click; B recovery suppressed. Corrected both. No physical iPhone, Safari, actual game input/HUD or full project tsc claim.

**Proposed optional delta, not a new runtime branch or replacement for stage28 pins.** Exact corrected Git blob `e65ae633e43bb3f54662b76063e30f2f40ffdd72` created via connector and matched local hash. Starting from exact stage28 touch-rescue source:
```diff
-  let clickSeenAt = -1e9;
+  const clickSeenAt = new WeakMap<HTMLElement, number>();
...
-      if (clickSeenAt >= t0 - 5 || !el.isConnected || (el as HTMLButtonElement).disabled) return;
+      if ((clickSeenAt.get(el) ?? -1e9) >= t0 - 5 || !el.isConnected || (el as HTMLButtonElement).disabled) return;
...
-  const onClick = () => {
-    clickSeenAt = performance.now();
+  const onClick = (e: MouseEvent) => {
+    const el = (e.target as HTMLElement | null)?.closest?.(BUTTONY) as HTMLElement | null;
+    if (el) clickSeenAt.set(el, performance.now());
   };
```
Reproduction: HTML with separate 100x100 stick at (0,0) and 80x60 buttons A/B/Make at left 120/240/360, top20; touch-action:none. CDP touchStart stick (40,40,id1); touchStart stick+A(150,45,id2), touchEnd [A]; touchStart stick+B(270,45,id3), touchEnd [B]; wait220ms, touchEnd []; wait220ms. Nonempty CDP touchEnd releases named contact on tested Chromium. For mixed input, secondary B then mouse click A before 140ms. Synthetic QA open event and separate single/moved/Make/same-target controls as in table. No change to timeouts, movement or epoch. Same-target fast distinct clicks still use time-window deduplication, not solved; native delayed-click and keyboard/assistive technology behavior require real Safari/game tests. WeakMap does not retain removed buttons.

LEAD/GROK/Agent01: accept or reject this small delta in existing shared candidate after reviewing ownership. Do not silently swap stage28 runner pins; if accepted, update rescue patch + runner pins and exact candidate SHA together. Existing stage28 four-argument gate still valid for its own candidate. Suggestions #363: prefer per-target acknowledgment to global suppression, validate independent button actions under held stick and real iOS; do not start another input implementation. No runtime/main/workflow edits, new candidate commit, merge, dispatch or deploy. Actual game execution remains blocked.


## Stage 31 — independent same-target touch contacts and late-click fault injection

Stage30 head `ba8f6e706debfe113011abbe2a7ca9b3da29c393`. Actual local git ls-remote exit128 DNS; no checkout. Reconstructed exact original stage28 blob dd464de6ed1f39f43f7b22ef1321a59408e1e001 and stage30 blob e65ae633e43bb3f54662b76063e30f2f40ffdd72, verified with git hash-object. Compiled stage30 and stage31 together with actual TypeScript 5.8.3 --strict --target ES2022 --module commonjs. Both compiled successfully. Actual Python Playwright + system Chromium 144.0.7559.96, 600x200 minimal HTML, CDP touch contacts, no game renderer.

| Scenario (click counts A,B,Make) | Stage30 | Stage31 |
|---|---|---|
| Two rapid distinct touch contacts on A, held stick | 1,0,0 FAIL | 2,0,0 PASS |
| Two rapid different buttons A/B | 1,1,0 | 1,1,0 |
| Single native tap A | 1,0,0 | 1,0,0 |
| Held stick + B | 0,1,0 | 0,1,0 |
| Injected late matching touch click | 2,0,0 FAIL | 1,0,0 PASS |
| Injected early matching touch click | 1,0,0 | 1,0,0 |
| Injected late unrelated pointer ID | 2,0,0 | 2,0,0 |
| QA open cancels pending B | 0,0,0 | 0,0,0 |
| Make excluded | 0,0,0 | 0,0,0 |
| Movement >14px | 0,0,0 | 0,0,0 |
| Fresh touch after rescue | 2,0,0 | 2,0,0 |
| Keyboard Enter after rescue | 2,0,0 | 2,0,0 |

24 actual browser scenarios: baseline 10/12, proposal 12/12. Same-target loss actually observed: trusted pointerdown/up contact 3, then contact 4 on A while stick pointer2 held; only one synthetic click in stage30, two in stage31. Late-click failure is **fault injection**, not an observed native Safari event: test dispatched an untrusted PointerEvent('click', {bubbles:true,cancelable:true,pointerType:'touch',pointerId:3,detail:1}) after 210ms, producing double action baseline, one corrected. Early injected event before fallback produced one both. The late unrelated case uses pointerId+100. Real keyboard activation remained available.

**Reproduction:** minimal HTML with touch-action:none, stick 100x100 at (0,0); A/B/Make 80x60 at left120/240/360 top20. CDP touchStart stick (40,40,id1); touchStart stick+A(150,45,id2); touchEnd [A]; touchStart stick+A(150,45,id3); touchEnd [A]; wait220ms; touchEnd []; wait200ms. Pointer IDs recorded from browser pointerup trace, not assumed to equal CDP IDs. Each scenario fresh page. For early/late injection use last A pointerup ID; wait210ms before late injection. For movement use touchMove to (190,45,id2). For fresh after rescue, wait210ms then tap contact id3. For keyboard wait210ms, focus A and press Enter. Count click handlers independently.

Exact proposed stage31 Git blob `11c82e80c535a329148147778d82ed9ad91f9463` matches local git hash-object and remote created blob. Durable delta against exact stage30 source:

```diff
@@ -8,9 +8,11 @@
 export function installTouchRescue(doc: Document = document): () => void {
   const down = new Map<number, { x: number; y: number; t: number; el: HTMLElement | null; multi: boolean }>();
   const clickSeenAt = new WeakMap<HTMLElement, number>();
+  const pending = new Map<number, { el: HTMLElement; acknowledged: boolean; rescued: boolean }>();
+  let rescueDepth = 0;
   let inputEpoch = 0;
   // Ownership can change and return before the delayed rescue callback runs.
-  const cancelPending = () => { inputEpoch++; down.clear(); };
+  const cancelPending = () => { inputEpoch++; down.clear(); pending.clear(); };
   const onVisibility = () => { if (doc.hidden) cancelPending(); };
   const view = doc.defaultView;
   view?.addEventListener('tf-qa-input-open', cancelPending);
@@ -19,6 +21,7 @@
   doc.addEventListener('visibilitychange', onVisibility);
   const onDown = (e: PointerEvent) => {
     if (e.pointerType !== 'touch') return;
+    pending.delete(e.pointerId); // a new press must never inherit an old click tombstone
     const el = (e.target as HTMLElement | null)?.closest?.(BUTTONY) as HTMLElement | null;
     down.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, el, multi: down.size > 0 });
   };
@@ -34,16 +37,41 @@
     const el = d.el;
     const t0 = performance.now();
     const epoch = inputEpoch;
+    const id = e.pointerId;
+    const record = { el, acknowledged: false, rescued: false };
+    pending.set(id, record);
     setTimeout(() => {
-      if (epoch !== inputEpoch) return;
-      if ((clickSeenAt.get(el) ?? -1e9) >= t0 - 5 || !el.isConnected || (el as HTMLButtonElement).disabled) return;
-      el.click();
+      if (epoch !== inputEpoch || pending.get(id) !== record) return;
+      if (record.acknowledged || (clickSeenAt.get(el) ?? -1e9) >= t0 - 5 || !el.isConnected || (el as HTMLButtonElement).disabled) {
+        pending.delete(id);
+        return;
+      }
+      record.rescued = true;
+      rescueDepth++;
+      try { el.click(); } finally { rescueDepth--; }
+      // Bound late native-click deduplication to this particular touch identity.
+      setTimeout(() => { if (pending.get(id) === record) pending.delete(id); }, 500);
     }, 140);
   };
   const onCancel = (e: PointerEvent) => void down.delete(e.pointerId);
   const onClick = (e: MouseEvent) => {
+    if (rescueDepth) return; // our own fallback must not acknowledge a different contact
     const el = (e.target as HTMLElement | null)?.closest?.(BUTTONY) as HTMLElement | null;
-    if (el) clickSeenAt.set(el, performance.now());
+    if (!el) return;
+    const pointer = e as PointerEvent;
+    if (pointer.pointerType === 'touch' && pointer.pointerId >= 0) {
+      const record = pending.get(pointer.pointerId);
+      if (record?.el === el) {
+        if (record.rescued) {
+          e.preventDefault();
+          e.stopImmediatePropagation();
+        }
+        record.acknowledged = true;
+      }
+      return;
+    }
+    // Legacy MouseEvent clicks without contact identity retain target-level fallback.
+    clickSeenAt.set(el, performance.now());
   };
   doc.addEventListener('pointerdown', onDown, true);
   doc.addEventListener('pointerup', onUp, true);
   doc.addEventListener('pointercancel', onCancel, true);
```

Limitations: 500ms post-rescue identity retention is a provisional policy, not iOS measurement. Legacy MouseEvent without pointer identity still uses stage30 target time fallback. Pointer ID reuse before fallback, late event after epoch reset or retention expiry, and capture listener ordering are not resolved/verified; no claim of global exactly-once game commands. No full project tsc, real Safari, physical iPhone, game or CI. LEAD/GROK/Agent01: review optional stage30+31 delta together; do not change stage28 candidate/runner pins silently. Suggestions #363: preserve independent contact identity and accessibility; test real native click identity and lifecycle races before integrating. Existing stage28 candidate cd9448c remains pinned; no new candidate ref/main/merge/workflow/deploy changes. Next verify epoch and reused identity cases, then actual game acceptance instead of treating isolated results as production readiness.
