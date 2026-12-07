# QUEST-UX-1 — quests that explain themselves (LEAD, 2026-12-07)

Owner feedback: story windows must be skippable **all at once** (except the window where you choose an action); the quest system
looks "like 1988" and must be **more understandable, simple and intuitive than anything on the market**. Today we have four unrelated
trackers on one screen (bottom bar "Ch. 0 · …", right pill "Lead Blizzard 1/3", left "Woodcutter rank 0/5", top "Can craft / Goal"),
a journal with a "Chapters" tab, and one-scene-at-a-time cards with a per-card Skip.

**How this was researched.** Web search returned opinion pieces, not UI specs. Sourced points are marked [S]; the rest is the lead's
knowledge of the games and must be treated as a hypothesis the owner can correct.

| Game | Tracker on screen | Journal | Skipping / pacing | Lesson |
|---|---|---|---|---|
| Red Dead Redemption 2 | almost none; minimal HUD, markers on the map [S: critics call the markers overused for small things] | Arthur's journal is a separate, optional narrative book [S] | long unskippable cutscenes and rides | great fiction, but players say finding anything is a chore [S]; do not copy the hidden tracker |
| Witcher 3 | one tracked quest, a short objective line + waypoint | layered journal: main / side / contracts, objectives listed | dialogue is skippable line by line | clear layers [S]; but map "?" overload [S] — keep the world calm |
| Black Desert | left-side quest list with auto-path ("Auto-navigate") | quest window by region | dialogue mostly skippable | one-tap auto-path is the most loved thing; we give a guide arrow + distance |
| Genshin Impact | one tracked quest in a corner, tap-to-track in the log | log by type with chapter | skip button per cutscene | the big map quest banner is disliked [S]; keep the tracker small |
| Zelda BotW | HUD stays almost empty; tracker only on request [S: minimal HUD, environment cues] | Adventure Log + Sheikah map pins | cutscene skip | UI "there when you need it, gone when you don't" [S] |
| Cyberpunk 2077 | tracked quest top right with objective list | journal by Main / Side / Gigs | dialogue skip | UX critics mention heavy menus [S: interfaceingame critique] |
| AC Odyssey | explicit pop-ups and a lot of markers [S: Kotaku contrast with RDR2] | quest log with filters | skip dialogue by holding a button | maximum guidance, maximum clutter |

## Diagnosis of ours
- Four trackers answer "what now?" four ways; none is tappable; the pin is a text bar.
- Skip closes a card but the next card of the same moment opens at once, so a player taps Skip 5 times.
- The "Chapters" journal tab is a list of chapter names; it does not say what to do, why, or what you get.

## Design (one idea: "ONE next step, always one tap from the whole story")
1. **One tracker card** (top-left under the coin pill, ≤ 220 px): icon · quest title · **one** next step in plain words · distance + arrow.
   Tap = open the Quest log on that quest; ✕ = collapse to just the icon. The other three widgets stop competing: craft-goal and
   profession bars move into the journal (owners: GROK / ITEMS to agree — proposal in their inboxes).
2. **Quest log** (journal tab "Quests", replaces "Chapters"): Main (pinned) · Side · Done. Each quest: step checklist with ✓, the
   current step bold, "why it matters" one line, reward preview, **Track** and **Show on map**. Done quests stay readable.
3. **Skip all**: every story card (O1 story card and Q1 scene) gets "Skip all ⏭": closes the card and every card queued behind it,
   stops at a choice card (the window where you pick an action is never skipped). Plus a **Story mode** setting: Full / Short /
   Skip — Short and Skip never show non-choice cards at all.
4. **Nothing is lost by skipping**: skipped scenes are kept as a **Recap** list in the Quest log (last 30 lines with speaker) so a child or a
   returning player can reread them — the Witcher/RDR2 journal idea, but automatic.
5. **Quiet notifications**: new quest / step done / reward = one banner + one toast, no cards; never over a held Fire (existing guard).
6. Touch-first: every control ≥ 44 px, checked at 956x440 (topmost / overlap e2e).

## Stages
Q-A skip all + story mode + recap (shared/story-skip.ts + both card UIs). Q-B quest log tab. Q-C tracker card. Each: tests, e2e, shots,
HANDOFF. Out of scope for LEAD: removing other lanes' trackers (proposal only), new quest content.

Sources: [RDR2 journal](https://www.thegamer.com/red-dead-redemption-2-journal/), [Kotaku RDR2 vs Odyssey](https://kotaku.com/red-dead-redemption-2-defiantly-bucks-open-world-trends-1830101610), [Zelda BotW UI analysis](https://gamedeveloper.com/art/a-ui-ux-analysis-of-zelda-breath-of-the-wilds), [Witcher 3 heuristics](https://medium.com/super-jump/applying-usability-heuristics-to-the-witcher-3-wild-hunt-f5b56cfb2530), [Cyberpunk UI critique](https://interfaceingame.com/articles/cyberpunk-2077-ux-ui-critique), [Genshin map banner complaint](https://thenerdstash.com/?p=719334).
