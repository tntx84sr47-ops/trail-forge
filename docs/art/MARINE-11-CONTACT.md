# MARINE-11 — hero/oar contact pilot
Continues draft #858 from 11f7f32. Main observed 7681394fa3f9a3323df5476da79a6774b8b2e848. Uses actual 46-node hero rig from separate #826, commit 6772882dc57c00687331dc74a3af7aa04ada911d, blob c343cb865887a248614cc2e1e235a1938fbd779b, data/art-manifest/hero-portable-complete-body.gltf. No duplicated rig, modified hero branch, shared world state, BoatView or gameplay hook.

## Finding and correction
Original MARINE-06 oar trajectory does not fit all phases with constant proposed seat. Analytic two-bone chains solve both wrists and ankles, exact existing rest offsets, palm/sole reference offsets borrowed from mounted pilot. Reject unreachable chains rather than stretch or silently snap the root. Fixed proposed offset [-.18,+.16] m in Y/Z relative to pilot root reference; rowboat root [0,.34,.27], ferry [0,.58,-1.08]. These are local animation review coordinates, NOT authoritative passenger transforms or confirmed seat contact. Ferry has no confirmed ferryman seat. World +Z forward, hero facing +Z. Compact opt-in stroke retains pivot and 1.4 m blade/.69 m grip lever, decreases recovery lift amplitude .80 -> .40 m and sweep scale 1.10 -> .85 m. MARINE-06 unchanged; the clip and compact oar must be synchronized in any later adapter. At full effort blade tip Y approximately -.370 to +.190 m; at .25 effort it stays above water (visual preparation only, not effective propulsive stroke).

| Full effort | Original accepted / 241 | Compact accepted / 241 |
|---|---:|---:|
| rowboat | 190 | 241 |
| ferry | 185 | 241 |

Across 2 craft x 5 effort settings x 241 sampled phases, original 1999/2410, compact 2410/2410. Max analytic palm/sole reference residual 7.653e-16 m, fixed root within each sequence, original bone translations unchanged except core root; max adjacent quaternion angular step 2.666 degrees over 1/240 cycle. This does NOT prove actual skinned contact or anatomical joint limits, collision, hip/seat contact, feet clearance, clothing, finger wrapping or wrist twist. Orientation uses minimal from-to rotation, not anatomical twist constraints; hands are reference points, not full grasp. No boarding, disembarking, cargo, fishing, rigging or tool clips yet. Real animation approval requires actual skin and whole-body render, contact checks at interpolated times, elbow/shoulder limits and pose review. Do not promote merely because endpoint residual is small.

## Export and evidence
```sh
node data/art-manifest/marine11-check.mjs /tmp/pinned-hero.gltf
node data/art-manifest/marine11-export.mjs /tmp/pinned-hero.gltf /tmp/hero-marine11.gltf
```
CLI verifies exact Git blob hash and writes new file only (wx). Four optional compact clips, rowboat/ferry x .5/1 effort, 1.4 s duration, 121 key samples each, 44 channels each, appended buffer 340736 bytes. Existing four clips, mesh, skin, nodes and materials verified unchanged in memory. No generated glTF committed. Exact fetched source plus audit executed in V8 with Node assert/import adapters: 231362 numeric assertions, 2410 accepted compact poses. Export executed in V8 on actual pinned glTF; no Node CLI, Khronos, interpolation residual audit, actual skinned render, Godot or physical device test. Joint projection docs/art/marine11-contact-preview.svg uses actual solved rig coordinates for four phases, not skin mesh, not game render. Source marine11-preview.mjs. No visual approval.

## Registry intake
2026-12-09 | ART ChatGPT | MARINE-11 continued #858: actual pinned hero rig, fixed-seat analytical wrist/ankle contact, compact stroke restores 1999/2410 -> 2410/2410 sampled phase coverage, four optional append-only glTF clips, 231362 V8 assertions. HOOKS none. P0 ART/M3.3/M3.8 review anatomy, actual seat/root offset, joint limits, full skin grasp and interpolation, synchronize compact oar before any runtime hookup. P0 WORLD confirm ferryman location and passenger authority, maintain existing game state. P1 continue boarding/disembarking and work interactions only after current contact/fit review; do not alter server commands. LEAD append once, split/rebase draft, no deployment.
