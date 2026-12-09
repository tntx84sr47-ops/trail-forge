# M3t — mixed facial motion contact attribution

Additive continuation of independent #910. Reconstruct M3r selected jaw candidate from pinned M3q/M3r functions (cap 6, floor .3, three cycles, 30 passes each); unchanged source assets, no merge or runtime changes. M3r neutral-lid result from #826 is not proof for combined expressions. Nine new combinations deliberately stress asymmetrical blink and near-full jaw opening.

| Left blink | Right blink | Mouth | M3k crossings | M3r crossings | New IDs | Lid-only replay |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| .125 | .875 | .625 | 7 | 7 | 0 | 7 |
| .875 | .125 | .625 | 7 | 7 | 0 | 7 |
| .375 | .625 | .875 | 32 | 0 | 0 | 0 |
| .625 | .375 | .875 | 32 | 0 | 0 | 0 |
| .875 | .875 | .9375 | 72 | 14 | 0 | 14 |
| .9375 | .5 | .9375 | 69 | 11 | 0 | 11 |
| .5 | .9375 | .9375 | 69 | 11 | 0 | 11 |
| .25 | .75 | .96875 | 82 | 0 | 0 | 0 |
| .75 | .25 | .96875 | 85 | 3 | 0 | 3 |
| Total | | | 455 | 53 | 0 | 53 |

88.35% reduction in sampled pair occurrences, three completely clear poses, no new pair IDs. All other contact categories zero across comparisons. Every remaining detected pair recurs with the same category when mouth weight is set to zero; none recurs in isolated mouth replay. This is discrete channel attribution, not physical causal proof. Witnesses include 1517:1578, 1517:1579, 4178:4180 and right-side 5722:5784, 5722:5785, 5722:8372. Left/right pose counts need not match; investigate local topology and eyelid trajectories rather than smoothing the jaw.

Exact module bodies executed in JS isolate on pinned actual hero glTF. Node CLI, Godot import, visual/device and all-NPC tests not executed. Strict gate rejects residual contacts. No continuous time proof, adjacent-face checks or semantic lip-contact whitelist. No asset improvement is claimed for this diagnostic package.

Reproduce: node data/art-manifest/npc-contact-mixed-audit-m3t.mjs [--strict].

## Registry intake
1. P0 ART: route 53 residual occurrences to eyelid solver; retain M3r jaw improvement separately and protect lip corners.
2. P0 QA: assess independent blink phases, especially .75–.95 closure; reserve fresh combined holdout for new correction.
3. P0 ART: coordinate reviewed mouth corner and oral cavity with existing M3s mouth-topology work in #826 rather than duplicate it.
4. P1 QA: add swept/adjacent face diagnostics and native multi-angle preview before calling motion safe.
5. P0 LEAD: resolve #910 branch integration status and test native Godot on iPhone/MacBook M2 before deployment.
