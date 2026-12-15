# Suggestions board (generated — do not edit by hand)

Owner 2026-12-07: every Suggestion from every lane is kept and worked by priority. Regenerate: `npm run suggestions`.

<<<<<<< HEAD
- **5827** raw suggestions archived (`archive.tsv`, append-only, CI checks nothing is ever removed)
- **4524** distinct after merging repeats (`map.tsv`)
- possibly already done (a later commit matches; check before taking): 82
- next (P0) 0 · open 4112 · claimed 1 · done 353 · rejected 32 · dup 2
=======
- **5839** raw suggestions archived (`archive.tsv`, append-only, CI checks nothing is ever removed)
- **4528** distinct after merging repeats (`map.tsv`)
- possibly already done (a later commit matches; check before taking): 155
- next (P0) 0 · open 4112 · claimed 1 · done 357 · rejected 32 · dup 2
>>>>>>> origin/main

## Work cycle (LEAD decided 2026-12-07)
- **Intake:** lanes write ideas as `Suggestions:` in HANDOFF (as before). Viktor's own ideas: LEAD writes them to `owner-ideas.md` (they rank first). Nothing else to do — the generator picks everything up.
- **Owner questions:** LEAD brings the top `ASK` rows to Viktor 10 at a time, each with a recommended answer ("ок" = accept all). Answers go to `docs/DECISIONS.md` and a `decided` status line; the work they unlock becomes P0 for the right lane.
- **Distribution:** LEAD re-picks P0 after each owner batch and at least daily — max 3 P0 per lane, in order. Lanes pull: queue first, then P0, then top P1.
- **Done:** a row is `done` only with a merged PR / commit in the note. LEAD spot-checks done rows in the game and reopens with a note if it is not really there.

## Lanes — last commit on main (idle lanes leave their P0 waiting)
| lane | last commit | what |
|---|---|---|
| LEAD | none in last 400 |  |
<<<<<<< HEAD
| WORLD | 2026-12-15 18:01 | WORLD: FEEDBACK on MAP-REAL-18, claim MAP-REAL-19 (#1801) |
=======
| WORLD | 2026-12-15 18:29 | WORLD W106 V1-FOOTPATHS: meandering footpaths on the v1 family world + rut puddles (#1806) |
>>>>>>> origin/main
| COMBAT | 2026-12-15 18:06 | COMBAT: feedback on CREATURE-SHADOWS, claim LAIR-COMPASS (#1804) |
| ITEMS | 2026-12-13 08:07 | ITEMS I-H16: owner brief — 4 economy decisions (RU) (#1480) |
| LIVEOPS | 2026-12-15 18:23 | LIVEOPS GFX-QUARRY Q1: stone quarries in the hills by the villages (#1805) |
| Grok/Cursor | none in last 400 |  |
| ChatGPT/art | 2026-12-15 15:55 | GFX-WOODCRAFT W6: charcoal kilns glow at night (#1794) |

## How an AI lane takes work
1. Take your lane's **P0** row first (LEAD picked it), then the highest **P1** row with `to` = your lane (or LEAD rows you own files for). Read its `sources` in `map.tsv`.
2. Append one line to `docs/suggestions/status.tsv`: `date<TAB>id<TAB>claimed<TAB>lane<TAB><TAB>note`.
3. When merged: append `done` (note = PR / commit). Not worth doing: `rejected` + one-line reason. Already done before: `done` + where.
4. Run `npm run suggestions` and commit the regenerated board with your PR. Status lines are append-only; the last line for an id wins.
5. New ideas still go in your HANDOFF `Suggestions:` — the generator picks them up; nothing else to do.

Priority is a first pass by keywords (player-facing, family/kid, bug/save, phone/perf, owner, UX, repeated, recent; process-only work ranks lower). LEAD re-ranks by hand by appending a status line with a note; the owner overrides anything.

## P0 — take now (LEAD picks + claimed), in this order
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-79d10da | P0 | 14 | ART | claimed (LEAD) | 1 | 2026-12-07 | the interface in every window must be simple and intuitive (owner: "looks like a 1.5-year-old built it") — fewer buttons, clear groups, big icons |

## P1 by lane

### LEAD (25)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-6e684cf | P1 | 11 | LEAD | open | 3 | 2026-12-15 | LEAD: own lead-g3-perf-budget (red on main) |
| S-f68fda0 | P1 | 11 | LEAD | open | 2 | 2026-12-14 | a legend tap shows a one-line hint per symbol for the child |
| S-5031e4d | P1 | 11 | LEAD | open | 5 | 2026-12-10 | add «Nightly live» to red-alarm.yml after 3 green nights |
| S-222746a | P1 | 9 | LEAD | open | 2 | 2026-12-11 | the top banner covers the Goal card at 956x440 — a shared safe band (S-9c535e8) |
| S-80aa971 | P1 | 9 | LEAD | open | 1 | 2026-12-08 | run the 'Restore a family world' Action on a throwaway room — needs workflow dispatch, which this session cannot do (asked LEAD) |
| S-f8d1b6b | P1 | 9 | LEAD | open | 1 | 2026-12-08 | auto world snapshot before every save migration + one-tap restore _(maybe done: 40c264214)_ |
| S-08589ca | P1 | 9 | LEAD | open | 6 | 2026-12-03 | preserve mobile readability/skip and co-op state. Queue continuation paused at owner's request to prioritize dramaturgy |
| S-6e7ec65 | P1 | 8 | LEAD | open | 3 | 2026-12-15 | a «🏕 back to camp» child button that walks the crumbs backwards |
| S-87e3e16 | P1 | 8 | LEAD | open | 3 | 2026-12-14 | tap a lair mark → walk there like the 🐴 stables (WORLD W81 pattern) _(maybe done: 9d15b2796)_ |
| S-e6e6f43 | P1 | 8 | LEAD | open | 1 | 2026-12-14 | a «whose tracks?» card for the 9-year-old: tap a fresh print → the animal's name and picture (journal / album hook) |
| S-017983c | P1 | 8 | LEAD | open | 1 | 2026-12-11 | the owner's next phone look at dusk/noon shadows |
| S-7eb08a0 | P1 | 8 | LEAD | open | 1 | 2026-12-11 | 1) S-e090f20: show the hint again right after the first world is saved (the moment «your worlds stay safe» means most) |
| S-09b0163 | P1 | 8 | LEAD | open | 3 | 2026-12-08 | a kid-profile wording («Ты стал метче!») |
| S-3ef6fdf | P1 | 8 | LEAD | open | 3 | 2026-12-08 | hint-scope could export a tiny registerHint(key) for other lanes |
| S-659b567 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | SQ4 (AI Jacqueline as squire from the family store) when the owner has played SQ3 on two phones (LEAD) |
| S-6cc958a | P1 | 8 | LEAD | open | 3 | 2026-12-08 | Family: Adam hands the kit if one is in the family store |
| S-db59e38 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | a second, optional «⛴ by ferry» button if the owner wants boat rides for the kids |
| S-3ae141c | P1 | 8 | LEAD | open | 1 | 2026-12-07 | Family: a one-tap 'make 5' for kids with a parent cap |
| S-eaf8025 | P1 | 8 | LEAD | open | 1 | 2026-12-07 | a Family hint line when nets bounce off (golem hide / thorn spores / guardian mist), RU/EN |
| S-24b356e | P1 | 7 | LEAD | open | 2 | 2026-12-15 | the kid card uses a big ✓ and an emoji instead of text |
| S-35de964 | P1 | 7 | LEAD | open | 1 | 2026-12-15 | The discovery markers (red flag + basket) could hide once the place has its landmark, so the place reads as itself |
| S-644a9a5 | P1 | 7 | LEAD | open | 2 | 2026-12-15 | tap a place sign → its name/purpose card |
| S-824925f | P1 | 7 | LEAD | open | 1 | 2026-12-15 | W3: a quarry at the Ridge village (cut stone face, blocks, shear-legs crane) |
| S-8bd76be | P1 | 7 | LEAD | open | 1 | 2026-12-15 | keep the crumbs in the session save |
| S-ab59762 | P1 | 7 | LEAD | open | 2 | 2026-12-15 | count raccoons etc. per family member nearby, not only the hero |

### WORLD (10)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-63454ee | P1 | 8 | WORLD | open | 3 | 2026-12-15 | tap a trail on the map → «show the way» to its start |
| S-6d6d767 | P1 | 8 | WORLD | open | 1 | 2026-12-15 | the mill as a tap target on the child map (walk there) |
| S-a9324c6 | P1 | 8 | WORLD | open | 3 | 2026-12-15 | a «follow the trail» quest step for the child |
| S-13619ae | P1 | 8 | WORLD | open | 3 | 2026-12-14 | 'awake' lairs could ping the minimap edge (W54 arrow) for the whole family in a room |
| S-5fe79b7 | P1 | 8 | WORLD | open | 3 | 2026-12-14 | an edge arrow on the v1 kid map toward a known lair |
| S-a7de8c7 | P1 | 8 | WORLD | open | 1 | 2026-12-14 | The weather owner could start storms over the ridge first (caps darken and flicker before rain reaches the camp) as a natural «storm coming» warning for kids |
| S-1961317 | P1 | 8 | WORLD | open | 1 | 2026-12-11 | first tree takes ~28 s of holding — a progress hint («keep holding») would help the 9-year-old |
| S-6e54adb | P1 | 8 | WORLD | open | 1 | 2026-12-10 | a VoiceOver pass over the horse bar on the iPhone (owner) |
| S-68e87cd | P1 | 7 | WORLD | open | 2 | 2026-12-15 | the toddler map could show only the friendliest glyph per zone |
| S-8586c95 | P1 | 7 | WORLD | open | 1 | 2026-12-15 | keep the trail in the session save so a reload keeps it |

<<<<<<< HEAD
### COMBAT (7)
=======
### COMBAT (5)
>>>>>>> origin/main
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-5268506 | P1 | 8 | COMBAT | open | 3 | 2026-12-14 | a lair card line «who calmed it» (family member names) once arena records keep them |
| S-07aed6e | P1 | 7 | COMBAT | open | 2 | 2026-12-15 | the child could get a calm sound cue (existing sounds) at the territory edge |
| S-4abf744 | P1 | 7 | COMBAT | open | 2 | 2026-12-15 | tap a fight site → walk there (like a lair tap) |
| S-8ef5cf5 | P1 | 7 | COMBAT | open | 2 | 2026-12-15 | footprints + marks show the 9-year-old where a fight happened |
<<<<<<< HEAD
| S-b02f1c2 | P1 | 7 | COMBAT | open | 2 | 2026-12-15 | a family member's fight shows with their colour _(maybe done: 5536d740f)_ |
| S-b8c29ab | P1 | 7 | COMBAT | open | 2 | 2026-12-15 | the kid map draws fight sites as paw clusters |
| S-cc43c9f | P1 | 7 | COMBAT | open | 2 | 2026-12-15 | boss shadows a touch darker on snow |
=======
| S-b02f1c2 | P1 | 7 | COMBAT | open | 2 | 2026-12-15 | a family member's fight shows with their colour _(maybe done: 5536d740)_ |
>>>>>>> origin/main

### ITEMS (13)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-5a46753 | P1 | 9 | ITEMS | open | 1 | 2026-12-15 | ITEMS: let the quarry sell stone blocks / the family gather stone there |
| S-6a19286 | P1 | 9 | ITEMS | open | 1 | 2026-12-10 | 1) S-593d984 for adults: a long-press on a broken worn slot could open Repair without changing the tap |
| S-dbbb800 | P1 | 9 | ITEMS | open | 1 | 2026-12-10 | STILL RED (for FIN-2): g150 (stale: 'old orb hidden'), lead-coin-gift, lead-courier en+ru, lead-craft-lean, lead-g3-perf-budget, lead-item-chain ru, lead-pc-input WASD, l |
| S-4cb610e | P1 | 9 | ITEMS | open | 1 | 2026-12-08 | ITEMS: items-ui.ts rule "#hud:has(#tf-gear) #panel:has(.inv-sum)" is now dead for the bag, drop it when you touch that file (hud.ts hook lines: 8, inside LEAD blocks) |
| S-bda848c | P1 | 9 | ITEMS | open | 1 | 2026-12-07 | Hardcore: a broken-down workshop can be robbed of its box only by its owner group |
| S-47d16ba | P1 | 9 | ITEMS | open | 4 | 2026-12-06 | on PC, the crate footer could read "Tap an item to move it · Shift+click: whole stack" |
| S-ec28bc4 | P1 | 8 | ITEMS | open | 3 | 2026-12-11 | tap-and-hold the badge to craft more arrows |
| S-57e0122 | P1 | 8 | ITEMS | open | 1 | 2026-12-08 | WIRE THE LABS INTO THE GAME in this order of value for the family: (a) NPC faces + regional village buildings (755/756) into villages, (b) interiors (761) into houses, (c |
| S-7506f03 | P1 | 8 | ITEMS | open | 3 | 2026-12-08 | one left-rail layout owner (vitals, coins, rank, gather, chat, dock) instead of per-chip pixel offsets — this is the 4th overlap fix on that column |
| S-9554508 | P1 | 8 | ITEMS | open | 1 | 2026-12-08 | price hint chip: "other stalls here ask N" so a child learns to compare |
| S-9aa9bff | P1 | 8 | ITEMS | open | 3 | 2026-12-08 | tap a row to open that item's chain |
| S-1228efe | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | still open for owners: items-b4/b4-transfer offer tap, items-id6/ie2/ie5, m-multiplayer bubble, m5-online, r9-art portrait, t22 camera swipe in a family room |
| S-d46241f | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid tiles could speak the item name on tap (existing voice lines?) |

### ART (4)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-281373f | P1 | 9 | ART | open | 1 | 2026-12-13 | fx/world-emitters (LEAD/Grok): with GFX-CAMPFIRE-FX on, its flipbook fire/smoke at campfires is redundant (same-frame A/B: almost no visual difference) — could be skipped |
| S-54a036b | P1 | 9 | ART | open | 1 | 2026-12-08 | freeze a shared Golden Scene camera/action replay contract for matched visual and frame-time comparison |
| S-07c7e30 | P1 | 9 | ART | open | 6 | 2026-12-03 | define visual acceptance at 24/48px and 956x440 |
| S-cbc4ab3 | P1 | 8 | ART | open | 3 | 2026-12-08 | the toddler profile: an icon-only legend (👣 out of the circle) |

### LIVEOPS (1)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-bc1e64f | P1 | 8 | LIVEOPS | open | 1 | 2026-12-10 | 1) S-80aa971 (try 'Restore a family world' on a throwaway room) waits for the owner's OK: it restarts the live server |

### Grok (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-6131f17 | P1 | 8 | Grok | open | 1 | 2026-12-07 | GROK: tell kids why — a one-line hint under the row («She can join any time from the Team menu») |
| S-dec47ba | P1 | 8 | Grok | open | 1 | 2026-12-07 | a Team-menu hint: when she is home, show “Jacqueline is at home” instead of hiding her completely, so the kid knows she can come back |

## Waiting for the owner (Viktor) — top 40 of 131
AI lanes cannot take these. LEAD brings them to Viktor in small batches and records his answer as a status line.
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-d12e368 | ASK | 11 | ITEMS | open | 1 | 2026-12-08 | standing per FAMILY member is one shared number today (relations.player): a child's own friendships need a per-member relation (ITEMS / WORLD save change, ask the owner) |
| S-66360f3 | ASK | 11 | LEAD | open | 1 | 2026-12-06 | Viktor: tap QA → «Застрял» when it happens — the report carries the position, I add it as a regression |
| S-a07fb34 | ASK | 10 | LEAD | open | 1 | 2026-12-06 | ask Viktor for a new iPhone screenshot to confirm no overlap with real safe-area insets |
| S-424a992 | ASK | 9 | COMBAT | open | 1 | 2026-12-14 | create-game's rainbowT is 12–18 s; a real bow lasts minutes while the shower moves off (I linger 40 s visually; a longer timer is the owner of create-game's weather block |
| S-a447dd3 | ASK | 9 | LEAD | open | 1 | 2026-12-11 | owner: the festival could favour the unskilled more (it now gives them +8 % / −10 %), a design choice, not a bug |
| S-12f0b19 | ASK | 9 | ITEMS | open | 1 | 2026-12-09 | crafting journal (first craft of each recipe, date, maker) needs a GameState field + save slice: an ITEMS/save-owner call |
| S-9b3fb75 | ASK | 9 | LEAD | open | 2 | 2026-12-07 | mirror P0 + ASK to GitHub Issues so Viktor sees them on the phone |
| S-10df78a | ASK | 8 | LEAD | open | 1 | 2026-12-13 | Viktor: check on the iPhone at sunset that the colours feel right and FPS holds |
| S-88ee3d7 | ASK | 8 | LEAD | open | 1 | 2026-12-13 | Viktor: check FPS on the iPhone on a big meadow (if it drops, ?clouds=0 and tell me — I can make it High/Ultra only) |
| S-3ece726 | ASK | 8 | LEAD | open | 1 | 2026-12-12 | owner: pick the face A/B/C and report phone speed |
| S-669e050 | ASK | 8 | LEAD | open | 1 | 2026-12-12 | owner: confirm the CC0 MakeHuman-derived family bodies or name another source, and pick the style |
| S-37b3627 | ASK | 8 | LEAD | open | 1 | 2026-12-10 | if refusals are common: let a family raise the cap to 8 from the parent menu (owner decision) |
| S-c932f05 | ASK | 8 | LEAD | open | 1 | 2026-12-10 | the owner re-runs ?fps=1 on the iPhone after these |
| S-d51b877 | ASK | 8 | LEAD | open | 1 | 2026-12-10 | Viktor: listen on the phone whether the click is too sharp — LATCH_PITCH / GAIN are one-line knobs |
| S-55b75e3 | ASK | 8 | ITEMS | open | 1 | 2026-12-09 | likely first fixes (to confirm with the A/B): undergrowth stops casting shadows (49k triangles of ground plants nobody sees shadows of), tree shadows only for the nearest |
| S-981dbd1 | ASK | 8 | COMBAT | open | 1 | 2026-12-09 | COMBAT/WORLD: a single owner for 'what do I tap now' on foot (Mount/Call, Action, Team) so buttons stop being decided in five places |
| S-283ec15 | ASK | 8 | LIVEOPS | open | 1 | 2026-12-08 | CALL WITH VIKTOR: server-enforced Hardcore age gate (parent PIN, signed token; resume never auto-joins Hardcore) |
| S-65eb597 | ASK | 8 | LEAD | open | 3 | 2026-12-08 | Jolt hero default still waits for Viktor (?phys=1) |
| S-ab51c98 | ASK | 8 | ITEMS | open | 1 | 2026-12-08 | CALL WITH VIKTOR: toddler profile (huge buttons, no chat/market, long-press panels, no auto-join) |
| S-ac75978 | ASK | 8 | WORLD | open | 3 | 2026-12-08 | guests / non-hosts in v1 still get the collapse toggle, not the map — owner call |
| S-b45f325 | ASK | 8 | LEAD | open | 1 | 2026-12-07 | owner check on the phone: is the 11 cm hammer kick too much at 956x440? |
| S-b515df6 | ASK | 8 | LEAD | open | 1 | 2026-12-07 | run k12 on a real iPhone via ?fps=1 when the owner can |
| S-3235318 | ASK | 8 | LEAD | open | 1 | 2026-12-06 | Viktor: try ?phys=1 on the iPhone and say if it feels right; if yes, it becomes the default after W-A4 |
| S-4aabe8b | ASK | 8 | LEAD | open | 1 | 2026-12-06 | owner to confirm LITE as the iPhone default (one tap to Full is remembered) |
| S-9c0607a | ASK | 8 | LEAD | open | 1 | 2026-12-06 | owner sends one Windows FPS number (HUD shows it) to fill the table |
| S-ce7660c | ASK | 8 | LEAD | open | 1 | 2026-12-06 | ask Viktor to confirm on the iPhone at Lakeside |
| S-6591c58 | ASK | 8 | LEAD | open | 1 | 2026-12-05 | Lead/owner: L12 (minimap opener, copy-save button, build tabs) and L16 remain unclaimed |
| S-2383702 | ASK | 8 | LEAD | open | 1 | 2026-12-04 | equipment/equipQ are world-shared, not in SLICE_KEYS (pre-existing MP bug, hot-file owner should move them per player) |
| S-5bca1b1 | ASK | 8 | LEAD | open | 1 | 2026-12-04 | Viktor: on old rooms the shared worn set goes to whoever was on top at save — OK, or should it go to the host? (decision needed, nothing is lost either way) |
| S-f843b5b | ASK | 7 | LEAD | open | 2 | 2026-12-10 | owner brief on village income (a)/(b) |
| S-ee9e839 | ASK | 7 | LEAD | open | 2 | 2026-12-09 | Viktor: run WD-2-3-HOWTO A (Mac, 30 min) first — it needs no signing |
| S-11b121a | ASK | 7 | LEAD | open | 1 | 2026-12-05 | owner: is 300 xp for rank 5 the right pace for the family (≈ 300 logs or 300 crafted tools) |
| S-1d7053f | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: anything in RU that reads odd to the 9-year-old — tell us the screen |
| S-31d144a | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: if 1.1 feels too small for the toddler, the other fix is moving orb positions 8 px apart in style.css (Grok note) |
| S-46da8f7 | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: are the RU words OK for a 9-year-old (e.g. «Перерыв понятен», «Видимость кнопок»)? |
| S-7b8f339 | ASK | 7 | WORLD | open | 1 | 2026-12-05 | Viktor or Grok: one device A/B on the iPhone (?world=2 vs ?world=2&terrain=uniform, Settings → FPS) would settle real hitch p95 |
| S-7af0dcc | ASK | 7 | LEAD | open | 1 | 2026-12-03 | owner listen to ?audiolab=1 on phone (51 Foley variants) |
| S-38f03f5 | ASK | 6 | ITEMS | open | 1 | 2026-12-15 | a horse carrying a trade pack (G185 forbids stashing, but a pack saddle could show the crate) — owner decision |
| S-8231aba | ASK | 6 | LEAD | open | 1 | 2026-12-15 | GX-LIFE: frogs calling at dusk by the pools (a real recording, owner rule) |
| S-f542659 | ASK | 6 | WORLD | open | 1 | 2026-12-14 | WORLD: the existing ferry bell could ring once at the call, only if the owner wants (no new sound) |

## Open count by lane
| lane | P1 | P2 | P3 |
|---|---|---|---|
<<<<<<< HEAD
| LEAD | 24 | 130 | 1879 |
| WORLD | 9 | 48 | 536 |
| COMBAT | 7 | 17 | 269 |
| ITEMS | 13 | 29 | 431 |
=======
| LEAD | 25 | 130 | 1880 |
| WORLD | 10 | 49 | 536 |
| COMBAT | 5 | 17 | 267 |
| ITEMS | 13 | 28 | 432 |
>>>>>>> origin/main
| ART | 4 | 8 | 292 |
| AUDIO | 0 | 1 | 58 |
| LIVEOPS | 1 | 3 | 50 |
| Grok | 2 | 4 | 166 |
