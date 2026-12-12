# Suggestions board (generated — do not edit by hand)

Owner 2026-12-07: every Suggestion from every lane is kept and worked by priority. Regenerate: `npm run suggestions`.

- **4944** raw suggestions archived (`archive.tsv`, append-only, CI checks nothing is ever removed)
- **3822** distinct after merging repeats (`map.tsv`)
- possibly already done (a later commit matches; check before taking): 62
- next (P0) 0 · open 3426 · claimed 1 · done 337 · rejected 32 · dup 2

## Work cycle (LEAD decided 2026-12-07)
- **Intake:** lanes write ideas as `Suggestions:` in HANDOFF (as before). Viktor's own ideas: LEAD writes them to `owner-ideas.md` (they rank first). Nothing else to do — the generator picks everything up.
- **Owner questions:** LEAD brings the top `ASK` rows to Viktor 10 at a time, each with a recommended answer ("ок" = accept all). Answers go to `docs/DECISIONS.md` and a `decided` status line; the work they unlock becomes P0 for the right lane.
- **Distribution:** LEAD re-picks P0 after each owner batch and at least daily — max 3 P0 per lane, in order. Lanes pull: queue first, then P0, then top P1.
- **Done:** a row is `done` only with a merged PR / commit in the note. LEAD spot-checks done rows in the game and reopens with a note if it is not really there.

## Lanes — last commit on main (idle lanes leave their P0 waiting)
| lane | last commit | what |
|---|---|---|
| LEAD | 2026-12-10 19:40 | LEAD: property tests round 2 (inventory model, invariants + save stability) (#1258) |
| WORLD | 2026-12-10 16:58 | WORLD S-fbcf548: village straw targets as 🎯 on the maps and minimap (#1232) |
| COMBAT | 2026-12-11 14:18 | COMBAT S-53cbdc9: the boss ring pulses when the boss leaves the view (#1355) |
| ITEMS | 2026-12-10 22:39 | ITEMS: fix main red — items-i10 loads each historic save into its own world version (#1305 |
| LIVEOPS | 2026-12-11 14:13 | LIVEOPS: RELEASE-CHECKLIST line 12 PASS — restore-world dry-run on the real worker code (# |
| Grok/Cursor | none in last 400 |  |
| ChatGPT/art | 2026-12-11 16:09 | ChatGPT Agent07 snapshot 2 (yard props, trader trays, social attention, far LOD) + Ride bu |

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

### LEAD (29)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-5031e4d | P1 | 11 | LEAD | open | 5 | 2026-12-10 | add «Nightly live» to red-alarm.yml after 3 green nights |
| S-222746a | P1 | 9 | LEAD | open | 2 | 2026-12-11 | the top banner covers the Goal card at 956x440 — a shared safe band (S-9c535e8) |
| S-80aa971 | P1 | 9 | LEAD | open | 1 | 2026-12-08 | run the 'Restore a family world' Action on a throwaway room — needs workflow dispatch, which this session cannot do (asked LEAD) |
| S-f8d1b6b | P1 | 9 | LEAD | open | 1 | 2026-12-08 | auto world snapshot before every save migration + one-tap restore _(maybe done: 40c26421)_ |
| S-08589ca | P1 | 9 | LEAD | open | 6 | 2026-12-03 | preserve mobile readability/skip and co-op state. Queue continuation paused at owner's request to prioritize dramaturgy |
| S-017983c | P1 | 8 | LEAD | open | 1 | 2026-12-11 | the owner's next phone look at dusk/noon shadows |
| S-7eb08a0 | P1 | 8 | LEAD | open | 1 | 2026-12-11 | 1) S-e090f20: show the hint again right after the first world is saved (the moment «your worlds stay safe» means most) |
| S-09b0163 | P1 | 8 | LEAD | open | 3 | 2026-12-08 | a kid-profile wording («Ты стал метче!») |
| S-3ef6fdf | P1 | 8 | LEAD | open | 3 | 2026-12-08 | hint-scope could export a tiny registerHint(key) for other lanes |
| S-659b567 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | SQ4 (AI Jacqueline as squire from the family store) when the owner has played SQ3 on two phones (LEAD) |
| S-6cc958a | P1 | 8 | LEAD | open | 3 | 2026-12-08 | Family: Adam hands the kit if one is in the family store |
| S-db59e38 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | a second, optional «⛴ by ferry» button if the owner wants boat rides for the kids |
| S-3ae141c | P1 | 8 | LEAD | open | 1 | 2026-12-07 | Family: a one-tap 'make 5' for kids with a parent cap |
| S-eaf8025 | P1 | 8 | LEAD | open | 1 | 2026-12-07 | a Family hint line when nets bounce off (golem hide / thorn spores / guardian mist), RU/EN |
| S-067a7b0 | P1 | 7 | LEAD | open | 1 | 2026-12-11 | FIN-4: add a v2 autosave with a finished project to the old-save fixtures |
| S-0b2ed22 | P1 | 7 | LEAD | open | 2 | 2026-12-11 | LEAD: the one-time 'Click the game to take the mouse' card overlaps the bow stats line at 956x440 — move it down 30 px |
| S-3cab987 | P1 | 7 | LEAD | open | 2 | 2026-12-11 | the same once-hint for the lasso on PC |
| S-4ce1eee | P1 | 7 | LEAD | open | 2 | 2026-12-11 | left-hand mode check of the ring at 844x390 |
| S-585f939 | P1 | 7 | LEAD | open | 1 | 2026-12-11 | make H04 executor explicit, freeze joined UV before bakes, no global skin brightening or default change |
| S-c77c84d | P1 | 7 | LEAD | open | 1 | 2026-12-11 | the rematch tier pips in the ring too. Also: #1340 wrote a non-allowed status word ('dropped') and turned main red for one run — fixed by #1342 ('rejected'); I will use o |
| S-529b4c5 | P1 | 7 | LEAD | open | 2 | 2026-12-10 | show in the parent panel which first fights are done |
| S-6e1bee6 | P1 | 7 | LEAD | open | 2 | 2026-12-10 | reset all one-time hints from the parent menu |
| S-71662b0 | P1 | 7 | LEAD | open | 2 | 2026-12-10 | extend the sweep to Family mode screens |
| S-774b9fb | P1 | 7 | LEAD | open | 2 | 2026-12-10 | LEAD: show each family member's best round in the family sheet |
| S-bb2781b | P1 | 7 | LEAD | open | 2 | 2026-12-10 | kid quest «feed Lakeside 3 times» with a small reward |
| S-c00b235 | P1 | 7 | LEAD | open | 1 | 2026-12-10 | the Nightly live red is the likeliest release blocker |
| S-c488e18 | P1 | 7 | LEAD | open | 2 | 2026-12-10 | RENDER: a small 💢 over an angry villager's head so kids see who is cross |
| S-d1014a0 | P1 | 7 | LEAD | open | 2 | 2026-12-10 | a small "⇄ Signpost" chip on Action when both a node and a post are in reach, so the child can pick |
| S-d48c931 | P1 | 7 | LEAD | open | 2 | 2026-12-10 | a toddler-short version of both lines |

### WORLD (5)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-1961317 | P1 | 8 | WORLD | open | 1 | 2026-12-11 | first tree takes ~28 s of holding — a progress hint («keep holding») would help the 9-year-old |
| S-6e54adb | P1 | 8 | WORLD | open | 1 | 2026-12-10 | a VoiceOver pass over the horse bar on the iPhone (owner) |
| S-88da906 | P1 | 8 | WORLD | open | 1 | 2026-12-10 | tap the 🎯 on the kid map to walk to the target (like the 🐴 stables) |
| S-a16d815 | P1 | 7 | WORLD | open | 1 | 2026-12-11 | L2 maps `pro_arrive` to the first camp arrival only after someone checks the framing on a real seed — a tree blocks the shot in both frames I saw |
| S-bc4f44a | P1 | 7 | WORLD | open | 2 | 2026-12-10 | WORLD: a dropped crate pile could carry the village's name so the owner sees whose goods they are |

### COMBAT (3)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-235cd70 | P1 | 8 | COMBAT | open | 3 | 2026-12-11 | COMBAT: check other camera-projection users in boss-render for the same lag after a teleport |
| S-7e39a1e | P1 | 8 | COMBAT | open | 6 | 2026-12-06 | craft the bow from wood + fibre at the workbench, arrows from wood + flint + feathers |
| S-7e4fa8e | P1 | 7 | COMBAT | open | 2 | 2026-12-10 | the parent panel could list which first-fight cards each person has seen |

### ITEMS (16)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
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
| S-b04cd9e | P1 | 7 | ITEMS | open | 1 | 2026-12-11 | ITEMS next: unify bought vs crafted hammer rows (save migration) |
| S-0dfaf74 | P1 | 7 | ITEMS | open | 1 | 2026-12-10 | conformance economy replays are red on main: ITEMS/LEAD to regenerate the pinned hashes on purpose and say so |
| S-6587829 | P1 | 7 | ITEMS | open | 1 | 2026-12-10 | locked/broken icons for grade-locked and broken gear rows |
| S-6e3d993 | P1 | 7 | ITEMS | open | 1 | 2026-12-10 | a bought hammer should arrive as a like-new unique row (save migration, ITEMS) |

### ART (4)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-54a036b | P1 | 9 | ART | open | 1 | 2026-12-08 | freeze a shared Golden Scene camera/action replay contract for matched visual and frame-time comparison |
| S-07c7e30 | P1 | 9 | ART | open | 6 | 2026-12-03 | define visual acceptance at 24/48px and 956x440 |
| S-cbc4ab3 | P1 | 8 | ART | open | 3 | 2026-12-08 | the toddler profile: an icon-only legend (👣 out of the circle) |
| S-85bb0f8 | P1 | 7 | ART | open | 2 | 2026-12-10 | then L4 follow-up packets: ?regionart=1 preview reading b.mat, near-house surface-art pilot with a phone memory check |

### LIVEOPS (1)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-bc1e64f | P1 | 8 | LIVEOPS | open | 1 | 2026-12-10 | 1) S-80aa971 (try 'Restore a family world' on a throwaway room) waits for the owner's OK: it restarts the live server |

### Grok (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-6131f17 | P1 | 8 | Grok | open | 1 | 2026-12-07 | GROK: tell kids why — a one-line hint under the row («She can join any time from the Team menu») |
| S-dec47ba | P1 | 8 | Grok | open | 1 | 2026-12-07 | a Team-menu hint: when she is home, show “Jacqueline is at home” instead of hiding her completely, so the kid knows she can come back |

## Waiting for the owner (Viktor) — top 40 of 121
AI lanes cannot take these. LEAD brings them to Viktor in small batches and records his answer as a status line.
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-d12e368 | ASK | 11 | ITEMS | open | 1 | 2026-12-08 | standing per FAMILY member is one shared number today (relations.player): a child's own friendships need a per-member relation (ITEMS / WORLD save change, ask the owner) |
| S-66360f3 | ASK | 11 | LEAD | open | 1 | 2026-12-06 | Viktor: tap QA → «Застрял» when it happens — the report carries the position, I add it as a regression |
| S-a07fb34 | ASK | 10 | LEAD | open | 1 | 2026-12-06 | ask Viktor for a new iPhone screenshot to confirm no overlap with real safe-area insets |
| S-a447dd3 | ASK | 9 | LEAD | open | 1 | 2026-12-11 | owner: the festival could favour the unskilled more (it now gives them +8 % / −10 %), a design choice, not a bug |
| S-12f0b19 | ASK | 9 | ITEMS | open | 1 | 2026-12-09 | crafting journal (first craft of each recipe, date, maker) needs a GameState field + save slice: an ITEMS/save-owner call |
| S-9b3fb75 | ASK | 9 | LEAD | open | 2 | 2026-12-07 | mirror P0 + ASK to GitHub Issues so Viktor sees them on the phone |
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
| S-275dd5f | ASK | 6 | ITEMS | open | 1 | 2026-12-11 | owner: decide village income (a)/(b) and the raw-price collapse (cap / demand / keep) |
| S-605d350 | ASK | 6 | LEAD | open | 1 | 2026-12-11 | owner: decide on village self-production (cap / more demand / keep) |
| S-e1b7d22 | ASK | 6 | LEAD | open | 1 | 2026-12-11 | if a villager looks odd, tell which village and time of day — there is no off-switch yet, add `?npcindiv=0` if the owner wants one |
| S-eaa7a71 | ASK | 6 | LEAD | open | 1 | 2026-12-11 | owner: with resets gone, treasuries really never refill — option (a) village income matters now |
| S-3d90151 | ASK | 6 | LEAD | open | 1 | 2026-12-10 | owner brief: village income (a) vs bigger treasuries (b) |
| S-84776a9 | ASK | 6 | LEAD | open | 1 | 2026-12-10 | 1) owner: tell me WHERE it lags (riding? village? start?) so I can profile that exact case |
| S-a1cbd0e | ASK | 6 | LEAD | open | 1 | 2026-12-10 | owner: option (a) village income so Meadow is not dry after one sale |

## Open count by lane
| lane | P1 | P2 | P3 |
|---|---|---|---|
| LEAD | 29 | 169 | 1529 |
| WORLD | 5 | 13 | 370 |
| COMBAT | 3 | 8 | 241 |
| ITEMS | 16 | 26 | 378 |
| ART | 4 | 19 | 243 |
| AUDIO | 0 | 2 | 41 |
| LIVEOPS | 1 | 1 | 45 |
| Grok | 2 | 2 | 158 |
