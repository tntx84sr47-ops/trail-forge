# RULES AUDIT (L3) — 2026-12-10

Owner rules from `CLAUDE.md`, each pinned by a vitest file `tests/rules-*.test.ts` that fails loudly. Base: main `52b1209`.
Run all: `npx vitest run tests/rules-*.test.ts`. Every file has a CONTROL case (the same setup where the rule does NOT apply)
so a test that stopped testing would be noticed.

PASS = pinned by a passing test I read and ran. A test cannot see a picture or hear a sound: what only a person can judge is
written under "Not verified".

| # | Rule | Result | Test file |
|---|---|---|---|
| 1 | Family / Classic cannot kill (melee, bow, crossbow, sling, net, dart, lasso, bosses, creatures vs player) | **PASS** | `rules-no-kill` |
| 2 | Hardcore for adults only (age ≥ 16; PIN; never Jacqueline; room create + join) | **PASS** | `rules-hardcore-adults` |
| 3 | No gunpowder / firearms anywhere | **PASS after a fix** (1 FAIL fixed, 1 REVIEW assigned) | `rules-no-firearms` |
| 4 | Offline characters are invulnerable | **PASS** | `rules-offline-invulnerable` |
| 5 | NPC villages / storages / chests follow the player's rules and materials; quest locations very durable | **PASS** | `rules-villages-follow-players` |
| 6 | No photos of real people | **PASS (heuristic)** | `rules-no-real-photos` |
| 7 | Existing sounds stay; every new sound realistic and listed | **PASS for "stay" and "listed"; "realistic" is a human check** | `rules-sounds` |
| 8 | 75 % Legendary at full mastery; broken gear repairable, never deleted | **PASS** | `rules-gear-quality` |
| 9 | Family worlds never auto-deleted or broken by updates | **PASS** | `rules-family-worlds` |

## What was found

**FAIL, fixed (rule 3).** `client/public/icons/dart_rifle.png` was a painted wooden rifle with a scope and `net_gun.png` a pistol
with a net funnel. The HUD never loaded them (`client/src/ui/gicon.ts` keeps both ids out of its painted-PNG list and uses the
SVG blowpipe / net), but the files shipped in the build. Both are now 128 px renders of their SVGs (blowpipe with dart, throwing
net; looked at after rendering). The old pictures are pinned by hash so they cannot return, and `gicon.ts` is pinned too. The
open art suggestion S-77ce98d (ChatGPT repaints both) still stands: the repaint must keep the blowpipe / net reading.

**REVIEW, assigned (rule 3) — Grok/Cursor lane (`client/src/actors/`).** The held 3D prop for `dart_rifle` in
`client/src/actors/tool-meshes.ts` is a 0.8 m barrel with a stock block and a sight; `character.ts`, `hero-adult.ts`,
`offhand-lantern.ts` and `shared/horse-aa.ts` still have branches for "rifle"/"gun" kinds (they only trigger for the legacy
id). I did not see it rendered, so I am not calling it a violation: please take a 956x440 side shot of the hero holding the
blowpipe and decide whether it reads as a tube (blowpipe) or a rifle; if a rifle, make the stock a mouthpiece and drop the sight.
Also `docs/STATUS.md` still says "dart rifle" (internal doc, not player-visible).

**Observation (rule 2), not a failure — LIVEOPS lane.** The Hardcore-room door trusts the `profile` the phone sends at `hello`
(`server/world/hub.ts`, ~line 395: anything but `child` becomes `adult`). The gate is real for an honest phone (age → kind at the
start screen; child profiles say `child`), but a tampered client could claim `adult`. Creating a Hardcore room needs the 4-digit
adult PIN, joining one does not. For a family game this may be acceptable; the owner can decide if joining should also ask the PIN.

**Reading (rule 5).** "Quest locations" is implemented as village landmarks (hall, hearth, shrine): ×100 HP, no damage at all in
Family, a floor of 10 HP otherwise, full heal in 300 s (`shared/rights.ts`). The pins check exactly that. The quest signal
points in `shared/quest-sites.ts` are not buildings and have no durability.

## Not verified (needs a person)

- Whether any painted image shows a real person's likeness. Checked: size guard, no camera / phone / GPS metadata in 2 789
  images, no HEIC/RAW/PSD, the Adam and Jacqueline portraits (flat vector faces, viewed), one art reference plate (no people).
  Not looked at one by one: `client/public/assets/painted/**` and `docs/art/**`.
- Whether the sounds are realistic (a test cannot hear). The baseline of 107 sound ids (`tests/fixtures/rules-sound-ids.json`)
  is the "existing sounds stay" set. A new id now fails `rules-sounds` until it is written in the register below.
- The shallow clone has no history, so "sounds added in the last 30 days" could not be listed; the baseline replaces it from now on.

## Sound register

A new sound id must be added here before its PR can go green: `- <id> | realistic: yes | <who, when, which real sound it imitates>`.
After the owner approves it, move the id into `tests/fixtures/rules-sound-ids.json`.

(no new sounds since the baseline of 2026-12-10)
