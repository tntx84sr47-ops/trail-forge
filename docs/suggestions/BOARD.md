# Suggestions board (generated — do not edit by hand)

Owner 2026-12-07: every Suggestion from every lane is kept and worked by priority. Regenerate: `npm run suggestions`.

- **4306** raw suggestions archived (`archive.tsv`, append-only, CI checks nothing is ever removed)
- **3336** distinct after merging repeats (`map.tsv`)
- possibly already done (a later commit matches; check before taking): 53
- next (P0) 1 · open 3073 · claimed 4 · done 219 · rejected 13 · dup 2

## Work cycle (LEAD decided 2026-12-07)
- **Intake:** lanes write ideas as `Suggestions:` in HANDOFF (as before). Viktor's own ideas: LEAD writes them to `owner-ideas.md` (they rank first). Nothing else to do — the generator picks everything up.
- **Owner questions:** LEAD brings the top `ASK` rows to Viktor 10 at a time, each with a recommended answer ("ок" = accept all). Answers go to `docs/DECISIONS.md` and a `decided` status line; the work they unlock becomes P0 for the right lane.
- **Distribution:** LEAD re-picks P0 after each owner batch and at least daily — max 3 P0 per lane, in order. Lanes pull: queue first, then P0, then top P1.
- **Done:** a row is `done` only with a merged PR / commit in the note. LEAD spot-checks done rows in the game and reopens with a note if it is not really there.

## Lanes — last commit on main (idle lanes leave their P0 waiting)
| lane | last commit | what |
|---|---|---|
| LEAD | 2026-12-09 10:50 | LEAD queue: HORSE-2 4b+4c, GLTF-CI, bench mentor, pre-migration copy, boss pile release, b |
| WORLD | 2026-12-09 01:09 | WORLD M1d: optional Golden bench (web ?bench=1&golden=1, Godot --golden) on the same expor |
| COMBAT | 2026-12-08 21:53 | COMBAT S-d47587d: a dust ring at the boss feet when it shakes into a new phase (#840) |
| ITEMS | 2026-12-09 08:48 | ITEMS C2-8: maker's mark with name, title and craft on the item card (#979) |
| LIVEOPS | 2026-12-08 16:59 | LIVEOPS: inbox note — lead-gather-broken green again after #769 (#771) |
| Grok/Cursor | 2026-12-08 22:38 | Grok API run integrated; sawmill merge and ferry bell fixed (#845) |
| ChatGPT/art | 2026-12-09 19:58 | ART-INT-4: live-art audit script and doc; ART-INT-5 dropped as duplicate of #1007 (#1014) |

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
| S-a6f7513 | P0 | 5 | COMBAT | claimed (claude5) | 2 | 2026-12-08 | the HUD could show the draw ring on the Fire button for the sling too |
| S-d037c76 | P0 | 5 | COMBAT | claimed (claude5) | 2 | 2026-12-08 | intro lines for the Mirror Keeper and the Turtle (puzzle bosses) |
| S-f4b6f34 | P0 | 5 | COMBAT | claimed (claude5) | 2 | 2026-12-08 | count first fights per mode (Hardcore first fight bold again) |

## P1 by lane

### LEAD (40)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-4ea0a71 | P1 | 14 | LEAD | open | 1 | 2026-12-08 | starting capital for everyone: every family member (not only the player) and every village treasury starts with a reasonable sum (done: shared/start-capital.ts) |
| S-8dbca3c | P1 | 12 | LEAD | open | 1 | 2026-12-08 | quests and dialogue: text only as subtitles at the bottom (a transcript); the story itself is told by cutscenes and, more often, by NPCs and the hero acting in the world  |
| S-278aeb0 | P1 | 10 | LEAD | open | 2 | 2026-12-09 | a brief red flash on the hotbar slot together with the line, pointing where to tap |
| S-32e541c | P1 | 10 | LEAD | open | 5 | 2026-12-06 | Family tip card "wolves take turns — step back while one winds up" |
| S-80aa971 | P1 | 9 | LEAD | open | 1 | 2026-12-08 | run the 'Restore a family world' Action on a throwaway room — needs workflow dispatch, which this session cannot do (asked LEAD) |
| S-f8d1b6b | P1 | 9 | LEAD | open | 1 | 2026-12-08 | auto world snapshot before every save migration + one-tap restore _(maybe done: 40c26421)_ |
| S-08589ca | P1 | 9 | LEAD | open | 6 | 2026-12-03 | preserve mobile readability/skip and co-op state. Queue continuation paused at owner's request to prioritize dramaturgy |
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
| S-4fdda45 | P1 | 7 | LEAD | open | 1 | 2026-12-09 | sim hold: freeze the speaker's task while talking |
| S-5743186 | P1 | 7 | LEAD | open | 2 | 2026-12-09 | Parental has 19 controls on one page: sections with a summary line and a "show advanced" fold |
| S-5dda9be | P1 | 7 | LEAD | open | 2 | 2026-12-09 | Family: a gentle «she is getting worn» line at 10 % so the kid repairs before it breaks |
| S-65656ac | P1 | 7 | LEAD | open | 2 | 2026-12-09 | after the first real run, one before/after pair (same link, same phone) to prove a GPU-load change really moved FPS |
| S-84907c5 | P1 | 7 | LEAD | open | 2 | 2026-12-09 | the squire could say it instead for kids |
| S-99003f2 | P1 | 7 | LEAD | open | 2 | 2026-12-09 | 1) first real run on Viktor's Mac |
| S-abd6077 | P1 | 7 | LEAD | open | 2 | 2026-12-09 | a tap on a short village name could show it in full too |
| S-b41235e | P1 | 7 | LEAD | open | 1 | 2026-12-09 | before claiming an integration block, grep main for the module name (I skipped this and lost an hour) |
| S-ba70d74 | P1 | 7 | LEAD | open | 2 | 2026-12-09 | a Brake tap that also stops the follow-me string |
| S-d07986d | P1 | 7 | LEAD | open | 2 | 2026-12-09 | a recent-searches chip row for kids' parents |
| S-de2ed61 | P1 | 7 | LEAD | open | 2 | 2026-12-09 | tap a result row to open that member's list (LEAD member-storage) |
| S-094adce | P1 | 7 | LEAD | open | 2 | 2026-12-08 | the pile-owner tag (S-03cb5b1) could say 'free to take' once released _(maybe done: 1b6e7974)_ |
| S-12097b3 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | release an owned pile to everyone after N minutes (owner offline) |
| S-1b2fa6e | P1 | 7 | LEAD | open | 4 | 2026-12-08 | the ring colour by mode (Classic a cooler amber) |
| S-23ab817 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | stars a touch larger on the Low graphics tier |
| S-32697db | P1 | 7 | LEAD | open | 2 | 2026-12-08 | toddler profile: hide the number, keep "again!" |
| S-337d093 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | rematch reward hint in the card ("+1 trophy") |
| S-40dd5cd | P1 | 7 | LEAD | open | 2 | 2026-12-08 | show 'grown-ups only' on the earthworks button for kids instead of a refusal |
| S-427ae86 | P1 | 7 | LEAD | open | 4 | 2026-12-08 | the ring could pulse once when it closes |
| S-4b724ce | P1 | 7 | LEAD | open | 2 | 2026-12-08 | Family: the kid profile line in simpler words |
| S-4dddb43 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | tap anywhere on the 3D view to go to the next line (the strip is small now) |

### COMBAT (5)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-1c7e8f9 | P1 | 8 | COMBAT | open | 3 | 2026-12-09 | a gift from the squire (squireGive, COMBAT) could write the same act so kids see it too |
| S-a3f9d80 | P1 | 8 | COMBAT | open | 2 | 2026-12-09 | the same line for a broken bow once bows block when broken (ITEMS rule) |
| S-7e39a1e | P1 | 8 | COMBAT | open | 6 | 2026-12-06 | craft the bow from wood + fibre at the workbench, arrows from wood + flint + feathers |
| S-353d8e6 | P1 | 7 | COMBAT | open | 2 | 2026-12-09 | phone check of draw calls near a dungeon |
| S-2b06733 | P1 | 7 | COMBAT | open | 2 | 2026-12-08 | the first fight could also slow telegraphs a little (Family already 1.2 s) |

### ITEMS (10)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-4cb610e | P1 | 9 | ITEMS | open | 1 | 2026-12-08 | ITEMS: items-ui.ts rule "#hud:has(#tf-gear) #panel:has(.inv-sum)" is now dead for the bag, drop it when you touch that file (hud.ts hook lines: 8, inside LEAD blocks) |
| S-bda848c | P1 | 9 | ITEMS | open | 1 | 2026-12-07 | Hardcore: a broken-down workshop can be robbed of its box only by its owner group |
| S-47d16ba | P1 | 9 | ITEMS | open | 4 | 2026-12-06 | on PC, the crate footer could read "Tap an item to move it · Shift+click: whole stack" |
| S-57e0122 | P1 | 8 | ITEMS | open | 1 | 2026-12-08 | WIRE THE LABS INTO THE GAME in this order of value for the family: (a) NPC faces + regional village buildings (755/756) into villages, (b) interiors (761) into houses, (c |
| S-7506f03 | P1 | 8 | ITEMS | open | 3 | 2026-12-08 | one left-rail layout owner (vitals, coins, rank, gather, chat, dock) instead of per-chip pixel offsets — this is the 4th overlap fix on that column |
| S-751d910 | P1 | 8 | ITEMS | open | 2 | 2026-12-08 | S-stablefix the Stable's broken slot could show a «🔧 починить» button that opens repair |
| S-9554508 | P1 | 8 | ITEMS | open | 1 | 2026-12-08 | price hint chip: "other stalls here ask N" so a child learns to compare |
| S-9aa9bff | P1 | 8 | ITEMS | open | 3 | 2026-12-08 | tap a row to open that item's chain |
| S-1228efe | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | still open for owners: items-b4/b4-transfer offer tap, items-id6/ie2/ie5, m-multiplayer bubble, m5-online, r9-art portrait, t22 camera swipe in a family room |
| S-d46241f | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid tiles could speak the item name on tap (existing voice lines?) |

### ART (3)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-54a036b | P1 | 9 | ART | open | 1 | 2026-12-08 | freeze a shared Golden Scene camera/action replay contract for matched visual and frame-time comparison |
| S-07c7e30 | P1 | 9 | ART | open | 6 | 2026-12-03 | define visual acceptance at 24/48px and 956x440 |
| S-cbc4ab3 | P1 | 8 | ART | open | 3 | 2026-12-08 | the toddler profile: an icon-only legend (👣 out of the circle) |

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
| S-55b75e3 | ASK | 8 | ITEMS | open | 1 | 2026-12-09 | likely first fixes (to confirm with the A/B): undergrowth stops casting shadows (49k triangles of ground plants nobody sees shadows of), tree shadows only for the nearest |
| S-981dbd1 | ASK | 8 | COMBAT | open | 1 | 2026-12-09 | COMBAT/WORLD: a single owner for 'what do I tap now' on foot (Mount/Call, Action, Team) so buttons stop being decided in five places |
| S-283ec15 | ASK | 8 | LIVEOPS | open | 1 | 2026-12-08 | CALL WITH VIKTOR: server-enforced Hardcore age gate (parent PIN, signed token; resume never auto-joins Hardcore) |
| S-65eb597 | ASK | 8 | LEAD | open | 3 | 2026-12-08 | Jolt hero default still waits for Viktor (?phys=1) |
| S-7c11316 | ASK | 8 | LEAD | open | 1 | 2026-12-08 | owner P0 Adam catch-up acceleration/speed/endurance with measured gait, keep Family safety |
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
| LEAD | 40 | 153 | 1304 |
| WORLD | 0 | 17 | 334 |
| COMBAT | 5 | 11 | 232 |
| ITEMS | 10 | 29 | 340 |
| ART | 3 | 23 | 215 |
| AUDIO | 0 | 2 | 39 |
| LIVEOPS | 0 | 1 | 47 |
| Grok | 2 | 4 | 156 |
