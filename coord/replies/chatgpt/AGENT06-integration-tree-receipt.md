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
