# Suggestions board (generated — do not edit by hand)

Owner 2026-12-07: every Suggestion from every lane is kept and worked by priority. Regenerate: `npm run suggestions`.

- **3910** raw suggestions archived (`archive.tsv`, append-only, CI checks nothing is ever removed)
- **3007** distinct after merging repeats (`map.tsv`)
- possibly already done (a later commit matches; check before taking): 101
- next (P0) 1 · open 2761 · claimed 7 · done 199 · rejected 13 · dup 2

## Work cycle (LEAD decided 2026-12-07)
- **Intake:** lanes write ideas as `Suggestions:` in HANDOFF (as before). Viktor's own ideas: LEAD writes them to `owner-ideas.md` (they rank first). Nothing else to do — the generator picks everything up.
- **Owner questions:** LEAD brings the top `ASK` rows to Viktor 10 at a time, each with a recommended answer ("ок" = accept all). Answers go to `docs/DECISIONS.md` and a `decided` status line; the work they unlock becomes P0 for the right lane.
- **Distribution:** LEAD re-picks P0 after each owner batch and at least daily — max 3 P0 per lane, in order. Lanes pull: queue first, then P0, then top P1.
- **Done:** a row is `done` only with a merged PR / commit in the note. LEAD spot-checks done rows in the game and reopens with a note if it is not really there.

## Lanes — last commit on main (idle lanes leave their P0 waiting)
| lane | last commit | what |
|---|---|---|
| LEAD | 2026-12-08 20:03 | LEAD G-7: mentor mode (a child beside a higher-ranked adult learns x2 at a counter or in a |
| WORLD | 2026-12-08 21:02 | WORLD W69: after «Go swimming» the child faces the water (S-797429b) (#831) |
| COMBAT | 2026-12-08 19:15 | COMBAT S-90dc1cf: an idle kept aim is let go after 20 s (#811) |
| ITEMS | 2026-12-07 10:49 | ITEMS I-F1+F2: production board (every workshop, blockers with fixes, honest profit) (#498 |
| LIVEOPS | 2026-12-08 16:59 | LIVEOPS: inbox note — lead-gather-broken green again after #769 (#771) |
| Grok/Cursor | none in last 400 |  |
| ChatGPT/art | 2026-12-08 19:33 | Integrate ChatGPT #805 hero vertical slice (#814) |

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
| S-af6846e | P0 | 7 | ART | next | 1 | 2026-12-07 | the plate also needs the age-appropriate wording for toddlers who cannot read — a shield is enough, keep it icon-only |
| S-79d10da | P0 | 14 | ART | claimed (LEAD) | 1 | 2026-12-07 | the interface in every window must be simple and intuitive (owner: "looks like a 1.5-year-old built it") — fewer buttons, clear groups, big icons |
| S-2e0e132 | P0 | 7 | WORLD | claimed (claude3) | 2 | 2026-12-08 | a 🏊 hint on the map pin «warm» |
| S-d002f2c | P0 | 7 | COMBAT | claimed (claude5) | 1 | 2026-12-08 | COMBAT: firing a broken sling could give a soft 'twang' + no shot instead of silence |
| S-8aabb38 | P0 | 6 | WORLD | claimed (claude3) | 1 | 2026-12-09 | shorten «Flooded Shrine» on the kid map (an icon + first word) where Lakeside is crowded |
| S-6b586dc | P0 | 6 | COMBAT | claimed (claude5) | 1 | 2026-12-08 | a tap on a marked Aim/Fire could say «праща сломана — нажми её ещё раз внизу, чтобы починить» once (S-d911d1c) |
| S-cc5e354 | P0 | 5 | COMBAT | claimed (claude5) | 2 | 2026-12-08 | brighter / bigger boss stars on Low graphics |
| S-d47587d | P0 | 5 | COMBAT | claimed (claude5) | 2 | 2026-12-08 | a short dust puff at the boss feet when it shakes |

## P1 by lane

### LEAD (39)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-4ea0a71 | P1 | 14 | LEAD | open | 1 | 2026-12-08 | starting capital for everyone: every family member (not only the player) and every village treasury starts with a reasonable sum (done: shared/start-capital.ts) |
| S-8dbca3c | P1 | 12 | LEAD | open | 1 | 2026-12-08 | quests and dialogue: text only as subtitles at the bottom (a transcript); the story itself is told by cutscenes and, more often, by NPCs and the hero acting in the world  |
| S-32e541c | P1 | 10 | LEAD | open | 5 | 2026-12-06 | Family tip card "wolves take turns — step back while one winds up" |
| S-80aa971 | P1 | 9 | LEAD | open | 1 | 2026-12-08 | run the 'Restore a family world' Action on a throwaway room — needs workflow dispatch, which this session cannot do (asked LEAD) |
| S-08589ca | P1 | 9 | LEAD | open | 6 | 2026-12-03 | preserve mobile readability/skip and co-op state. Queue continuation paused at owner's request to prioritize dramaturgy |
| S-0519d4d | P1 | 8 | LEAD | open | 2 | 2026-12-08 | LEAD: clean up orphan worlds made by bug |
| S-09b0163 | P1 | 8 | LEAD | open | 3 | 2026-12-08 | a kid-profile wording («Ты стал метче!») |
| S-13e2433 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | 1) a parent switching a child's phone to the adult profile could show «отчёты теперь без PIN» so the side effect is visible |
| S-3bed061 | P1 | 8 | LEAD | open | 2 | 2026-12-08 | S-hbsave keep the seen set in the save so a reload does not re-alert for an already-seen piece |
| S-3ef6fdf | P1 | 8 | LEAD | open | 3 | 2026-12-08 | hint-scope could export a tiny registerHint(key) for other lanes |
| S-659b567 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | SQ4 (AI Jacqueline as squire from the family store) when the owner has played SQ3 on two phones (LEAD) |
| S-6cc958a | P1 | 8 | LEAD | open | 3 | 2026-12-08 | Family: Adam hands the kit if one is in the family store |
| S-b3df4bc | P1 | 8 | LEAD | open | 2 | 2026-12-08 | red-free: the ring turns warm white in the perfect window |
| S-db59e38 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | a second, optional «⛴ by ferry» button if the owner wants boat rides for the kids |
| S-dc15864 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | a setting "reading speed: slow / normal / fast" (readMs factor) and a toggle for "tap to advance only" for kids who read slowly |
| S-3ae141c | P1 | 8 | LEAD | open | 1 | 2026-12-07 | Family: a one-tap 'make 5' for kids with a parent cap |
| S-eaf8025 | P1 | 8 | LEAD | open | 1 | 2026-12-07 | a Family hint line when nets bounce off (golem hide / thorn spores / guardian mist), RU/EN |
| S-70d2956 | P1 | 8 | LEAD | open | 1 | 2026-12-06 | Family: a one-line hint «караван приходит каждые 5 мин» under an empty side |
| S-84907c5 | P1 | 7 | LEAD | open | 2 | 2026-12-09 | the squire could say it instead for kids |
| S-12097b3 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | release an owned pile to everyone after N minutes (owner offline) |
| S-1b2fa6e | P1 | 7 | LEAD | open | 4 | 2026-12-08 | the ring colour by mode (Classic a cooler amber) |
| S-23ab817 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | stars a touch larger on the Low graphics tier |
| S-32697db | P1 | 7 | LEAD | open | 2 | 2026-12-08 | toddler profile: hide the number, keep "again!" |
| S-337d093 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | rematch reward hint in the card ("+1 trophy") |
| S-40dd5cd | P1 | 7 | LEAD | open | 2 | 2026-12-08 | show 'grown-ups only' on the earthworks button for kids instead of a refusal |
| S-427ae86 | P1 | 7 | LEAD | open | 4 | 2026-12-08 | the ring could pulse once when it closes |
| S-4b724ce | P1 | 7 | LEAD | open | 2 | 2026-12-08 | Family: the kid profile line in simpler words |
| S-4dddb43 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | tap anywhere on the 3D view to go to the next line (the strip is small now) |
| S-4fbab75 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | a Family 'what is hidden here' line in Settings for parents |
| S-6069e54 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | a client counter of geometry uploads in ?fps=1 to see hitches on the phone |
| S-65563a7 | P1 | 7 | LEAD | open | 4 | 2026-12-08 | a ring that fills while the boar calms, before the Calmed line |
| S-69d3fb1 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | list which hints were seen in the parent panel |
| S-700d8ec | P1 | 7 | LEAD | open | 2 | 2026-12-08 | the toddler profile: hide pips (the card says «again!») |
| S-7c0911d | P1 | 7 | LEAD | open | 2 | 2026-12-08 | the hint hides by a 300 ms poll when a dialog opens — a dialog-open event would hide it at once |
| S-7e1a99e | P1 | 7 | LEAD | open | 2 | 2026-12-08 | the tag in the owner's colour from the roster |
| S-83a9e86 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | a «3 in a row!» line at 3 stars for kids |
| S-853d0ea | P1 | 7 | LEAD | open | 2 | 2026-12-08 | hide it for the toddler profile to keep the screen clean |
| S-91ee491 | P1 | 7 | LEAD | open | 1 | 2026-12-08 | shadow box could follow the hero instead of the camera (saves ~10 m of margin) |
| S-96b2d18 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | count 'stepped aside in time' as a small family-tip achievement |

### COMBAT (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-7e39a1e | P1 | 8 | COMBAT | open | 6 | 2026-12-06 | craft the bow from wood + fibre at the workbench, arrows from wood + flint + feathers |
| S-2b06733 | P1 | 7 | COMBAT | open | 2 | 2026-12-08 | the first fight could also slow telegraphs a little (Family already 1.2 s) |

### ITEMS (15)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-3d2022c | P1 | 9 | ITEMS | open | 1 | 2026-12-08 | hide the coins/score row in Family child mode unless the child opens the bag (saves 27 px on the left) |
| S-4cb610e | P1 | 9 | ITEMS | open | 1 | 2026-12-08 | ITEMS: items-ui.ts rule "#hud:has(#tf-gear) #panel:has(.inv-sum)" is now dead for the bag, drop it when you touch that file (hud.ts hook lines: 8, inside LEAD blocks) |
| S-bda848c | P1 | 9 | ITEMS | open | 1 | 2026-12-07 | Hardcore: a broken-down workshop can be robbed of its box only by its owner group |
| S-47d16ba | P1 | 9 | ITEMS | open | 4 | 2026-12-06 | on PC, the crate footer could read "Tap an item to move it · Shift+click: whole stack" |
| S-57e0122 | P1 | 8 | ITEMS | open | 1 | 2026-12-08 | WIRE THE LABS INTO THE GAME in this order of value for the family: (a) NPC faces + regional village buildings (755/756) into villages, (b) interiors (761) into houses, (c |
| S-5806a62 | P1 | 8 | ITEMS | open | 3 | 2026-12-08 | ITEMS: «🔎 find an item» box above the family table (which member / village has an axe) |
| S-7506f03 | P1 | 8 | ITEMS | open | 3 | 2026-12-08 | one left-rail layout owner (vitals, coins, rank, gather, chat, dock) instead of per-chip pixel offsets — this is the 4th overlap fix on that column |
| S-751d910 | P1 | 8 | ITEMS | open | 2 | 2026-12-08 | S-stablefix the Stable's broken slot could show a «🔧 починить» button that opens repair |
| S-9554508 | P1 | 8 | ITEMS | open | 1 | 2026-12-08 | price hint chip: "other stalls here ask N" so a child learns to compare |
| S-1228efe | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | still open for owners: items-b4/b4-transfer offer tap, items-id6/ie2/ie5, m-multiplayer bubble, m5-online, r9-art portrait, t22 camera swipe in a family room |
| S-43c97d3 | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid mode: hide the coins line, show only the chain hint |
| S-d46241f | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid tiles could speak the item name on tap (existing voice lines?) |
| S-ec87e0a | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid mode: farrier button that shoes with one tap when 4 shoes are in the bag |
| S-124bfe4 | P1 | 7 | ITEMS | open | 2 | 2026-12-08 | ITEMS: show the last 5 gifts in the family sheet from the change log |
| S-593d984 | P1 | 7 | ITEMS | open | 2 | 2026-12-08 | the tag could be a button to the repair panel (tap = go repair) |

### ART (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-07c7e30 | P1 | 9 | ART | open | 6 | 2026-12-03 | define visual acceptance at 24/48px and 956x440 |
| S-cbc4ab3 | P1 | 8 | ART | open | 3 | 2026-12-08 | the toddler profile: an icon-only legend (👣 out of the circle) |

### Grok (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-6131f17 | P1 | 8 | Grok | open | 1 | 2026-12-07 | GROK: tell kids why — a one-line hint under the row («She can join any time from the Team menu») |
| S-dec47ba | P1 | 8 | Grok | open | 1 | 2026-12-07 | a Team-menu hint: when she is home, show “Jacqueline is at home” instead of hiding her completely, so the kid knows she can come back |

## Waiting for the owner (Viktor) — top 40 of 97
AI lanes cannot take these. LEAD brings them to Viktor in small batches and records his answer as a status line.
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-d12e368 | ASK | 11 | ITEMS | open | 1 | 2026-12-08 | standing per FAMILY member is one shared number today (relations.player): a child's own friendships need a per-member relation (ITEMS / WORLD save change, ask the owner) |
| S-66360f3 | ASK | 11 | LEAD | open | 1 | 2026-12-06 | Viktor: tap QA → «Застрял» when it happens — the report carries the position, I add it as a regression |
| S-a07fb34 | ASK | 10 | LEAD | open | 1 | 2026-12-06 | ask Viktor for a new iPhone screenshot to confirm no overlap with real safe-area insets |
| S-9b3fb75 | ASK | 9 | LEAD | open | 2 | 2026-12-07 | mirror P0 + ASK to GitHub Issues so Viktor sees them on the phone |
| S-65eb597 | ASK | 8 | LEAD | open | 3 | 2026-12-08 | Jolt hero default still waits for Viktor (?phys=1) |
| S-7c11316 | ASK | 8 | LEAD | open | 1 | 2026-12-08 | owner P0 Adam catch-up acceleration/speed/endurance with measured gait, keep Family safety |
| S-ac75978 | ASK | 8 | WORLD | open | 3 | 2026-12-08 | guests / non-hosts in v1 still get the collapse toggle, not the map — owner call |
| S-b45f325 | ASK | 8 | LEAD | open | 1 | 2026-12-07 | owner check on the phone: is the 11 cm hammer kick too much at 956x440? |
| S-b515df6 | ASK | 8 | LEAD | open | 1 | 2026-12-07 | run k12 on a real iPhone via ?fps=1 when the owner can |
| S-3235318 | ASK | 8 | LEAD | open | 1 | 2026-12-06 | Viktor: try ?phys=1 on the iPhone and say if it feels right; if yes, it becomes the default after W-A4 |
| S-3a2daaf | ASK | 8 | COMBAT | open | 1 | 2026-12-06 | owner: OK to let the sling aim in Family (stagger + calm only, stones free)? |
| S-4aabe8b | ASK | 8 | LEAD | open | 1 | 2026-12-06 | owner to confirm LITE as the iPhone default (one tap to Full is remembered) |
| S-9c0607a | ASK | 8 | LEAD | open | 1 | 2026-12-06 | owner sends one Windows FPS number (HUD shows it) to fill the table |
| S-ce7660c | ASK | 8 | LEAD | open | 1 | 2026-12-06 | ask Viktor to confirm on the iPhone at Lakeside |
| S-6591c58 | ASK | 8 | LEAD | open | 1 | 2026-12-05 | Lead/owner: L12 (minimap opener, copy-save button, build tabs) and L16 remain unclaimed |
| S-f7c2d26 | ASK | 8 | COMBAT | open | 1 | 2026-12-05 | Viktor: COMBAT queue K1–K10 + audits done — next priorities? (Note: Grok G13 already added the Team Guard button for the K9 order; main-red after G47 was fixed in cb18bc3 |
| S-2383702 | ASK | 8 | LEAD | open | 1 | 2026-12-04 | equipment/equipQ are world-shared, not in SLICE_KEYS (pre-existing MP bug, hot-file owner should move them per player) |
| S-5bca1b1 | ASK | 8 | LEAD | open | 1 | 2026-12-04 | Viktor: on old rooms the shared worn set goes to whoever was on top at save — OK, or should it go to the host? (decision needed, nothing is lost either way) |
| S-11b121a | ASK | 7 | LEAD | open | 1 | 2026-12-05 | owner: is 300 xp for rank 5 the right pace for the family (≈ 300 logs or 300 crafted tools) |
| S-1d7053f | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: anything in RU that reads odd to the 9-year-old — tell us the screen |
| S-31d144a | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: if 1.1 feels too small for the toddler, the other fix is moving orb positions 8 px apart in style.css (Grok note) |
| S-46da8f7 | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: are the RU words OK for a 9-year-old (e.g. «Перерыв понятен», «Видимость кнопок»)? |
| S-7b8f339 | ASK | 7 | WORLD | open | 1 | 2026-12-05 | Viktor or Grok: one device A/B on the iPhone (?world=2 vs ?world=2&terrain=uniform, Settings → FPS) would settle real hitch p95 |
| S-7af0dcc | ASK | 7 | LEAD | open | 1 | 2026-12-03 | owner listen to ?audiolab=1 on phone (51 Foley variants) |
| S-2057214 | ASK | 6 | ITEMS | open | 1 | 2026-12-08 | owner: do you want a little inertia + a spooking horse (courage / turn / accel then act)? Without it half of the gear stats stay decoration |
| S-2a99656 | ASK | 6 | LEAD | open | 1 | 2026-12-08 | LEAD could ask the owner question 1 (real transfer vs pre-filled pouch) in the next batch |
| S-36759df | ASK | 6 | ITEMS | open | 1 | 2026-12-08 | owner P1 staged crafting of ten items with existing mastery XP and maker mark |
| S-446a1c1 | ASK | 6 | LEAD | open | 1 | 2026-12-08 | on-device overlay: calls per owner in the QA panel (same split, no headless guess) |
| S-61580e9 | ASK | 6 | LEAD | open | 1 | 2026-12-08 | owner P0 actual NPC equipment sockets and ground/shadow alignment |
| S-ccefe5d | ASK | 6 | LEAD | open | 1 | 2026-12-08 | owner P0 diagnose root displacement vs foot drift on v1/v2 slopes, record videos |
| S-ded9124 | ASK | 6 | LEAD | open | 1 | 2026-12-08 | owner P1 starter T1–T5 and T2–T3 quest armour with coverage view and material-realistic grade differences |
| S-f0f9bea | ASK | 6 | LEAD | open | 1 | 2026-12-08 | OWNER idea 18 (dialogue as subtitles, story told by cutscenes and NPC / hero actions) needs a design pass with the story lane: list every dialogue window and mark which b |
| S-4bab88a | ASK | 6 | LEAD | open | 1 | 2026-12-07 | owner check: pack saddle now worth ~31 base (traders pay more) — confirm that feels right |
| S-524d126 | ASK | 6 | ITEMS | open | 1 | 2026-12-07 | workshop output feeds the village's own stock when nobody claims for a day (NPC use, never deleted — ask owner) |
| S-6012413 | ASK | 6 | LEAD | open | 1 | 2026-12-07 | Viktor or LEAD: set the Worker secret QA_READ_TOKEN once so agents can `qa:pull --list --all` without asking for codes |
| S-60d215b | ASK | 6 | ITEMS | open | 1 | 2026-12-07 | ITEMS: hide the crossbow row in the bag list itself in gentle worlds? (today: shown, not equippable — owner call) |
| S-7f95e7e | ASK | 6 | LEAD | open | 1 | 2026-12-07 | Viktor: delete stale branch claude/world-v2-claim |
| S-89167ad | ASK | 6 | COMBAT | open | 1 | 2026-12-07 | Hardcore bosses KO a level-5 solo adult in 11/15 — confirm with owner it is by design (K6 will look) |
| S-af1cfc1 | ASK | 6 | LEAD | open | 1 | 2026-12-07 | ask owner what 'appears and disappears' (message was cut off) |
| S-de81049 | ASK | 6 | COMBAT | open | 1 | 2026-12-07 | owner: sling lead cap 1.5° → 2.5° would bring the sling near 70 % on a walking animal (decision, not done) |

## Open count by lane
| lane | P1 | P2 | P3 |
|---|---|---|---|
| LEAD | 39 | 148 | 1135 |
| WORLD | 0 | 17 | 291 |
| COMBAT | 2 | 12 | 219 |
| ITEMS | 15 | 28 | 305 |
| ART | 2 | 23 | 180 |
| AUDIO | 0 | 3 | 37 |
| LIVEOPS | 0 | 1 | 46 |
| Grok | 2 | 8 | 151 |
