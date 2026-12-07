# Suggestions board (generated — do not edit by hand)

Owner 2026-12-07: every Suggestion from every lane is kept and worked by priority. Regenerate: `npm run suggestions`.

- **2418** raw suggestions archived (`archive.tsv`, append-only, CI checks nothing is ever removed)
- **2152** distinct after merging repeats (`map.tsv`)
- possibly already done (a later commit matches; check before taking): 94
- next (P0) 22 · open 2087 · claimed 1 · done 13 · rejected 5 · dup 1

## Work cycle (LEAD decided 2026-12-07)
- **Intake:** lanes write ideas as `Suggestions:` in HANDOFF (as before). Viktor's own ideas: LEAD writes them to `owner-ideas.md` (they rank first). Nothing else to do — the generator picks everything up.
- **Owner questions:** LEAD brings the top `ASK` rows to Viktor 10 at a time, each with a recommended answer ("ок" = accept all). Answers go to `docs/DECISIONS.md` and a `decided` status line; the work they unlock becomes P0 for the right lane.
- **Distribution:** LEAD re-picks P0 after each owner batch and at least daily — max 3 P0 per lane, in order. Lanes pull: queue first, then P0, then top P1.
- **Done:** a row is `done` only with a merged PR / commit in the note. LEAD spot-checks done rows in the game and reopens with a note if it is not really there.

## Lanes — last commit on main (idle lanes leave their P0 waiting)
| lane | last commit | what |
|---|---|---|
| LEAD | 2026-12-07 18:22 | LEAD: audit batch 5 — RU audio test label, s1-start join rate limit (#524) |
| WORLD | 2026-12-07 17:22 | WORLD W16: earthworks keep-out for quest sites / finds / props, restore ground (earthResto |
| COMBAT | 2026-12-07 12:09 | COMBAT CQ4-7: boss rematch twists (timing only) and the arena best time; fix b1-boss-finis |
| ITEMS | 2026-12-07 10:49 | ITEMS I-F1+F2: production board (every workshop, blockers with fixes, honest profit) (#498 |
| LIVEOPS | 2026-12-07 10:36 | LIVEOPS: close duplicate VQ3 report transport (#494) in favour of #495; hand over two gaps |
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
| S-b6a5199 | P0 | 14 | Grok | next | 1 | 2026-12-07 | new rooms on world v2; keep up to 5 worlds per family, the 6th asks which old world to overwrite (explicit, confirmed) |
| S-3fd4737 | P0 | 14 | COMBAT | next | 1 | 2026-12-07 | 13) Family boss fight: the child is the parent's squire — stands behind, hands over ammo / tools / food, never punished for not dodging |
| S-e8a914e | P0 | 14 | ITEMS | next | 1 | 2026-12-07 | per-person money: child piggy bank + parent wallet, each spends own, transfers both ways |
| S-d2c2b7c | P0 | 12 | WORLD | next | 1 | 2026-12-07 | Rust-like collapse only in Hardcore, items never deleted |
| S-cf11b80 | P0 | 8 | LEAD | next | 1 | 2026-12-07 | at 956x440 with the vitals panel open, the left near-dock chips (waymarker/Drink) overlap the vitals bars, which the owner of #tf-near-dock (Grok/ITEMS) could push below  |
| S-6376c66 | P0 | 12 | ART | next | 1 | 2026-12-07 | lantern point lights only on High/Ultra |
| S-fef2336 | P0 | 12 | ITEMS | next | 1 | 2026-12-07 | 12) empty Market / Exchange windows: icon + one line + 'show nearest village on the map', hide useless tabs, shrink the card, one close control |
| S-6b27e80 | P0 | 9 | LEAD | next | 3 | 2026-12-06 | remember shown tips in the save (needs a hot-file hook) |
| S-0b39e72 | P0 | -2 | ITEMS | next | 11 | 2026-12-05 | ITEMS e1-market if still red |
| S-6df9835 | P0 | 7 | ITEMS | next | 1 | 2026-12-07 | one shared "weapons visible in this mode" function that menus, hotbar and crafting all use, so a non-violent rule cannot be missed in one list |
| S-fdae4b7 | P0 | 7 | ITEMS | next | 1 | 2026-12-06 | a red 'broken' mark on a worn gear slot |
| S-7480564 | P0 | 9 | ITEMS | next | 1 | 2026-12-07 | family goal bar (save N coins for a cart / horse) |
| S-415d853 | P0 | 7 | WORLD | next | 1 | 2026-12-04 | map tap → walkTo in child mode (route is ready for 1 km walks: budget 40k cells) |
| S-0bb4166 | P0 | 7 | WORLD | next | 1 | 2026-12-05 | v1 seed 7 puts the whole Lakeside village 2.4 m under the lake (v1 seeding uses y < 0.6, not the water level; v2 has plateaus). I left it alone: old worlds must not chang |
| S-d4892d5 | P0 | 9 | WORLD | next | 1 | 2026-12-06 | keep the three levels built per building (LOD children) instead of rebuild-on-switch, which saves GC and hitches on the phone |
| S-833d825 | P0 | 9 | COMBAT | next | 1 | 2026-12-06 | a soft amber ring (not red) over a creature that is already calming in Family |
| S-e9a221b | P0 | 7 | COMBAT | next | 1 | 2026-12-04 | main.ts owner: clamp frame dt to >= 0 (v1 first tick is -0.45 s, a small hop; t29-aim is tuned on it) |
| S-2007729 | P0 | 7 | COMBAT | next | 2 | 2026-12-06 | a short "well dodged!" line when the child steps out of a wolf telegraph in Family |
| S-455f725 | P0 | 7 | Grok | next | 1 | 2026-12-06 | offline save slots in the start screen |
| S-dec47ba | P0 | 8 | Grok | next | 1 | 2026-12-07 | a Team-menu hint: when she is home, show “Jacqueline is at home” instead of hiding her completely, so the kid knows she can come back |
| S-b7e4cd5 | P0 | 8 | LIVEOPS | next | 1 | 2026-12-04 | run checkInvariants in the server every N minutes and log (not crash) issues for live family worlds |
| S-af6846e | P0 | 7 | ART | next | 1 | 2026-12-07 | the plate also needs the age-appropriate wording for toddlers who cannot read — a shield is enough, keep it icon-only |
| S-79d10da | P0 | 14 | ART | claimed (LEAD) | 1 | 2026-12-07 | the interface in every window must be simple and intuitive (owner: "looks like a 1.5-year-old built it") — fewer buttons, clear groups, big icons |

## P1 by lane

### LEAD (30)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-328c038 | P1 | 15 | LEAD | open | 1 | 2026-12-07 | build limit 1024 tiles with a save-size check _(maybe done: d490fcc0)_ |
| S-32e541c | P1 | 10 | LEAD | open | 5 | 2026-12-06 | Family tip card "wolves take turns — step back while one winds up" |
| S-279a028 | P1 | 9 | LEAD | open | 1 | 2026-12-07 | Hardcore rooms are adults-only so the badge is moot there; if a child ever joins a Hardcore room by a bug, show a red warning plate and tell the host |
| S-04e64ca | P1 | 9 | LEAD | open | 1 | 2026-12-06 | a frame sequence number so a client can detect a lost frame and ask for a snap |
| S-3ae141c | P1 | 8 | LEAD | open | 1 | 2026-12-07 | Family: a one-tap 'make 5' for kids with a parent cap |
| S-3b396b9 | P1 | 8 | LEAD | open | 1 | 2026-12-07 | tap a member row → their storage list (parents help kids find things) |
| S-eaf8025 | P1 | 8 | LEAD | open | 1 | 2026-12-07 | a Family hint line when nets bounce off (golem hide / thorn spores / guardian mist), RU/EN |
| S-70d2956 | P1 | 8 | LEAD | open | 1 | 2026-12-06 | Family: a one-line hint «караван приходит каждые 5 мин» under an empty side |
| S-400cd7a | P1 | 7 | LEAD | open | 1 | 2026-12-07 | split g27 per window group (28 min today) so a red window is found in one minute |
| S-9590f0d | P1 | 7 | LEAD | open | 1 | 2026-12-07 | swarm blocks the view (screen haze when inside it) so it stops playing like the guardian |
| S-befd0e3 | P1 | 7 | LEAD | open | 1 | 2026-12-07 | give g44 the same env filters as g27 (size and language) so the three red windows are a 1-minute run |
| S-ef0dce0 | P1 | 7 | LEAD | open | 1 | 2026-12-07 | the generic no-covered-buttons scan should also open each tf-* sheet (it only scans #hud now) — that is how this bug hid |
| S-1133f7e | P1 | 7 | LEAD | open | 2 | 2026-12-06 | a straw target at the village range for Family training / |
| S-8dd8ab9 | P1 | 7 | LEAD | open | 1 | 2026-12-06 | pick up a stuck arrow to get it back (Hardcore ammo) |
| S-d436a15 | P1 | 7 | LEAD | open | 1 | 2026-12-06 | 1) one shared [hidden]{display:none!important} rule for every .tf-site sheet in panels.css (Grok's file) so new sheets cannot repeat this |
| S-d94ffb3 | P1 | 7 | LEAD | open | 1 | 2026-12-06 | armor/warmth on the card could also show the graded value only for worn-out pieces in red |
| S-d9b0859 | P1 | 7 | LEAD | open | 1 | 2026-12-06 | run the full suite after every rebase in remerge (a merge-time rebase let two green PRs combine into red) |
| S-48f8b2d | P1 | 7 | LEAD | open | 1 | 2026-12-05 | client perf owner (Grok): the same heightAt cost exists in the client's own tick for animals — the same far-rate rule would help the phone too |
| S-8f3fa24 | P1 | 7 | LEAD | open | 9 | 2026-12-05 | wire terrainDelta.apply when mesh applyDelta exposed |
| S-2388d1c | P1 | 7 | LEAD | open | 1 | 2026-12-04 | hub owner — send `probe` every 4th frame in dev builds (request "B1 K2") |
| S-0c21865 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | LEAD: put section 9 (5 yes/no) to Viktor |
| S-103401e | P1 | 6 | LEAD | open | 1 | 2026-12-07 | I left the current behaviour, which feels natural on a phone |
| S-1360df7 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | kid mode: the guide chip as a big arrow only |
| S-17001ba | P1 | 6 | LEAD | open | 1 | 2026-12-07 | guide from My storage (tap a far village → chip) |
| S-1ab3ef7 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | open/close the gate with a tap |
| S-1c2eef2 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | family-only offers by default (to = a family member) |
| S-1c94955 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | a quieter style for hints vs. real events (hint = small, event = big) |
| S-22e4c93 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | Family: show only «new best!», never the slower time |
| S-2a0eeba | P1 | 6 | LEAD | open | 1 | 2026-12-07 | a small 'safe' badge on the child's name plate in Family/Classic _(maybe done: 23e40fd2)_ |
| S-2a2a21b | P1 | 6 | LEAD | open | 1 | 2026-12-07 | same audit at 844x390 for smaller phones |

### WORLD (4)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-5e32395 | P1 | 8 | WORLD | open | 1 | 2026-12-04 | preserve authored roads/quest/water and existing saves, start one small terrace before roads, no terrain edits without safe access and protected boundaries. G08 exchange  |
| S-f0a64b6 | P1 | 8 | WORLD | open | 1 | 2026-12-03 | review T-26 terrain integration, old save compatibility and phone performance before adoption |
| S-9eecb66 | P1 | 7 | WORLD | open | 1 | 2026-12-06 | show broken tack in red on the horse bar |
| S-1e9c696 | P1 | 6 | WORLD | open | 1 | 2026-12-07 | W13 next (map frame cap, decor height after earthworks) _(maybe done: 121c5530)_ |

### COMBAT (8)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-f599e7d | P1 | 12 | COMBAT | open | 1 | 2026-12-07 | tell where the sling is (workbench, rope + leather) |
| S-348ca5c | P1 | 9 | COMBAT | open | 1 | 2026-12-07 | still red from the audit and not mine: m-multiplayer (remote speech bubble never shows for A; B is put in front of A's camera, still nothing within 20 s — COMBAT/WORLD ne |
| S-eb13f78 | P1 | 7 | COMBAT | open | 1 | 2026-12-06 | a shaft stuck in a boss falls off with a small existing thud |
| S-2ab6f6f | P1 | 7 | COMBAT | open | 7 | 2026-12-05 | loadFailed room mark when hub exposes flag (COMBAT) |
| S-ff70957 | P1 | 7 | COMBAT | open | 1 | 2026-12-05 | a HUD hint at dusk in Hardcore («Ночью Муть ищет тех, кто в темноте — разожги костёр» / "At night the Murk hunts those in the dark: light a fire") for the HUD owner |
| S-03cb5b1 | P1 | 6 | COMBAT | open | 1 | 2026-12-07 | client: draw other members' boss piles dimmer with the owner's name (they are visible but not yours) |
| S-128fffa | P1 | 6 | COMBAT | open | 1 | 2026-12-07 | the vet visit as a short calm animation for the kid |
| S-1828f52 | P1 | 6 | COMBAT | open | 1 | 2026-12-07 | preserve owner-approved baseline capture, attach exact tested build SHA and device metrics when available |

### ITEMS (11)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-2caeda6 | P1 | 10 | ITEMS | open | 2 | 2026-12-07 | ITEMS: per-person coins need a save migration that splits today's shared coins fairly — propose to owner |
| S-bda848c | P1 | 9 | ITEMS | open | 1 | 2026-12-07 | Hardcore: a broken-down workshop can be robbed of its box only by its owner group |
| S-1228efe | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | still open for owners: items-b4/b4-transfer offer tap, items-id6/ie2/ie5, m-multiplayer bubble, m5-online, r9-art portrait, t22 camera swipe in a family room |
| S-43c97d3 | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid mode: hide the coins line, show only the chain hint |
| S-d46241f | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid tiles could speak the item name on tap (existing voice lines?) |
| S-da47df0 | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | tap a hint to set a map waypoint to that workshop |
| S-ec87e0a | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid mode: farrier button that shoes with one tap when 4 shoes are in the bag |
| S-acce25c | P1 | 7 | ITEMS | open | 1 | 2026-12-07 | ITEMS: e1-market still red on the pack buy (same funded-destination cause as g24/g28, fix = `stock.coins` on the other villages) |
| S-1715cbe | P1 | 6 | ITEMS | open | 1 | 2026-12-07 | ITEMS: a small extra material for a twisted rematch (left out on purpose: economy is yours + owner) |
| S-27c7399 | P1 | 6 | ITEMS | open | 1 | 2026-12-07 | the same button on the craft ⭐ row in kid mode (🛠❗ → repair) |
| S-2b38925 | P1 | 6 | ITEMS | open | 1 | 2026-12-07 | Market/Exchange empty state: one picture + one line instead of a 400 px black panel |

### ART (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-aa61f47 | P1 | 7 | ART | open | 1 | 2026-12-07 | bolts stuck in wood/bodies already render (shot-model 'bolt'); pick them back up like arrows |
| S-1147c4e | P1 | 6 | ART | open | 1 | 2026-12-07 | role icons (🪓 cleave, ⛏ pierce, 🔨 stun, 🌾 quick) for kids who do not read yet |

### LIVEOPS (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-4f65d99 | P1 | 8 | LIVEOPS | open | 1 | 2026-12-03 | a red deploy = nothing reaches the phone |
| S-06d3063 | P1 | 6 | LIVEOPS | open | 1 | 2026-12-07 | show hub pump ms + rooms in /health for the owner |

### Grok (3)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-6131f17 | P1 | 8 | Grok | open | 1 | 2026-12-07 | GROK: tell kids why — a one-line hint under the row («She can join any time from the Team menu») |
| S-ba809a9 | P1 | 7 | Grok | open | 1 | 2026-12-06 | Grok: take over these rules (panels.css end block, style.css toast-stack) and fold the old 48 px rules |
| S-115c2df | P1 | 6 | Grok | open | 1 | 2026-12-07 | GROK: move the chat dock out of the stick zone at 956x440 |

## Waiting for the owner (Viktor) — top 40 of 86
AI lanes cannot take these. LEAD brings them to Viktor in small batches and records his answer as a status line.
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-66360f3 | ASK | 11 | LEAD | open | 1 | 2026-12-06 | Viktor: tap QA → «Застрял» when it happens — the report carries the position, I add it as a regression |
| S-a07fb34 | ASK | 10 | LEAD | open | 1 | 2026-12-06 | ask Viktor for a new iPhone screenshot to confirm no overlap with real safe-area insets |
| S-9b3fb75 | ASK | 9 | LEAD | open | 2 | 2026-12-07 | mirror P0 + ASK to GitHub Issues so Viktor sees them on the phone |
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
| S-4bab88a | ASK | 6 | LEAD | open | 1 | 2026-12-07 | owner check: pack saddle now worth ~31 base (traders pay more) — confirm that feels right |
| S-524d126 | ASK | 6 | ITEMS | open | 1 | 2026-12-07 | workshop output feeds the village's own stock when nobody claims for a day (NPC use, never deleted — ask owner) |
| S-6012413 | ASK | 6 | LEAD | open | 1 | 2026-12-07 | Viktor or LEAD: set the Worker secret QA_READ_TOKEN once so agents can `qa:pull --list --all` without asking for codes |
| S-60d215b | ASK | 6 | ITEMS | open | 1 | 2026-12-07 | ITEMS: hide the crossbow row in the bag list itself in gentle worlds? (today: shown, not equippable — owner call) |
| S-7f95e7e | ASK | 6 | LEAD | open | 1 | 2026-12-07 | Viktor: delete stale branch claude/world-v2-claim |
| S-89167ad | ASK | 6 | COMBAT | open | 1 | 2026-12-07 | Hardcore bosses KO a level-5 solo adult in 11/15 — confirm with owner it is by design (K6 will look) |
| S-af1cfc1 | ASK | 6 | LEAD | open | 1 | 2026-12-07 | ask owner what 'appears and disappears' (message was cut off) |
| S-c765836 | ASK | 6 | WORLD | open | 1 | 2026-12-07 | WORLD: the g-graphics 150-call budget needs a real owner |
| S-de81049 | ASK | 6 | COMBAT | open | 1 | 2026-12-07 | owner: sling lead cap 1.5° → 2.5° would bring the sling near 70 % on a walking animal (decision, not done) |
| S-ec6e057 | ASK | 6 | WORLD | open | 1 | 2026-12-07 | fauna owner: merge horse meshes (camp draw calls, the a2 margin) |
| S-fede846 | ASK | 6 | WORLD | open | 1 | 2026-12-07 | WORLD: decide Jolt hero default after the owner's ?phys=1 try |
| S-ff87911 | ASK | 6 | Grok | open | 1 | 2026-12-07 | GROK G3 / fauna owner: merge the horse's static meshes (22 → a few draw calls each, the biggest camp win left) |
| S-27e4968 | ASK | 6 | LEAD | open | 1 | 2026-12-06 | owner: hitRadius 0.45 if mastery should show at short range too |
| S-335106b | ASK | 6 | WORLD | open | 1 | 2026-12-06 | owner decision: saddlebag 40 kg → ~100 kg (pack horse) |
| S-6633d87 | ASK | 6 | LEAD | open | 1 | 2026-12-06 | owner check — is level 30 meant to be the last step to 75 %? (level weight 0.1) |
| S-8ae6cbd | ASK | 6 | LEAD | open | 1 | 2026-12-06 | Lead: should the lasso on a horse become +trust instead of an instant tame (owner's "humane, non-combat" rule)? |
| S-e151852 | ASK | 6 | LEAD | open | 1 | 2026-12-06 | owner: install Godot 4.5 on the PC and open godot/project.godot — it runs as is |
| S-f84c85e | ASK | 6 | LEAD | open | 1 | 2026-12-06 | Viktor: open the live game on a PC and tell me if the auto 1.5x looks right |
| S-020dc59 | ASK | 5 | ITEMS | open | 1 | 2026-12-05 | Viktor decides the trader faucet: (a) keep, (b) daily budget per trader e.g. 300/day, (c) diminishing pay per item per day |
| S-1ba08e0 | ASK | 5 | COMBAT | open | 1 | 2026-12-05 | Viktor: should open-world bosses give a one-time journal page instead of coins? |

## Open count by lane
| lane | P1 | P2 | P3 |
|---|---|---|---|
| LEAD | 30 | 109 | 810 |
| WORLD | 4 | 32 | 205 |
| COMBAT | 8 | 24 | 177 |
| ITEMS | 11 | 31 | 225 |
| ART | 2 | 12 | 93 |
| AUDIO | 0 | 4 | 27 |
| LIVEOPS | 2 | 7 | 38 |
| Grok | 3 | 21 | 126 |
