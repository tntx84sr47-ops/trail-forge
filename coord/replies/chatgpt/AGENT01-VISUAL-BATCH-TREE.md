# V1–V4 candidate-tree receipt — Agent01

Status: **STAGED_UNREFERENCED_TREE / NOT APPROVED / NOT GAME-TESTED**.

Actual GitHub Git database objects created in this turn, not a simulated tree hash. Started from the exact current base tree; constructed sky (3 PRs, 4 source hunks) and retry blobs by unique-context replacements with exact text reversal. Reused original candidate rock and NPC/test blobs. Created four successive trees with only each group's paths; fetched complete base and final recursive trees, checked all non-tree entries (not truncated), exact path/blob/mode diff; created reverse tree restoring all seven original blobs and deleting only the three new files. Exact root tree SHA restored. No commit or ref points to candidate created by this action, no product branch or workflow change. An unreferenced object can be garbage collected; recreate from the pinned source steps instead of depending on its retention.

```json
{
  "baseCommit": "b903efc6881042032a19db774103d8d63c796348",
  "baseTree": "5c15da4d03283b369a7b4333866e852c6b97e169",
  "candidateTree": "b76c1f9437cc339cb4166d4bdba414f231ad9082",
  "groups": [
    [
      "V1",
      "11d90f1f19bce5d9cde8f914a9f176d024763e50"
    ],
    [
      "V2",
      "92e51a28085c0a237820f9187ada4e01dcb8699e"
    ],
    [
      "V3",
      "183ff41c68f13881526d88bc32f579133b4f7980"
    ],
    [
      "V4",
      "b76c1f9437cc339cb4166d4bdba414f231ad9082"
    ]
  ],
  "files": [
    [
      "client/src/render/sky.ts",
      "f7eb27bf9d1c2ac9dc6b7b913d1ebda2e77248cf",
      "a9b60a30c2bc1e5b25aea00d56543dc2289b3e2a"
    ],
    [
      "client/src/render/models.ts",
      "a91f20780d019b32fe944c555e93ffee771be2ce",
      "8cb28fe3cb2b55e31f2f77afc615d3141c3d76d6"
    ],
    [
      "client/public/assets/rocks/rock_a.glb",
      "7c65790c051f469d70df2857251572e36ee1a6ee",
      "d1db81e829d29c3e724567558acaa67b55d93b38"
    ],
    [
      "client/public/assets/rocks/rock_b.glb",
      "09282508be76228485c62f428ae1bbaa4616ae6e",
      "16ba520b89ab64e5cfbe5cd95c56bed03f5edc37"
    ],
    [
      "client/public/assets/rocks/rock_c.glb",
      "486f5c937e21df6f136478da04312aaa556ea7ca",
      "bccbdb3959446bf6cd37a169568da19736c37a44"
    ],
    [
      "client/src/mobs/npc-view.ts",
      "1486ce4cfb8c8ed4faa26d7c96121eb45988202c",
      "bb802d688daa0bcb93c6265b30e10011211b38ee"
    ],
    [
      "client/src/story/bake.ts",
      "23de50ee384df9924283dae291a1ec38f86da5ef",
      "4740f56d03dd2517d211ecf3251d851dacb52f02"
    ],
    [
      "client/src/mobs/story-npc-visibility.ts",
      null,
      "aeb2878c7a6e93b17fbd1da1b1f4a0401ba65ca2"
    ],
    [
      "tests/real1-baked-story-npc.test.ts",
      null,
      "81316f333847d11ee8510c88efd5f254f5c1ff32"
    ],
    [
      "tests/real1-story-npc-visibility.test.ts",
      null,
      "53dff5320ce56ec58567bf82bf8e40559d7d1272"
    ]
  ],
  "baseLeaves": 6682,
  "candidateLeaves": 6685,
  "changed": 10,
  "rollbackTree": "5c15da4d03283b369a7b4333866e852c6b97e169",
  "exactRollback": true,
  "commitCreated": false,
  "refCreated": false,
  "gameExecuted": false,
  "ownerApprovalObserved": false
}
```

## Review and acceptance
- V1 excludes shadow #1033. Existing M37 private sky route; visual consistency at matched camera elevation and time.
- V2 actual GLB first-request fault and settled scene test in #1039. Owner runner expects baseline and candidate as separate runs; do not execute it against an already patched candidate because it requires original source pin.
- V3 locked T-45 gate, actual rock scene; do not regenerate baseline or accept validator warnings silently.
- V4 actual source exports animationGround/setAnimationGround, createHeroAdult/disposeRig, npcProfile present on base. Current story-world calls bakeNpc and falls back to live rigs. Existing two tests from #1016 included. Baked test has skipIf(!threeOk), require installed client Three and no skipped intended tests. Current NPC costume/visual changes must be checked in real scene; no separate system. 
- LEAD approve individually, use updated AGENT01-BATCH-QUEUE.json and preflight to recreate exact tree on authorized local checkout. First execute independent candidate checks, then combined private build using existing tests and no owner saves. Do not apply shadow, input, save or other unrelated patches to this visual tree. If a group fails remove that group and recreate, record exact tree/build SHA. Only owner can approve and merge. Hardware batch/release rule #1046 applies.
- Main b903efc push Tests 48466961414 pending and Pages 48466961371 in progress at inspection. Those are base runs, not candidate evidence. Existing local full checkout remains unavailable. No actual git CLI apply, full build, type check, Vitest, GLTFLoader, browser, render or device tests of this tree.
- Updated queue consumes #1032 combined patch c2d62811 exactly once (37/37 contexts, same result as earlier 41/41 sequence, reverse verified), no stack both. #1036 updated head same premigrate patch. Separate I1–I4 queue; not part of V1–V4.
- Suggestions #363: preserve exact tree receipts and one owner-selected batch; private evidence before any release, no blanket draft merge.
