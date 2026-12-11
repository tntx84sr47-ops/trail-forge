# FIN-3 acceptance sheet — ChatGPT art that is live in the game (LEAD, 2026-12-11)

How to regenerate: `cd client && npm run dev`, then from the repo root `npx playwright test tests/e2e/lead-acceptance.spec.ts --trace off`.
Frames are 956x440, **SwiftShader software GL** (no sun shadows, auto LITE quality), HUD hidden, free camera at the object. They show geometry and colour, not phone speed or lighting. Verdicts are what LEAD saw in the frame itself.

| # | Frame | Verdict | What I saw / defect |
|---|---|---|---|
| 01 | `01-hero-tee-jeans` | OK | full body, long sleeves, jeans, boots, face and short hair, axe in hand, feet on the ground. Face detail is faint at this distance |
| 02 | `02-hero-vest-shorts` | OK | short sleeves with bare forearms, bare lower legs, sneakers |
| 03 | `03-hero-short-sleeve-woman` | DEFECT (known) | `gender:'female'` + `hairStyle:'long'` gives a man's body with a slightly longer, brown hairstyle: the Woman option changes face/hair only, not the body (one adult rig) |
| 04 | `04-horse-standing-side` | OK | horse with neck, head, mane, tail, bent legs, standing still; head looks small against the barrel |
| 05 | `05-ride-side` | OK (fixed in this PR) | hips on the saddle, one leg along the flank, arms forward on the reins. Before: the held axe stuck out in front of the horse's nose as a grey block; a rider now keeps only weapons (bow, sling, lasso, crossbow, blowpipe, net) in hand |
| 06 | `06-village-lakeside` | OK | timber house with thatch and shutters, villagers walking, campfire, jetty and signpost |
| 07 | `07-bridge` | OK | planked deck, posts and rails, water under it, banks meet the deck |
| 08 | `08-boat` | DEFECT (pre-existing) | the boat is moored under/through the jetty deck (the legacy boat, `?marine16=0`, does the same): placement of the boat at the jetty, WORLD. The art itself (hull, oar) is fine |
| 09 | `09-lantern-night` | OK | lit lantern on its post at the lake shrine at night, stone fences and arch around it |

Not shown here (seen in other frames earlier): workbench workpiece and forge (`docs/shots/lead-forge-working-956x440.png`), craft profession strip (`lead-craft-prof-956x440.png`), journal icons, hotbar ammo badge.
Known open (unchanged): stirrups, short-sleeve hem is stepped, blink for hero and villagers.
