# Suggestions board (generated — do not edit by hand)

Owner 2026-12-07: every Suggestion from every lane is kept and worked by priority. Regenerate: `npm run suggestions`.

- **2321** raw suggestions archived (`archive.tsv`, append-only, CI checks nothing is ever removed)
- **2076** distinct after merging repeats (`map.tsv`)
- possibly already done (a later commit matches; check before taking): 89
- next (P0) 22 · open 2037 · claimed 1 · done 3 · rejected 4 · dup 1

## Work cycle (LEAD decided 2026-12-07)
- **Intake:** lanes write ideas as `Suggestions:` in HANDOFF (as before). Viktor's own ideas: LEAD writes them to `owner-ideas.md` (they rank first). Nothing else to do — the generator picks everything up.
- **Owner questions:** LEAD brings the top `ASK` rows to Viktor 10 at a time, each with a recommended answer ("ок" = accept all). Answers go to `docs/DECISIONS.md` and a `decided` status line; the work they unlock becomes P0 for the right lane.
- **Distribution:** LEAD re-picks P0 after each owner batch and at least daily — max 3 P0 per lane, in order. Lanes pull: queue first, then P0, then top P1.
- **Done:** a row is `done` only with a merged PR / commit in the note. LEAD spot-checks done rows in the game and reopens with a note if it is not really there.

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
| S-20275a6 | P0 | 14 | WORLD | next | 1 | 2026-12-07 | earthworks design first: where and on what conditions digging is allowed so a player can never destroy the world — proposal to the owner before enabling |
| S-b6a5199 | P0 | 14 | Grok | next | 1 | 2026-12-07 | new rooms on world v2; keep up to 5 worlds per family, the 6th asks which old world to overwrite (explicit, confirmed) |
| S-6d81b25 | P0 | 7 | LEAD | next | 1 | 2026-12-04 | the minimap is pointer-events:none in style.css, so hud.ts's minimap tap handler never runs (v1 too): owner of style.css/hud.ts may want the same opener for v1 |
| S-cf11b80 | P0 | 8 | LEAD | next | 1 | 2026-12-07 | at 956x440 with the vitals panel open, the left near-dock chips (waymarker/Drink) overlap the vitals bars, which the owner of #tf-near-dock (Grok/ITEMS) could push below  |
| S-9dcbfb5 | P0 | 7 | LEAD | next | 1 | 2026-12-07 | in a room that was never saved yet, a host who brings her back and then everybody leaves gets her removed again on re-open — save the room right after the first setCompan |
| S-04265d0 | P0 | 6 | LEAD | next | 1 | 2026-12-07 | the QA button could fold into the Menu (one fewer floating button on a phone) — keep the one-tap report from there |
| S-6b27e80 | P0 | 9 | LEAD | next | 3 | 2026-12-06 | remember shown tips in the save (needs a hot-file hook) |
| S-0b39e72 | P0 | -2 | ITEMS | next | 11 | 2026-12-05 | ITEMS e1-market if still red |
| S-6df9835 | P0 | 7 | ITEMS | next | 1 | 2026-12-07 | one shared "weapons visible in this mode" function that menus, hotbar and crafting all use, so a non-violent rule cannot be missed in one list |
| S-fdae4b7 | P0 | 7 | ITEMS | next | 1 | 2026-12-06 | a red 'broken' mark on a worn gear slot |
| S-fe1c8bb | P0 | 9 | ITEMS | next | 1 | 2026-12-06 | Family: parents can block a child's lot sales above N coins |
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

### LEAD (32)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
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
| S-1133f7e | P1 | 7 | LEAD | open | 2 | 2026-12-06 | a straw target at the village range for Family training / |
| S-8dd8ab9 | P1 | 7 | LEAD | open | 1 | 2026-12-06 | pick up a stuck arrow to get it back (Hardcore ammo) |
| S-d436a15 | P1 | 7 | LEAD | open | 1 | 2026-12-06 | 1) one shared [hidden]{display:none!important} rule for every .tf-site sheet in panels.css (Grok's file) so new sheets cannot repeat this |
| S-d94ffb3 | P1 | 7 | LEAD | open | 1 | 2026-12-06 | armor/warmth on the card could also show the graded value only for worn-out pieces in red |
| S-d9b0859 | P1 | 7 | LEAD | open | 1 | 2026-12-06 | run the full suite after every rebase in remerge (a merge-time rebase let two green PRs combine into red) |
| S-48f8b2d | P1 | 7 | LEAD | open | 1 | 2026-12-05 | client perf owner (Grok): the same heightAt cost exists in the client's own tick for animals — the same far-rate rule would help the phone too |
| S-8f3fa24 | P1 | 7 | LEAD | open | 9 | 2026-12-05 | wire terrainDelta.apply when mesh applyDelta exposed |
| S-2388d1c | P1 | 7 | LEAD | open | 1 | 2026-12-04 | hub owner — send `probe` every 4th frame in dev builds (request "B1 K2") |
| S-103401e | P1 | 6 | LEAD | open | 1 | 2026-12-07 | I left the current behaviour, which feels natural on a phone |
| S-1360df7 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | kid mode: the guide chip as a big arrow only |
| S-17001ba | P1 | 6 | LEAD | open | 1 | 2026-12-07 | guide from My storage (tap a far village → chip) |
| S-1ab3ef7 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | open/close the gate with a tap |
| S-1c2eef2 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | family-only offers by default (to = a family member) |
| S-1c94955 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | a quieter style for hints vs. real events (hint = small, event = big) |
| S-22e4c93 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | Family: show only «new best!», never the slower time |
| S-2a0eeba | P1 | 6 | LEAD | open | 1 | 2026-12-07 | a small 'safe' badge on the child's name plate in Family/Classic _(maybe done: 23e40fd2)_ |
| S-2a2a21b | P1 | 6 | LEAD | open | 1 | 2026-12-07 | same audit at 844x390 for smaller phones |
| S-2eccb89 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | delete the stray branch claude/vigilant-allen-zamtdu-vq3-ref (the proxy denies me; owner from GitHub) |
| S-39a4853 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | a 'best hub to sell' hint in My storage |
| S-3c37672 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | show a faint lead tick next to the dot while it applies (touch) |
| S-3d0dbb7 | P1 | 6 | LEAD | open | 1 | 2026-12-07 | the slow could end early if you crouch-walk out (a child-friendly trick) |
| S-40d08fb | P1 | 6 | LEAD | open | 1 | 2026-12-07 | run the new phone-budget verdict on the real iPhone once and write the numbers back into data/perf-budget.json |

### WORLD (4)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-5e32395 | P1 | 8 | WORLD | open | 1 | 2026-12-04 | preserve authored roads/quest/water and existing saves, start one small terrace before roads, no terrain edits without safe access and protected boundaries. G08 exchange  |
| S-f0a64b6 | P1 | 8 | WORLD | open | 1 | 2026-12-03 | review T-26 terrain integration, old save compatibility and phone performance before adoption |
| S-9eecb66 | P1 | 7 | WORLD | open | 1 | 2026-12-06 | show broken tack in red on the horse bar |
| S-2d940df | P1 | 6 | WORLD | open | 1 | 2026-12-07 | a rope ferry (a raft pulled on a cable) if the owner ever wants a wide river in v2 |

### COMBAT (6)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-eb13f78 | P1 | 7 | COMBAT | open | 1 | 2026-12-06 | a shaft stuck in a boss falls off with a small existing thud |
| S-2ab6f6f | P1 | 7 | COMBAT | open | 7 | 2026-12-05 | loadFailed room mark when hub exposes flag (COMBAT) |
| S-ff70957 | P1 | 7 | COMBAT | open | 1 | 2026-12-05 | a HUD hint at dusk in Hardcore («Ночью Муть ищет тех, кто в темноте — разожги костёр» / "At night the Murk hunts those in the dark: light a fire") for the HUD owner |
| S-03cb5b1 | P1 | 6 | COMBAT | open | 1 | 2026-12-07 | client: draw other members' boss piles dimmer with the owner's name (they are visible but not yours) |
| S-128fffa | P1 | 6 | COMBAT | open | 1 | 2026-12-07 | the vet visit as a short calm animation for the kid |
| S-1828f52 | P1 | 6 | COMBAT | open | 1 | 2026-12-07 | preserve owner-approved baseline capture, attach exact tested build SHA and device metrics when available |

### ITEMS (9)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-bda848c | P1 | 9 | ITEMS | open | 1 | 2026-12-07 | Hardcore: a broken-down workshop can be robbed of its box only by its owner group |
| S-43c97d3 | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid mode: hide the coins line, show only the chain hint |
| S-d46241f | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid tiles could speak the item name on tap (existing voice lines?) |
| S-da47df0 | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | tap a hint to set a map waypoint to that workshop |
| S-ec87e0a | P1 | 8 | ITEMS | open | 1 | 2026-12-07 | kid mode: farrier button that shoes with one tap when 4 shoes are in the bag |
| S-1715cbe | P1 | 6 | ITEMS | open | 1 | 2026-12-07 | ITEMS: a small extra material for a twisted rematch (left out on purpose: economy is yours + owner) |
| S-27c7399 | P1 | 6 | ITEMS | open | 1 | 2026-12-07 | the same button on the craft ⭐ row in kid mode (🛠❗ → repair) |
| S-2b38925 | P1 | 6 | ITEMS | open | 1 | 2026-12-07 | Market/Exchange empty state: one picture + one line instead of a 400 px black panel |
| S-4178739 | P1 | 6 | ITEMS | open | 1 | 2026-12-07 | a region-complete reward when n = N (ITEMS / album owner) |

### ART (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-aa61f47 | P1 | 7 | ART | open | 1 | 2026-12-07 | bolts stuck in wood/bodies already render (shot-model 'bolt'); pick them back up like arrows |
| S-1147c4e | P1 | 6 | ART | open | 1 | 2026-12-07 | role icons (🪓 cleave, ⛏ pierce, 🔨 stun, 🌾 quick) for kids who do not read yet |

### AUDIO (1)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-381b8e5 | P1 | 6 | AUDIO | open | 1 | 2026-12-07 | audio owner: a short region sting / ambience bed from the pack `bed` + `music` fields when the card shows |

### LIVEOPS (2)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-4f65d99 | P1 | 8 | LIVEOPS | open | 1 | 2026-12-03 | a red deploy = nothing reaches the phone |
| S-06d3063 | P1 | 6 | LIVEOPS | open | 1 | 2026-12-07 | show hub pump ms + rooms in /health for the owner |

### Grok (4)
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-6131f17 | P1 | 8 | Grok | open | 1 | 2026-12-07 | GROK: tell kids why — a one-line hint under the row («She can join any time from the Team menu») |
| S-ba809a9 | P1 | 7 | Grok | open | 1 | 2026-12-06 | Grok: take over these rules (panels.css end block, style.css toast-stack) and fold the old 48 px rules |
| S-115c2df | P1 | 6 | Grok | open | 1 | 2026-12-07 | GROK: move the chat dock out of the stick zone at 956x440 |
| S-394f3e6 | P1 | 6 | Grok | open | 1 | 2026-12-07 | Grok/quality owner: impostors on Low at a far radius (e.g. 220 m) would bring the far hills back cheaply |

## Waiting for the owner (Viktor) — top 40 of 98
AI lanes cannot take these. LEAD brings them to Viktor in small batches and records his answer as a status line.
| id | prio | score | to | status | ×said | last | suggestion |
|---|---|---|---|---|---|---|---|
| S-70eba38 | ASK | 11 | ITEMS | open | 1 | 2026-12-07 | build-sockets / build-stability helpers are not wired: pick ONE (stability = pieces collapse when a support is removed) only after the owner confirms the 'Rust-like' rule |
| S-66360f3 | ASK | 11 | LEAD | open | 1 | 2026-12-06 | Viktor: tap QA → «Застрял» when it happens — the report carries the position, I add it as a regression |
| S-8ee12e9 | ASK | 10 | LEAD | open | 1 | 2026-12-07 | a kid can still delete her profile and create an adult one: ask the existing owner PIN (or a second parent tap) before an ADULT profile is created when child profiles exi |
| S-a07fb34 | ASK | 10 | LEAD | open | 1 | 2026-12-06 | ask Viktor for a new iPhone screenshot to confirm no overlap with real safe-area insets |
| S-3491474 | ASK | 10 | LEAD | open | 1 | 2026-12-05 | Viktor: is 512 tiles (~220 projects, ~390 KB in the save) a fair per-world limit, or should big family worlds get more (then raise it with a save-size check)? |
| S-9b3fb75 | ASK | 9 | LEAD | open | 2 | 2026-12-07 | mirror P0 + ASK to GitHub Issues so Viktor sees them on the phone |
| S-b65b19d | ASK | 9 | LEAD | open | 1 | 2026-12-05 | Viktor: who restores a damaged family world today — a small admin command `restoreRoom <code> <prev>` on the hub would make it a one-tap fix |
| S-509fd5d | ASK | 8 | LEAD | open | 1 | 2026-12-07 | owner decision J1 #10: should an ADULT guest who taps “Play as Jacqueline” really become a child profile? propose: ask “Who is playing? Child / Adult” before the claim |
| S-64af810 | ASK | 8 | LEAD | open | 1 | 2026-12-07 | owner's call on a real point light per lantern (nicer pools of light, costs draw time on the phone) |
| S-8bc898a | ASK | 8 | COMBAT | open | 1 | 2026-12-07 | Family: dodging never matters vs bosses (no-dodge net spam never tires a child within the fight) — owner decision whether Family should cost a rest if you never step out  |
| S-b28cc7d | ASK | 8 | LEAD | open | 1 | 2026-12-07 | owner: the child-profile PIN gate on external report send (LIVEOPS HANDOVER VQ3) needs a decision on a 1.5 s hold vs PIN |
| S-b45f325 | ASK | 8 | LEAD | open | 1 | 2026-12-07 | owner check on the phone: is the 11 cm hammer kick too much at 956x440? |
| S-b515df6 | ASK | 8 | LEAD | open | 1 | 2026-12-07 | run k12 on a real iPhone via ?fps=1 when the owner can |
| S-eb1ad20 | ASK | 8 | LEAD | open | 1 | 2026-12-07 | Hardcore rooms could refuse a toddler join outright (today: joins, never a target) — owner decision |
| S-3235318 | ASK | 8 | LEAD | open | 1 | 2026-12-06 | Viktor: try ?phys=1 on the iPhone and say if it feels right; if yes, it becomes the default after W-A4 |
| S-3a2daaf | ASK | 8 | COMBAT | open | 1 | 2026-12-06 | owner: OK to let the sling aim in Family (stagger + calm only, stones free)? |
| S-4aabe8b | ASK | 8 | LEAD | open | 1 | 2026-12-06 | owner to confirm LITE as the iPhone default (one tap to Full is remembered) |
| S-9c0607a | ASK | 8 | LEAD | open | 1 | 2026-12-06 | owner sends one Windows FPS number (HUD shows it) to fill the table |
| S-c0c1212 | ASK | 8 | LEAD | open | 1 | 2026-12-06 | Family: ask the seller's parent profile to confirm a sale by a child (owner decision?) |
| S-ce7660c | ASK | 8 | LEAD | open | 1 | 2026-12-06 | ask Viktor to confirm on the iPhone at Lakeside |
| S-6591c58 | ASK | 8 | LEAD | open | 1 | 2026-12-05 | Lead/owner: L12 (minimap opener, copy-save button, build tabs) and L16 remain unclaimed |
| S-f7c2d26 | ASK | 8 | COMBAT | open | 1 | 2026-12-05 | Viktor: COMBAT queue K1–K10 + audits done — next priorities? (Note: Grok G13 already added the Team Guard button for the K9 order; main-red after G47 was fixed in cb18bc3 |
| S-2383702 | ASK | 8 | LEAD | open | 1 | 2026-12-04 | equipment/equipQ are world-shared, not in SLICE_KEYS (pre-existing MP bug, hot-file owner should move them per player) |
| S-5bca1b1 | ASK | 8 | LEAD | open | 1 | 2026-12-04 | Viktor: on old rooms the shared worn set goes to whoever was on top at save — OK, or should it go to the host? (decision needed, nothing is lost either way) |
| S-f0d9d5c | ASK | 7 | LEAD | open | 2 | 2026-12-07 | LEAD batch the 103 ASK questions to Viktor 5 at a time |
| S-11b121a | ASK | 7 | LEAD | open | 1 | 2026-12-05 | owner: is 300 xp for rank 5 the right pace for the family (≈ 300 logs or 300 crafted tools) |
| S-1d7053f | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: anything in RU that reads odd to the 9-year-old — tell us the screen |
| S-31d144a | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: if 1.1 feels too small for the toddler, the other fix is moving orb positions 8 px apart in style.css (Grok note) |
| S-46da8f7 | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: are the RU words OK for a 9-year-old (e.g. «Перерыв понятен», «Видимость кнопок»)? |
| S-54ce2ab | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: is 1 hour × 3 copies right for family worlds, or keep one daily copy too (one more slot, cheap)? |
| S-7b8f339 | ASK | 7 | WORLD | open | 1 | 2026-12-05 | Viktor or Grok: one device A/B on the iPhone (?world=2 vs ?world=2&terrain=uniform, Settings → FPS) would settle real hitch p95 |
| S-bb8e30c | ASK | 7 | LEAD | open | 1 | 2026-12-05 | Viktor: should Jacqueline help in Classic too, or only Family? |
| S-7af0dcc | ASK | 7 | LEAD | open | 1 | 2026-12-03 | owner listen to ?audiolab=1 on phone (51 Foley variants) |
| S-4bab88a | ASK | 6 | LEAD | open | 1 | 2026-12-07 | owner check: pack saddle now worth ~31 base (traders pay more) — confirm that feels right |
| S-524d126 | ASK | 6 | ITEMS | open | 1 | 2026-12-07 | workshop output feeds the village's own stock when nobody claims for a day (NPC use, never deleted — ask owner) |
| S-6012413 | ASK | 6 | LEAD | open | 1 | 2026-12-07 | Viktor or LEAD: set the Worker secret QA_READ_TOKEN once so agents can `qa:pull --list --all` without asking for codes |
| S-60d215b | ASK | 6 | ITEMS | open | 1 | 2026-12-07 | ITEMS: hide the crossbow row in the bag list itself in gentle worlds? (today: shown, not equippable — owner call) |
| S-89167ad | ASK | 6 | COMBAT | open | 1 | 2026-12-07 | Hardcore bosses KO a level-5 solo adult in 11/15 — confirm with owner it is by design (K6 will look) |
| S-8e2da54 | ASK | 6 | LEAD | open | 1 | 2026-12-07 | owner's pick between a real point light (cost) and emissive only |
| S-af1cfc1 | ASK | 6 | LEAD | open | 1 | 2026-12-07 | ask owner what 'appears and disappears' (message was cut off) |

## Open count by lane
| lane | P1 | P2 | P3 |
|---|---|---|---|
| LEAD | 32 | 109 | 777 |
| WORLD | 4 | 30 | 197 |
| COMBAT | 6 | 24 | 173 |
| ITEMS | 9 | 33 | 215 |
| ART | 2 | 13 | 91 |
| AUDIO | 1 | 3 | 27 |
| LIVEOPS | 2 | 7 | 36 |
| Grok | 4 | 21 | 123 |
