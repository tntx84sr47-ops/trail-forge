# Suggestions board (generated — do not edit by hand)

Owner 2026-12-07: every Suggestion from every lane is kept and worked by priority. Regenerate: `npm run suggestions`.

- **5386** raw suggestions archived (`archive.tsv`, append-only, CI checks nothing is ever removed)
- **4170** distinct after merging repeats (`map.tsv`)
- possibly already done (a later commit matches; check before taking): 66
- next (P0) 0 · open 3760 · claimed 2 · done 350 · rejected 32 · dup 2

## Work cycle (LEAD decided 2026-12-07)
- **Intake:** lanes write ideas as `Suggestions:` in HANDOFF (as before). Viktor's own ideas: LEAD writes them to `owner-ideas.md` (they rank first). Nothing else to do — the generator picks everything up.
- **Owner questions:** LEAD brings the top `ASK` rows to Viktor 10 at a time, each with a recommended answer ("ок" = accept all). Answers go to `docs/DECISIONS.md` and a `decided` status line; the work they unlock becomes P0 for the right lane.
- **Distribution:** LEAD re-picks P0 after each owner batch and at least daily — max 3 P0 per lane, in order. Lanes pull: queue first, then P0, then top P1.
- **Done:** a row is `done` only with a merged PR / commit in the note. LEAD spot-checks done rows in the game and reopens with a note if it is not really there.

## Lanes — last commit on main (idle lanes leave their P0 waiting)
| lane | last commit | what |
|---|---|---|
| LEAD | none in last 400 |  |
| WORLD | 2026-12-14 18:10 | WORLD: claim W98 LIGHTHOUSE-SOLID (S-57fb35b) (#1663) |
| COMBAT | 2026-12-14 18:17 | COMBAT-TRACKS: combat mobs and walking bosses leave tracks (#1665) |
| ITEMS | 2026-12-13 08:07 | ITEMS I-H16: owner brief — 4 economy decisions (RU) (#1480) |
| LIVEOPS | 2026-12-14 10:39 | LIVEOPS GFX-PEAK-CLOUDS: cap and banner clouds on the mountain tops (?peakclouds=0 off) (# |
| Grok/Cursor | none in last 400 |  |
| ChatGPT/art | 2026-12-14 16:25 | GFX-WINDMILL: Meadow tower windmill whose sails turn with the wind (#1649) |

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
| S-57fb35b | P0 | 7 | WORLD | claimed (WORLD) | 1 | 2026-12-14 | WORLD: a cylinder collider for the tower (r 3.2 m) so the player cannot walk through it — the site comes from towerSite() in lighthouse-model.ts (pure) |

## P1 by lane

### LEAD (26)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-f68fda0 | P1 | 11 | LEAD | open | 2 | 2026-12-14 | a legend tap shows a one-line hint per symbol for the child |
| S-5031e4d | P1 | 11 | LEAD | open | 5 | 2026-12-10 | add «Nightly live» to red-alarm.yml after 3 green nights |
| S-222746a | P1 | 9 | LEAD | open | 2 | 2026-12-11 | the top banner covers the Goal card at 956x440 — a shared safe band (S-9c535e8) |
| S-80aa971 | P1 | 9 | LEAD | open | 1 | 2026-12-08 | run the 'Restore a family world' Action on a throwaway room — needs workflow dispatch, which this session cannot do (asked LEAD) |
| S-f8d1b6b | P1 | 9 | LEAD | open | 1 | 2026-12-08 | auto world snapshot before every save migration + one-tap restore _(maybe done: 40c264214)_ |
| S-08589ca | P1 | 9 | LEAD | open | 6 | 2026-12-03 | preserve mobile readability/skip and co-op state. Queue continuation paused at owner's request to prioritize dramaturgy |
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
| S-5aec481 | P1 | 7 | LEAD | open | 2 | 2026-12-14 | a «whose tracks?» card: tap a fresh print → the animal's name and picture |
| S-f2faa08 | P1 | 7 | LEAD | open | 1 | 2026-12-13 | the card could abort the in-flight fetch on ✕ (AbortController) to save a request |
| S-fdf5f89 | P1 | 7 | LEAD | open | 1 | 2026-12-13 | H16: lead-carry-fit is red on every commit where BACK_FRAC ≤ 0 (740d874 was) — keep it > 0 or move the assertion with the tuning |
| S-067a7b0 | P1 | 7 | LEAD | open | 1 | 2026-12-11 | FIN-4: add a v2 autosave with a finished project to the old-save fixtures |
| S-0b2ed22 | P1 | 7 | LEAD | open | 2 | 2026-12-11 | LEAD: the one-time 'Click the game to take the mouse' card overlaps the bow stats line at 956x440 — move it down 30 px |
| S-3cab987 | P1 | 7 | LEAD | open | 2 | 2026-12-11 | the same once-hint for the lasso on PC |
| S-4ce1eee | P1 | 7 | LEAD | open | 2 | 2026-12-11 | left-hand mode check of the ring at 844x390 |
| S-585f939 | P1 | 7 | LEAD | open | 1 | 2026-12-11 | make H04 executor explicit, freeze joined UV before bakes, no global skin brightening or default change |
| S-c77c84d | P1 | 7 | LEAD | open | 1 | 2026-12-11 | the rematch tier pips in the ring too. Also: #1340 wrote a non-allowed status word ('dropped') and turned main red for one run — fixed by #1342 ('rejected'); I will use o |

### WORLD (11)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-cb09ee2 | P1 | 11 | WORLD | open | 1 | 2026-12-12 | WORLD: horse trust is earned by the host only (tickHorseTrust is host-gated) — the child cannot win a wild horse's trust in a room; maybe intended, worth an owner look |
| S-13619ae | P1 | 8 | WORLD | open | 3 | 2026-12-14 | 'awake' lairs could ping the minimap edge (W54 arrow) for the whole family in a room |
| S-5fe79b7 | P1 | 8 | WORLD | open | 3 | 2026-12-14 | an edge arrow on the v1 kid map toward a known lair |
| S-a7de8c7 | P1 | 8 | WORLD | open | 1 | 2026-12-14 | The weather owner could start storms over the ridge first (caps darken and flicker before rain reaches the camp) as a natural «storm coming» warning for kids |
| S-1961317 | P1 | 8 | WORLD | open | 1 | 2026-12-11 | first tree takes ~28 s of holding — a progress hint («keep holding») would help the 9-year-old |
| S-6e54adb | P1 | 8 | WORLD | open | 1 | 2026-12-10 | a VoiceOver pass over the horse bar on the iPhone (owner) |
| S-6e48165 | P1 | 7 | WORLD | open | 2 | 2026-12-14 | stage 2: the same relief under the v1 child map (it has its own simple shading today) |
| S-a6be00a | P1 | 7 | WORLD | open | 2 | 2026-12-14 | v1 family map woods from its decorative forest _(maybe done: 524986f26)_ |
| S-b2600ba | P1 | 7 | WORLD | open | 2 | 2026-12-14 | an adult's tap on a lair could show a small card (name, state, best time CQ4-7) since adults have no map walk |
| S-dd2a505 | P1 | 7 | WORLD | open | 1 | 2026-12-14 | a north tick on the bronze rim (the minimap turns with you, children lose north) |
| S-a16d815 | P1 | 7 | WORLD | open | 1 | 2026-12-11 | L2 maps `pro_arrive` to the first camp arrival only after someone checks the framing on a real seed — a tree blocks the shot in both frames I saw |

### COMBAT (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-5268506 | P1 | 8 | COMBAT | open | 3 | 2026-12-14 | a lair card line «who calmed it» (family member names) once arena records keep them |
| S-4079afc | P1 | 7 | COMBAT | open | 2 | 2026-12-14 | a deer / fox trail in the snow the child can follow to find animals (calm capture) |

### ITEMS (13)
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

### ART (4)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-281373f | P1 | 9 | ART | open | 1 | 2026-12-13 | fx/world-emitters (LEAD/Grok): with GFX-CAMPFIRE-FX on, its flipbook fire/smoke at campfires is redundant (same-frame A/B: almost no visual difference) — could be skipped |
| S-54a036b | P1 | 9 | ART | open | 1 | 2026-12-08 | freeze a shared Golden Scene camera/action replay contract for matched visual and frame-time comparison |
| S-07c7e30 | P1 | 9 | ART | open | 6 | 2026-12-03 | define visual acceptance at 24/48px and 956x440 |
| S-cbc4ab3 | P1 | 8 | ART | open | 3 | 2026-12-08 | the toddler profile: an icon-only legend (👣 out of the circle) |

### LIVEOPS (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-bc1e64f | P1 | 8 | LIVEOPS | open | 1 | 2026-12-10 | 1) S-80aa971 (try 'Restore a family world' on a throwaway room) waits for the owner's OK: it restarts the live server |
| S-b49193e | P1 | 7 | LIVEOPS | open | 1 | 2026-12-12 | LIVEOPS/COMBAT: other per-state WeakMap runtimes ticked inside withPlayer may share the same bug — grep `new WeakMap<GameState` (ITEMS checked repair.ts only) |

### Grok (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-6131f17 | P1 | 8 | Grok | open | 1 | 2026-12-07 | GROK: tell kids why — a one-line hint under the row («She can join any time from the Team menu») |
| S-dec47ba | P1 | 8 | Grok | open | 1 | 2026-12-07 | a Team-menu hint: when she is home, show “Jacqueline is at home” instead of hiding her completely, so the kid knows she can come back |

## Waiting for the owner (Viktor) — top 40 of 130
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
| S-f542659 | ASK | 6 | WORLD | open | 1 | 2026-12-14 | WORLD: the existing ferry bell could ring once at the call, only if the owner wants (no new sound) |
| S-00b0796 | ASK | 6 | LEAD | open | 1 | 2026-12-12 | owner picks the face A/B/C (hair colours differ) |

## Open count by lane
| lane | P1 | P2 | P3 |
|---|---|---|---|
| LEAD | 26 | 151 | 1691 |
| WORLD | 11 | 31 | 454 |
| COMBAT | 2 | 15 | 253 |
| ITEMS | 13 | 23 | 404 |
| ART | 4 | 12 | 268 |
| AUDIO | 0 | 2 | 46 |
| LIVEOPS | 2 | 3 | 49 |
| Grok | 2 | 3 | 165 |
