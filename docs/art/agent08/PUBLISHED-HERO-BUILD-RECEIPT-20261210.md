# Agent08 — published hero build artifact and exact Git apply receipt

Main observed a8f2ac67575bf7f2151e33ee50f7d40cadf1f0b6 (doc-only coordination). Hero main source 6910cfc70a705d600db988ed568d42bd96f70f00, adapter f0e637506ed400d62dd84c05f100ca01537346af, binding c9014b01b4b832f5d565584b125bfb4f2092f312 and existing test bd3ff3317381c2a3d455e7e83e58bdf55a8f58e3 unchanged. #890 and #1062 still draft; no approved new anatomy. Existing ART owner feedback and all five review patches remain.

## Actual published artifact
Downloaded actual Pages run 48476573277, artifact 16368267821, head 6f9074d3319a8341f390755aada845f54ae3fe51. ZIP 52,147,549 bytes, SHA256 f1c256c393440050aff60ca5c7ba7da249a9a9996a5663bf5f8acd373a118454 exactly matched GitHub metadata. Extracted artifact.tar. Source maps main-CFRioSCh.js.map and fauna-yCq-Y8hr.js.map yielded four original files; computed Git object SHA-1 from exact UTF8 content:
- main.ts 6910cfc70a705d600db988ed568d42bd96f70f00
- hero-art-live.ts f0e637506ed400d62dd84c05f100ca01537346af
- hero-fullbody-binding.ts c9014b01b4b832f5d565584b125bfb4f2092f312
- horse-tack-art-binding.ts 073fe4b90ad0507bee8fb4b68e63ee27660c0857
All four match current GitHub sources. This is published baseline, not patched output.

## Actual isolated Git and Node
Git 2.47.3, Node22.16.0. Reconstructed exact patch bytes from published source/patch hunks; verified actual git hash-object against GitHub:
- props/work-order df8463728361f3a7396b0f218332b93343ef2277
- optional profile guard 58b0f76098b866f267c02a2744b11792d6120b47
In a disposable 4-file Git repo, real git apply --check/apply for both orders, node --experimental-strip-types --check on both changed TS files (4 syntax passes), real git apply -R --check/reverse in reverse order, git diff --exit-code and exact original text comparison. Both orders identical candidate main a0669e78459dbc551591236099dea4b9ca1d48e3 and adapter b323d70af33c022e68b9e70ff7302d69b4893680. No actual full dependency compile, game candidate or tsc.

## Actual attempted browser run — blocked
Local git ls-remote DNS failed; full checkout unavailable. Downloaded baseline static build made available on loopback using Python HTTP server, actual Chromium 144.0.7559.96 via Python Playwright, headless SwiftShader, 956x440, isolated context blocking external requests and service workers. Navigation to http://127.0.0.1:<ephemeral-port>/game/?jac=0 failed with net::ERR_BLOCKED_BY_ADMINISTRATOR before DOM loaded. No further attempt to bypass environment policy; no game frame, new screenshot, runtime result or device claim. Agent01/LEAD needs authorized browser/checkout host and existing private runner. Do not substitute a static asset checksum or syntax test for actual acceptance.

Suggestions #363: reuse exact artifact source provenance to establish base, apply existing patches separately only after owner review, run existing strengthened E2E on approved host, keep same integration lane and avoid further proxy reports. No runtime/main/merge/deploy/dispatch.
