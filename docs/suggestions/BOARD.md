# Suggestions board (generated — do not edit by hand)

Owner 2026-12-07: every Suggestion from every lane is kept and worked by priority. Regenerate: `npm run suggestions`.

- **3300** raw suggestions archived (`archive.tsv`, append-only, CI checks nothing is ever removed)
- **2586** distinct after merging repeats (`map.tsv`)
- possibly already done (a later commit matches; check before taking): 99
- next (P0) 1 · open 2418 · claimed 4 · done 127 · rejected 10 · dup 2

## Work cycle (LEAD decided 2026-12-07)
- **Intake:** lanes write ideas as `Suggestions:` in HANDOFF (as before). Viktor's own ideas: LEAD writes them to `owner-ideas.md` (they rank first). Nothing else to do — the generator picks everything up.
- **Owner questions:** LEAD brings the top `ASK` rows to Viktor 10 at a time, each with a recommended answer ("ок" = accept all). Answers go to `docs/DECISIONS.md` and a `decided` status line; the work they unlock becomes P0 for the right lane.
- **Distribution:** LEAD re-picks P0 after each owner batch and at least daily — max 3 P0 per lane, in order. Lanes pull: queue first, then P0, then top P1.
- **Done:** a row is `done` only with a merged PR / commit in the note. LEAD spot-checks done rows in the game and reopens with a note if it is not really there.

## Lanes — last commit on main (idle lanes leave their P0 waiting)
| lane | last commit | what |
|---|---|---|
| LEAD | 2026-12-08 12:53 | LEAD S-e17e9e9 + S-052cb51: one-time hints per person (swap at profile start) and they tra |
| WORLD | 2026-12-08 13:01 | WORLD claim: S-5488549 broken horse gear in the Stable (#702) |
| COMBAT | 2026-12-08 13:09 | COMBAT S-3f80030: «your aim improved» line at each marksman rank (#703) |
| ITEMS | 2026-12-07 10:49 | ITEMS I-F1+F2: production board (every workshop, blockers with fixes, honest profit) (#498 |
| LIVEOPS | 2026-12-08 12:32 | LIVEOPS: claim S-5951608 (adults-only plate on auto-enter refusal) (#692) |
| Grok/Cursor | 2026-12-07 01:36 | J1 start screen: Bring a companion? (default off) for online rooms and offline worlds; war |
| ChatGPT/art | 2026-12-07 05:40 | LEAD: integrate ChatGPT #366 block upgrade (wood > stone > metal) (#445) |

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
| S-5951608 | P0 | 9 | LIVEOPS | claimed (claude5-liveops) | 2 | 2026-12-08 | the child's own phone: on a hello auto-enter refusal (not via the start screen) show the same 'adults only' plate — today that error has no toast outside the start flow |
| S-5488549 | P0 | 8 | WORLD | claimed (claude3) | 2 | 2026-12-08 | the horse tack slots (HORSE-2) could reuse broken-worn-css |
| S-537b18f | P0 | 7 | WORLD | claimed (claude3) | 2 | 2026-12-08 | a few drifting leaves / foam on the river ribbon so the kids SEE which way it flows |
| S-6b0a502 | P0 | 7 | COMBAT | claimed (COMBAT) | 2 | 2026-12-08 | COMBAT: register new one-time hint keys in hint-scope HINT_KEYS (and in hint-reset ONE_TIME_HINT_KEYS) — one list would be better: hint-reset could import HINT_KEYS |
| S-f72b4e2 | P0 | 6 | COMBAT | claimed (COMBAT) | 3 | 2026-12-08 | the same for the blowpipe reload ready |
| S-210427c | P0 | 5 | COMBAT | claimed (COMBAT) | 2 | 2026-12-08 | the line could name the tool in hand only (sling or bow) |
| S-a94c516 | P0 | 5 | COMBAT | claimed (COMBAT) | 2 | 2026-12-08 | a small star per dizzy hit over the boss |

## P1 by lane

### LEAD (33)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-31860ac | P1 | 10 | LEAD | open | 3 | 2026-12-08 | chat panel (room / social shell): put the phrase row above the log so it is visible without scrolling at 956x440 (panel owner) |
| S-32e541c | P1 | 10 | LEAD | open | 5 | 2026-12-06 | Family tip card "wolves take turns — step back while one winds up" |
| S-629cf59 | P1 | 9 | LEAD | open | 2 | 2026-12-08 | the story card covers the centre of the screen on the first minutes — a smaller card at 956x440 would help every shot and the kids |
| S-80aa971 | P1 | 9 | LEAD | open | 1 | 2026-12-08 | run the 'Restore a family world' Action on a throwaway room — needs workflow dispatch, which this session cannot do (asked LEAD) |
| S-fb5ceb8 | P1 | 9 | LEAD | open | 2 | 2026-12-08 | clear tf.b1.lastTry with the parent hint reset for a new child |
| S-08589ca | P1 | 9 | LEAD | open | 5 | 2026-12-03 | preserve mobile readability/skip and co-op state. Queue continuation paused at owner's request to prioritize dramaturgy |
| S-0519d4d | P1 | 8 | LEAD | open | 2 | 2026-12-08 | LEAD: clean up orphan worlds made by bug |
| S-659b567 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | SQ4 (AI Jacqueline as squire from the family store) when the owner has played SQ3 on two phones (LEAD) |
| S-7be257d | P1 | 8 | LEAD | open | 1 | 2026-12-08 | a one-tap Ledger screen (income, costs, sold goods) in plain RU/EN for the family brand |
| S-db59e38 | P1 | 8 | LEAD | open | 1 | 2026-12-08 | a second, optional «⛴ by ferry» button if the owner wants boat rides for the kids |
| S-3ae141c | P1 | 8 | LEAD | open | 1 | 2026-12-07 | Family: a one-tap 'make 5' for kids with a parent cap |
| S-3b396b9 | P1 | 8 | LEAD | open | 1 | 2026-12-07 | tap a member row → their storage list (parents help kids find things) |
| S-eaf8025 | P1 | 8 | LEAD | open | 1 | 2026-12-07 | a Family hint line when nets bounce off (golem hide / thorn spores / guardian mist), RU/EN |
| S-70d2956 | P1 | 8 | LEAD | open | 1 | 2026-12-06 | Family: a one-line hint «караван приходит каждые 5 мин» under an empty side |
| S-12097b3 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | release an owned pile to everyone after N minutes (owner offline) |
| S-23ab817 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | stars a touch larger on the Low graphics tier |
| S-2af7c87 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | a cheer counter «бревна обогнаны: 3» in the kid's profile |
| S-32697db | P1 | 7 | LEAD | open | 2 | 2026-12-08 | toddler profile: hide the number, keep "again!" |
| S-337d093 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | rematch reward hint in the card ("+1 trophy") |
| S-40dd5cd | P1 | 7 | LEAD | open | 2 | 2026-12-08 | show 'grown-ups only' on the earthworks button for kids instead of a refusal |
| S-4b724ce | P1 | 7 | LEAD | open | 2 | 2026-12-08 | Family: the kid profile line in simpler words |
| S-4fbab75 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | a Family 'what is hidden here' line in Settings for parents |
| S-6069e54 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | a client counter of geometry uploads in ?fps=1 to see hitches on the phone |
| S-69d3fb1 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | list which hints were seen in the parent panel |
| S-7c0911d | P1 | 7 | LEAD | open | 2 | 2026-12-08 | the hint hides by a 300 ms poll when a dialog opens — a dialog-open event would hide it at once |
| S-7e1a99e | P1 | 7 | LEAD | open | 2 | 2026-12-08 | the tag in the owner's colour from the roster |
| S-91ee491 | P1 | 7 | LEAD | open | 1 | 2026-12-08 | shadow box could follow the hero instead of the camera (saves ~10 m of margin) |
| S-96b2d18 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | count 'stepped aside in time' as a small family-tip achievement |
| S-9d82f5a | P1 | 7 | LEAD | open | 1 | 2026-12-08 | add 'Red main alarm' itself to LEAD's daily check |
| S-a891a3c | P1 | 7 | LEAD | open | 2 | 2026-12-08 | a small «👤 Dad · adult» line in the pause menu so a parent sees which rules are on |
| S-ad1d763 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | a gentle 'step aside' voice line / toast if the kid stands inside the strip (inFallZone is ready) |
| S-b08af00 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | before today — /admin list of rooms hosted by one player never entered (no members) — only with the owner's OK, never automatic |
| S-b14dc34 | P1 | 7 | LEAD | open | 2 | 2026-12-08 | a one-tap «make bolder» button in the banner itself (needs a hot-file hook) |

### WORLD (4)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-969211c | P1 | 10 | WORLD | open | 2 | 2026-12-08 | S-7480564 next (LEAD): a family goal bar «save 120 🪙 for a horse» fed by the family store _(maybe done: 2a446049)_ |
| S-3c89c35 | P1 | 7 | WORLD | open | 2 | 2026-12-08 | show Adam / Jacqueline on the child map too |
| S-55978ea | P1 | 7 | WORLD | open | 2 | 2026-12-08 | WORLD: rest-stop bakes per 250 m cell (−2 at camp) only if the frame grows |
| S-b77514b | P1 | 7 | WORLD | open | 2 | 2026-12-08 | WORLD queue is empty: the Jolt hero default and earthworks wait for Viktor's answers |

### COMBAT (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-7e39a1e | P1 | 8 | COMBAT | open | 5 | 2026-12-06 | craft the bow from wood + fibre at the workbench, arrows from wood + flint + feathers |
| S-a9b3ec7 | P1 | 7 | COMBAT | open | 1 | 2026-12-08 | a broken bow/sling on the aim button too |

### ITEMS (16)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-2caeda6 | P1 | 10 | ITEMS | open | 2 | 2026-12-07 | ITEMS: per-person coins need a save migration that splits today's shared coins fairly — propose to owner |
| S-3d2022c | P1 | 9 | ITEMS | open | 1 | 2026-12-08 | hide the coins/score row in Family child mode unless the child opens the bag (saves 27 px on the left) |
| S-4cb610e | P1 | 9 | ITEMS | open | 1 | 2026-12-08 | ITEMS: items-ui.ts rule "#hud:has(#tf-gear) #panel:has(.inv-sum)" is now dead for the bag, drop it when you touch that file (hud.ts hook lines: 8, inside LEAD blocks) |
| S-98c591f | P1 | 9 | ITEMS | open | 1 | 2026-12-08 | ITEMS/COMBAT: the gather hint still says «Дерево · топор · Действие» with a broken axe — say «топор сломан — почините» there |
| S-d911d1c | P1 | 9 | ITEMS | open | 1 | 2026-12-08 | tap on a broken hotbar slot could open the repair panel |
| S-bda848c | P1 | 9 | ITEMS | open | 1 | 2026-12-07 | Hardcore: a broken-down workshop can be robbed of its box only by its owner group |
| S-9554508 | P1 | 8 | ITEMS | open | 1 | 2026-12-08 | price hint chip: "other stalls here ask N" so a child learns to compare |
| S-b4f15e6 | P1 | 8 | ITEMS | open | 2 | 2026-12-08 | ITEMS: the red slash of items-art.ts .it-ico.broken does not show at 32 px on the Worn tab (cause not checked) — look when the lane is back |
| S-1228efe | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | still open for owners: items-b4/b4-transfer offer tap, items-id6/ie2/ie5, m-multiplayer bubble, m5-online, r9-art portrait, t22 camera swipe in a family room |
| S-43c97d3 | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid mode: hide the coins line, show only the chain hint |
| S-d46241f | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid tiles could speak the item name on tap (existing voice lines?) |
| S-ec87e0a | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid mode: farrier button that shoes with one tap when 4 shoes are in the bag |
| S-47d16ba | P1 | 8 | ITEMS | open | 3 | 2026-12-06 | on PC, the crate footer could read "Tap an item to move it · Shift+click: whole stack" |
| S-124bfe4 | P1 | 7 | ITEMS | open | 2 | 2026-12-08 | ITEMS: show the last 5 gifts in the family sheet from the change log |
| S-593d984 | P1 | 7 | ITEMS | open | 2 | 2026-12-08 | the tag could be a button to the repair panel (tap = go repair) |
| S-ac7b2d6 | P1 | 7 | ITEMS | open | 2 | 2026-12-08 | weekly pocket money: a parent sets N coins every game-week to the child (one toggle, off by default) |

### ART (1)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-07c7e30 | P1 | 9 | ART | open | 5 | 2026-12-03 | define visual acceptance at 24/48px and 956x440 |

### LIVEOPS (1)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-90283dc | P1 | 7 | LIVEOPS | open | 2 | 2026-12-08 | LIVEOPS: report-gate can now drop its device-profile special case and read parental.profile like every other rule |

### Grok (3)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-c4d0fad | P1 | 9 | Grok | open | 2 | 2026-12-08 | Grok: the «Chat · tap to open» peek sits on the Woodcutter rank chip at 844x390 (shot lead-family-chip-place-844x390) |
| S-6131f17 | P1 | 8 | Grok | open | 1 | 2026-12-07 | GROK: tell kids why — a one-line hint under the row («She can join any time from the Team menu») |
| S-dec47ba | P1 | 8 | Grok | open | 1 | 2026-12-07 | a Team-menu hint: when she is home, show “Jacqueline is at home” instead of hiding her completely, so the kid knows she can come back |

## Waiting for the owner (Viktor) — top 40 of 90
AI lanes cannot take these. LEAD brings them to Viktor in small batches and records his answer as a status line.
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-66360f3 | ASK | 11 | LEAD | open | 1 | 2026-12-06 | Viktor: tap QA → «Застрял» when it happens — the report carries the position, I add it as a regression |
| S-a07fb34 | ASK | 10 | LEAD | open | 1 | 2026-12-06 | ask Viktor for a new iPhone screenshot to confirm no overlap with real safe-area insets |
| S-9b3fb75 | ASK | 9 | LEAD | open | 2 | 2026-12-07 | mirror P0 + ASK to GitHub Issues so Viktor sees them on the phone |
| S-65eb597 | ASK | 8 | LEAD | open | 3 | 2026-12-08 | Jolt hero default still waits for Viktor (?phys=1) |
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
| S-446a1c1 | ASK | 6 | LEAD | open | 1 | 2026-12-08 | on-device overlay: calls per owner in the QA panel (same split, no headless guess) |
| S-4bab88a | ASK | 6 | LEAD | open | 1 | 2026-12-07 | owner check: pack saddle now worth ~31 base (traders pay more) — confirm that feels right |
| S-524d126 | ASK | 6 | ITEMS | open | 1 | 2026-12-07 | workshop output feeds the village's own stock when nobody claims for a day (NPC use, never deleted — ask owner) |
| S-6012413 | ASK | 6 | LEAD | open | 1 | 2026-12-07 | Viktor or LEAD: set the Worker secret QA_READ_TOKEN once so agents can `qa:pull --list --all` without asking for codes |
| S-60d215b | ASK | 6 | ITEMS | open | 1 | 2026-12-07 | ITEMS: hide the crossbow row in the bag list itself in gentle worlds? (today: shown, not equippable — owner call) |
| S-7f95e7e | ASK | 6 | LEAD | open | 1 | 2026-12-07 | Viktor: delete stale branch claude/world-v2-claim |
| S-89167ad | ASK | 6 | COMBAT | open | 1 | 2026-12-07 | Hardcore bosses KO a level-5 solo adult in 11/15 — confirm with owner it is by design (K6 will look) |
| S-af1cfc1 | ASK | 6 | LEAD | open | 1 | 2026-12-07 | ask owner what 'appears and disappears' (message was cut off) |
| S-de81049 | ASK | 6 | COMBAT | open | 1 | 2026-12-07 | owner: sling lead cap 1.5° → 2.5° would bring the sling near 70 % on a walking animal (decision, not done) |
| S-ec6e057 | ASK | 6 | WORLD | open | 1 | 2026-12-07 | fauna owner: merge horse meshes (camp draw calls, the a2 margin) |
| S-fede846 | ASK | 6 | WORLD | open | 1 | 2026-12-07 | WORLD: decide Jolt hero default after the owner's ?phys=1 try |
| S-ff87911 | ASK | 6 | Grok | open | 1 | 2026-12-07 | GROK G3 / fauna owner: merge the horse's static meshes (22 → a few draw calls each, the biggest camp win left) |
| S-27e4968 | ASK | 6 | LEAD | open | 1 | 2026-12-06 | owner: hitRadius 0.45 if mastery should show at short range too |
| S-335106b | ASK | 6 | WORLD | open | 1 | 2026-12-06 | owner decision: saddlebag 40 kg → ~100 kg (pack horse) |
| S-6633d87 | ASK | 6 | LEAD | open | 1 | 2026-12-06 | owner check — is level 30 meant to be the last step to 75 %? (level weight 0.1) |
| S-8ae6cbd | ASK | 6 | LEAD | open | 1 | 2026-12-06 | Lead: should the lasso on a horse become +trust instead of an instant tame (owner's "humane, non-combat" rule)? |

## Open count by lane
| lane | P1 | P2 | P3 |
|---|---|---|---|
| LEAD | 33 | 145 | 977 |
| WORLD | 3 | 21 | 245 |
| COMBAT | 3 | 15 | 208 |
| ITEMS | 16 | 31 | 265 |
| ART | 1 | 11 | 109 |
| AUDIO | 0 | 3 | 35 |
| LIVEOPS | 1 | 1 | 45 |
| Grok | 3 | 13 | 144 |
