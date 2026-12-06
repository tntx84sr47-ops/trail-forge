# GX3 — First hour playable route

**Branch:** `cursor/gx3-first-hour-d20c`  
**Base:** GX2 tip `864e8c0b`  
**Owner ask:** fresh profile → world entry → onboarding → move/aim → gather → pickup → craft → shelter → first quest → village → trade → combat/capture → first reward → save/reload. Family + adult, RU/EN, resume. No `__tf` as the action under test. Enjoyable flow over test counts.

## Checkpoint map (target order)

| # | Checkpoint | Discoverability | How the player acts | Owned / blocker |
|---|------------|-----------------|---------------------|-----------------|
| C0 | Title / who is playing | `#st-new`, presets, `#wd-offline` | Real taps on start screens (`?title=1`) | S1 (Grok/Lead) |
| C1 | World entry (offline Family) | HUD + tutorial | Offline new world | OK |
| C2 | Tutorial stick → look → action → bag | `#tutorial`, `#tutSkip` | Stick drag, look swipe, Action orb, bag | HUD |
| C3 | First craft goal pinned | Thought cloud + world resource pin | Soft-pin campfire on tutorial dismiss; first goal-tap pins campfire (not tent) | **GX3 fix** |
| C4 | Move + aim | Stick / look pad | Real touches | OK |
| C5 | Gather wood/stone | `#gatherBar`, `#worldPrompt`, axe on hotbar | Stand near tree, hold Action | OK (axe in starter hotbar) |
| C6 | Pickup ground drop | World prompt / Action | Tap when drop near | Shared drop rules |
| C7 | Craft / place campfire | `[data-act="craft"]`, craft sheet | Open craft by HUD tap, place when wood≥3 stone≥2 | OK |
| C8 | Shelter (tent) | Progression after campfire | Same craft/build path | Homestead |
| C9 | First story beat (lantern) | `#storyPrompt` / `#storyCard` | Walk to lantern, tap prompt, read card | O1 |
| C10 | Village talk / quest | Talk prompt, dialog quests tab | Real taps | Living world |
| C11 | Trade tab open | Dialog trade | Real taps | E1 (no fake prices) |
| C12 | Capture / calm (Family) | Aim + Fire with blowpipe | Real CDP two-finger / Fire | COMBAT Family-safe |
| C13 | First meaningful reward | Journal / toast / album | After story or quest pay | Q1 / O1 |
| C14 | Save / resume | Autosave IDB + title Continue | Reload + `#st-continue` or direct boot | S1 + save |

## Dead ends found (this package)

| Issue | Severity | Status |
|-------|----------|--------|
| First `cycleCraftGoal` from `null` skipped campfire → pinned tent | P0 discoverability | **FIXED** — null cycle pins `defaultGoalId` (campfire) |
| Tutorial Skip/complete left `craftGoalId` null → no wood/stone world markers | P0 discoverability | **FIXED** — dismiss pins campfire |
| Minimap tap `pointer-events:none` (village map path) | Known | BLOCKED on style/hud Lead (G42) — not in first-hour critical path if quest pin exists |
| Online hub / Pages deploy of GX1 | Release | BLOCKED on owner/Lead merge (GX1) |
| Native iPhone | Owner gate | BLOCKED |

## Accessibility / Family / locale

- Touch targets: tutorial Skip, Action orb, bag/craft, story prompt ≥ 44 px (covered by H3 / O1 / G32).
- Family: Hardcore mode disabled for child profiles on new-world screen; capture stays calm-only.
- Adult: full new-world options including Hardcore + PIN.
- RU/EN: start screens (G32), tutorial i18n keys `tutorial.*` / `tutorial.c*`, story cards (O1 QA15).
- Resume: offline autosave + title Continue when a world/save exists.

## Evidence

| Artifact | Role |
|----------|------|
| `scripts/gx3-first-hour-route.mjs` | Reproducible CDP route (setup may read `__tf`; actions are real taps) |
| `tests/gx3-first-hour-route.test.ts` | Contract: checkpoints, pin fix, docs, selectors |
| `/opt/cursor/artifacts/gx3-*.png` | Route screenshots when the script is run against a live client |
| `/opt/cursor/artifacts/gx3-route.json` | PASS/FAIL/BLOCKED per checkpoint |

## How to run the route

```bash
cd client && npm run dev -- --host 127.0.0.1 --port 3947
# other terminal:
TF_APP=http://127.0.0.1:3947/ node scripts/gx3-first-hour-route.mjs
```

## Latest route (EN + RU @ 956×440)

See `docs/qa/gx3-route.json` (copied from `/opt/cursor/artifacts/gx3-route.json`).

| Checkpoint | EN | RU |
|------------|----|----|
| C0 entry | PASS | PASS |
| C2 tutorial | PASS | PASS |
| C3 campfire pin | PASS | PASS |
| C5 gather pile | PASS | PASS |
| C6 pickup | PASS | PASS |
| C7 craft open | PASS | PASS |
| C7b place campfire | BLOCKED (build-aim / GX4) | BLOCKED |
| C9 story lantern | PASS | PASS |
| C10 village Talk | PASS | PASS |
| C11 trade tab | PASS | PASS |
| C12 capture HUD | PASS | PASS |
| C14 autosave | PASS | PASS |

| C0 family child Hardcore locked | PASS |
| C3 family child campfire pin | PASS |
| C14 title Continue resume | PASS |
| C12 live capture calm | PASS |

## Package status

READY for Lead review on `cursor/gx3-first-hour-d20c` — EN/RU first-hour + Family/child + Continue resume + live capture calm PASS; C7b campfire place BLOCKED→GX4. Do not merge to main until Lead clears with GX1/GX2.
