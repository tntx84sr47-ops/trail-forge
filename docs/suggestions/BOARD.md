# Suggestions board (generated — do not edit by hand)

Owner 2026-12-07: every Suggestion from every lane is kept and worked by priority. Regenerate: `npm run suggestions`.

- **4565** raw suggestions archived (`archive.tsv`, append-only, CI checks nothing is ever removed)
- **3535** distinct after merging repeats (`map.tsv`)
- possibly already done (a later commit matches; check before taking): 42
- next (P0) 0 · open 3214 · claimed 8 · done 267 · rejected 20 · dup 2

## Work cycle (LEAD decided 2026-12-07)
- **Intake:** lanes write ideas as `Suggestions:` in HANDOFF (as before). Viktor's own ideas: LEAD writes them to `owner-ideas.md` (they rank first). Nothing else to do — the generator picks everything up.
- **Owner questions:** LEAD brings the top `ASK` rows to Viktor 10 at a time, each with a recommended answer ("ок" = accept all). Answers go to `docs/DECISIONS.md` and a `decided` status line; the work they unlock becomes P0 for the right lane.
- **Distribution:** LEAD re-picks P0 after each owner batch and at least daily — max 3 P0 per lane, in order. Lanes pull: queue first, then P0, then top P1.
- **Done:** a row is `done` only with a merged PR / commit in the note. LEAD spot-checks done rows in the game and reopens with a note if it is not really there.

## Lanes — last commit on main (idle lanes leave their P0 waiting)
| lane | last commit | what |
|---|---|---|
| LEAD | 2026-12-10 00:30 | LEAD: hold-Make hint until first use (#1074) |
| WORLD | 2026-12-10 10:02 | WORLD claim W78 (stable 🐴 on the reader map, free stalls, toddler pulse) (#1157) |
| COMBAT | 2026-12-10 10:11 | COMBAT S-0c499a1: angry villagers calm down when you walk away (Family/Classic) (#1158) |
| ITEMS | 2026-12-10 10:21 | ITEMS I-G8: food-chain polish (food days on the chain card, run keeps the village fed, kid |
| LIVEOPS | 2026-12-10 10:16 | LIVEOPS S-2e1101b: /health counts busy minutes of the last 24 h (#1160) |
| Grok/Cursor | 2026-12-08 22:38 | Grok API run integrated; sawmill merge and ferry bell fixed (#845) |
| ChatGPT/art | 2026-12-10 00:47 | ChatGPT UI icons in the equipment screen (#1079) |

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
| S-d6cf770 | P0 | 9 | WORLD | claimed (WORLD) | 2 | 2026-12-10 | tap a 🐴 on the kid (reader) map shows the stable name card like villages |
| S-a3f9d80 | P0 | 8 | COMBAT | claimed (claude5) | 2 | 2026-12-09 | the same line for a broken bow once bows block when broken (ITEMS rule) |
| S-20d2757 | P0 | 7 | WORLD | claimed (WORLD) | 2 | 2026-12-10 | a soft pulse on the 🐴 of the stable where the toddler own horse stands |
| S-497d288 | P0 | 7 | WORLD | claimed (WORLD) | 2 | 2026-12-10 | 🐴 count of free stalls for the 9-year-old map |
| S-a1768ba | P0 | 6 | WORLD | claimed (claude3) | 1 | 2026-12-09 | WORLD: triangle budget per scene for the phone tier (target <= 350k): LOD / cull the trees and vegetation first (the camp and forest rows) |
| S-39eed57 | P0 | 1 | LIVEOPS | claimed (claude5-liveops) | 2 | 2026-12-08 | run d1-live in CI against the node server (it needs no wrangler) |
| S-f0fdc3f | P0 | 1 | LIVEOPS | claimed (claude5-liveops) | 2 | 2026-12-08 | d1-live against the Node server in CI so the multiplayer flow is checked on every push |

## P1 by lane

### LEAD (34)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-80aa971 | P1 | 9 | LEAD | open | 1 | 2026-12-08 | run the 'Restore a family world' Action on a throwaway room — needs workflow dispatch, which this session cannot do (asked LEAD) |
| S-f8d1b6b | P1 | 9 | LEAD | open | 1 | 2026-12-08 | auto world snapshot before every save migration + one-tap restore _(maybe done: 40c2642)_ |
| S-08589ca | P1 | 9 | LEAD | open | 6 | 2026-12-03 | preserve mobile readability/skip and co-op state. Queue continuation paused at owner's request to prioritize dramaturgy |
| S-920fdcf | P1 | 8 | LEAD | open | 2 | 2026-12-10 | same device-local seen list for the hotbar broken-tool flash (LEAD) |
| S-09b0163 | P1 | 8 | LEAD | open | 3 | 2026-12-08 | a kid-profile wording («Ты стал метче!») |
| S-3ef6fdf | P1 | 8 | LEAD | open | 3 | 2026-12-08 | hint-scope could export a tiny registerHint(key) for other lanes |
| S-659b567 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | SQ4 (AI Jacqueline as squire from the family store) when the owner has played SQ3 on two phones (LEAD) |
| S-6cc958a | P1 | 8 | LEAD | open | 3 | 2026-12-08 | Family: Adam hands the kit if one is in the family store |
| S-b3df4bc | P1 | 8 | LEAD | open | 2 | 2026-12-08 | red-free: the ring turns warm white in the perfect window |
| S-db59e38 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | a second, optional «⛴ by ferry» button if the owner wants boat rides for the kids |
| S-3ae141c | P1 | 8 | LEAD | open | 1 | 2026-12-07 | Family: a one-tap 'make 5' for kids with a parent cap |
| S-eaf8025 | P1 | 8 | LEAD | open | 1 | 2026-12-07 | a Family hint line when nets bounce off (golem hide / thorn spores / guardian mist), RU/EN |
| S-529b4c5 | P1 | 7 | LEAD | open | 2 | 2026-12-10 | show in the parent panel which first fights are done |
| S-6e1bee6 | P1 | 7 | LEAD | open | 2 | 2026-12-10 | reset all one-time hints from the parent menu |
| S-c488e18 | P1 | 7 | LEAD | open | 2 | 2026-12-10 | RENDER: a small 💢 over an angry villager's head so kids see who is cross |
| S-d48c931 | P1 | 7 | LEAD | open | 2 | 2026-12-10 | a toddler-short version of both lines |
| S-4fdda45 | P1 | 7 | LEAD | open | 1 | 2026-12-09 | sim hold: freeze the speaker's task while talking |
| S-65656ac | P1 | 7 | LEAD | open | 2 | 2026-12-09 | after the first real run, one before/after pair (same link, same phone) to prove a GPU-load change really moved FPS |
| S-84907c5 | P1 | 7 | LEAD | open | 2 | 2026-12-09 | the squire could say it instead for kids |
| S-99003f2 | P1 | 7 | LEAD | open | 2 | 2026-12-09 | 1) first real run on Viktor's Mac |
| S-ba70d74 | P1 | 7 | LEAD | open | 2 | 2026-12-09 | a Brake tap that also stops the follow-me string |
| S-d07986d | P1 | 7 | LEAD | open | 2 | 2026-12-09 | a recent-searches chip row for kids' parents |
| S-de2ed61 | P1 | 7 | LEAD | open | 2 | 2026-12-09 | tap a result row to open that member's list (LEAD member-storage) |
| S-094adce | P1 | 7 | LEAD | open | 2 | 2026-12-08 | the pile-owner tag (S-03cb5b1) could say 'free to take' once released _(maybe done: 1b6e797)_ |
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

### WORLD (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-6e54adb | P1 | 8 | WORLD | open | 1 | 2026-12-10 | a VoiceOver pass over the horse bar on the iPhone (owner) |
| S-bc4f44a | P1 | 7 | WORLD | open | 2 | 2026-12-10 | WORLD: a dropped crate pile could carry the village's name so the owner sees whose goods they are |

### COMBAT (4)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-7e39a1e | P1 | 8 | COMBAT | open | 6 | 2026-12-06 | craft the bow from wood + fibre at the workbench, arrows from wood + flint + feathers |
| S-7e4fa8e | P1 | 7 | COMBAT | open | 2 | 2026-12-10 | the parent panel could list which first-fight cards each person has seen |
| S-353d8e6 | P1 | 7 | COMBAT | open | 2 | 2026-12-09 | phone check of draw calls near a dungeon |
| S-2b06733 | P1 | 7 | COMBAT | open | 2 | 2026-12-08 | the first fight could also slow telegraphs a little (Family already 1.2 s) |

### ITEMS (14)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-4cb610e | P1 | 9 | ITEMS | open | 1 | 2026-12-08 | ITEMS: items-ui.ts rule "#hud:has(#tf-gear) #panel:has(.inv-sum)" is now dead for the bag, drop it when you touch that file (hud.ts hook lines: 8, inside LEAD blocks) |
| S-bda848c | P1 | 9 | ITEMS | open | 1 | 2026-12-07 | Hardcore: a broken-down workshop can be robbed of its box only by its owner group |
| S-47d16ba | P1 | 9 | ITEMS | open | 4 | 2026-12-06 | on PC, the crate footer could read "Tap an item to move it · Shift+click: whole stack" |
| S-d5c927f | P1 | 8 | ITEMS | open | 1 | 2026-12-10 | a kid tap on the tag could open Repair straight away |
| S-57e0122 | P1 | 8 | ITEMS | open | 1 | 2026-12-08 | WIRE THE LABS INTO THE GAME in this order of value for the family: (a) NPC faces + regional village buildings (755/756) into villages, (b) interiors (761) into houses, (c |
| S-7506f03 | P1 | 8 | ITEMS | open | 3 | 2026-12-08 | one left-rail layout owner (vitals, coins, rank, gather, chat, dock) instead of per-chip pixel offsets — this is the 4th overlap fix on that column |
| S-9554508 | P1 | 8 | ITEMS | open | 1 | 2026-12-08 | price hint chip: "other stalls here ask N" so a child learns to compare |
| S-9aa9bff | P1 | 8 | ITEMS | open | 3 | 2026-12-08 | tap a row to open that item's chain |
| S-1228efe | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | still open for owners: items-b4/b4-transfer offer tap, items-id6/ie2/ie5, m-multiplayer bubble, m5-online, r9-art portrait, t22 camera swipe in a family room |
| S-d46241f | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid tiles could speak the item name on tap (existing voice lines?) |
| S-6587829 | P1 | 7 | ITEMS | open | 1 | 2026-12-10 | locked/broken icons for grade-locked and broken gear rows |
| S-d8bafaf | P1 | 7 | ITEMS | open | 1 | 2026-12-10 | same chip on a broken Worn-tab row (ITEMS) |
| S-558d8eb | P1 | 7 | ITEMS | open | 2 | 2026-12-09 | the child's first-craft list as a printable family-book page |
| S-593d984 | P1 | 7 | ITEMS | open | 2 | 2026-12-08 | the tag could be a button to the repair panel (tap = go repair) |

### ART (3)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-54a036b | P1 | 9 | ART | open | 1 | 2026-12-08 | freeze a shared Golden Scene camera/action replay contract for matched visual and frame-time comparison |
| S-07c7e30 | P1 | 9 | ART | open | 6 | 2026-12-03 | define visual acceptance at 24/48px and 956x440 |
| S-cbc4ab3 | P1 | 8 | ART | open | 3 | 2026-12-08 | the toddler profile: an icon-only legend (👣 out of the circle) |

### LIVEOPS (1)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-74384f6 | P1 | 9 | LIVEOPS | open | 1 | 2026-12-10 | the owner's health page could colour the number (0 green, 1–10 amber, more red) |

### Grok (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-6131f17 | P1 | 8 | Grok | open | 1 | 2026-12-07 | GROK: tell kids why — a one-line hint under the row («She can join any time from the Team menu») |
| S-dec47ba | P1 | 8 | Grok | open | 1 | 2026-12-07 | a Team-menu hint: when she is home, show “Jacqueline is at home” instead of hiding her completely, so the kid knows she can come back |

## Waiting for the owner (Viktor) — top 40 of 106
AI lanes cannot take these. LEAD brings them to Viktor in small batches and records his answer as a status line.
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-d12e368 | ASK | 11 | ITEMS | open | 1 | 2026-12-08 | standing per FAMILY member is one shared number today (relations.player): a child's own friendships need a per-member relation (ITEMS / WORLD save change, ask the owner) |
| S-66360f3 | ASK | 11 | LEAD | open | 1 | 2026-12-06 | Viktor: tap QA → «Застрял» when it happens — the report carries the position, I add it as a regression |
| S-a07fb34 | ASK | 10 | LEAD | open | 1 | 2026-12-06 | ask Viktor for a new iPhone screenshot to confirm no overlap with real safe-area insets |
| S-12f0b19 | ASK | 9 | ITEMS | open | 1 | 2026-12-09 | crafting journal (first craft of each recipe, date, maker) needs a GameState field + save slice: an ITEMS/save-owner call |
| S-9b3fb75 | ASK | 9 | LEAD | open | 2 | 2026-12-07 | mirror P0 + ASK to GitHub Issues so Viktor sees them on the phone |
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
| S-3a2daaf | ASK | 8 | COMBAT | open | 1 | 2026-12-06 | owner: OK to let the sling aim in Family (stagger + calm only, stones free)? |
| S-4aabe8b | ASK | 8 | LEAD | open | 1 | 2026-12-06 | owner to confirm LITE as the iPhone default (one tap to Full is remembered) |
| S-9c0607a | ASK | 8 | LEAD | open | 1 | 2026-12-06 | owner sends one Windows FPS number (HUD shows it) to fill the table |
| S-ce7660c | ASK | 8 | LEAD | open | 1 | 2026-12-06 | ask Viktor to confirm on the iPhone at Lakeside |
| S-6591c58 | ASK | 8 | LEAD | open | 1 | 2026-12-05 | Lead/owner: L12 (minimap opener, copy-save button, build tabs) and L16 remain unclaimed |
| S-f7c2d26 | ASK | 8 | COMBAT | open | 1 | 2026-12-05 | Viktor: COMBAT queue K1–K10 + audits done — next priorities? (Note: Grok G13 already added the Team Guard button for the K9 order; main-red after G47 was fixed in cb18bc3 |
| S-2383702 | ASK | 8 | LEAD | open | 1 | 2026-12-04 | equipment/equipQ are world-shared, not in SLICE_KEYS (pre-existing MP bug, hot-file owner should move them per player) |
| S-5bca1b1 | ASK | 8 | LEAD | open | 1 | 2026-12-04 | Viktor: on old rooms the shared worn set goes to whoever was on top at save — OK, or should it go to the host? (decision needed, nothing is lost either way) |
| S-ee9e839 | ASK | 7 | LEAD | open | 2 | 2026-12-09 | Viktor: run WD-2-3-HOWTO A (Mac, 30 min) first — it needs no signing |
| S-11b121a | ASK | 7 | LEAD | open | 1 | 2026-12-05 | owner: is 300 xp for rank 5 the right pace for the family (≈ 300 logs or 300 crafted tools) |
| S-1d7053f | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: anything in RU that reads odd to the 9-year-old — tell us the screen |
| S-31d144a | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: if 1.1 feels too small for the toddler, the other fix is moving orb positions 8 px apart in style.css (Grok note) |
| S-46da8f7 | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: are the RU words OK for a 9-year-old (e.g. «Перерыв понятен», «Видимость кнопок»)? |
| S-7b8f339 | ASK | 7 | WORLD | open | 1 | 2026-12-05 | Viktor or Grok: one device A/B on the iPhone (?world=2 vs ?world=2&terrain=uniform, Settings → FPS) would settle real hitch p95 |
| S-7af0dcc | ASK | 7 | LEAD | open | 1 | 2026-12-03 | owner listen to ?audiolab=1 on phone (51 Foley variants) |
| S-ecbe598 | ASK | 6 | LEAD | open | 1 | 2026-12-09 | Viktor runs WD-2/3 main + golden runs |
| S-2057214 | ASK | 6 | ITEMS | open | 1 | 2026-12-08 | owner: do you want a little inertia + a spooking horse (courage / turn / accel then act)? Without it half of the gear stats stay decoration |
| S-2a99656 | ASK | 6 | LEAD | open | 1 | 2026-12-08 | LEAD could ask the owner question 1 (real transfer vs pre-filled pouch) in the next batch |
| S-36759df | ASK | 6 | ITEMS | open | 1 | 2026-12-08 | owner P1 staged crafting of ten items with existing mastery XP and maker mark |
| S-446a1c1 | ASK | 6 | LEAD | open | 1 | 2026-12-08 | on-device overlay: calls per owner in the QA panel (same split, no headless guess) |
| S-61580e9 | ASK | 6 | LEAD | open | 1 | 2026-12-08 | owner P0 actual NPC equipment sockets and ground/shadow alignment |
| S-ccefe5d | ASK | 6 | LEAD | open | 1 | 2026-12-08 | owner P0 diagnose root displacement vs foot drift on v1/v2 slopes, record videos |
| S-ded9124 | ASK | 6 | LEAD | open | 1 | 2026-12-08 | owner P1 starter T1–T5 and T2–T3 quest armour with coverage view and material-realistic grade differences |
| S-f0f9bea | ASK | 6 | LEAD | open | 1 | 2026-12-08 | OWNER idea 18 (dialogue as subtitles, story told by cutscenes and NPC / hero actions) needs a design pass with the story lane: list every dialogue window and mark which b |
| S-4bab88a | ASK | 6 | LEAD | open | 1 | 2026-12-07 | owner check: pack saddle now worth ~31 base (traders pay more) — confirm that feels right |

## Open count by lane
| lane | P1 | P2 | P3 |
|---|---|---|---|
| LEAD | 34 | 163 | 1399 |
| WORLD | 2 | 14 | 348 |
| COMBAT | 4 | 9 | 238 |
| ITEMS | 14 | 25 | 358 |
| ART | 3 | 22 | 225 |
| AUDIO | 0 | 3 | 40 |
| LIVEOPS | 1 | 1 | 43 |
| Grok | 2 | 3 | 157 |
