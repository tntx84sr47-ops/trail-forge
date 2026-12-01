# Wild Trail

A 90-second hunting duel: climb the tower, track animals through the scope, and outscore your rival. Wind, bullet drop, breath control, and licensed targets all matter.

This build keeps the original Three.js game and upgrades graphics, animation, and atmosphere.

## Play

```bash
npm install
npm run dev
```

Open the local URL Vite prints (port **3847**).

## Controls

**Desktop**
- Mouse — look / aim
- Right mouse / `E` / `Q` — scope
- Left mouse / `Space` — fire
- Wheel / `+` `-` — zoom
- `Shift` — hold breath
- `R` — reload
- `P` — pause

**Mobile**
- Swipe — look
- Hold — aim through the scope, release to shoot
- On-screen zoom and fire buttons

## What was improved

- Richer sky (layered clouds, horizon bloom, stronger sun glow)
- Directional wind on grass and foliage
- Ambient pollen / dust motes by weather
- Soft sprite impact puffs that drift with wind
- Camera breathing bob and wind-affected sway
- Filmic tone mapping and sharper shadows on high graphics
- UI motion (menu fade-in, Hunt button pulse, topo drift, atmosphere overlays)
- Local-friendly GamePix SDK stub so the game runs offline

## Home map

The default location is **Dania Beach** centered on **1464 W Dixie Highway, Dania Beach, FL 33004**. The ground uses real satellite imagery blended with OpenStreetMap streets (±800 m around the address). The hunting tower sits on the home pin.

## Locations & animals

Pine Forest, Autumn Taiga, African Savanna, Winter Pass — with deer, elk, boar, wolf, bear, zebra, lion, and more.

## Notes

Settings include graphics quality (High / Low), blood FX, sound, and language. Progress (cups, coins, arsenal) is stored in `localStorage`.


## Play modes

- **Family** — photo hunt, no blood, soft rival, family profiles
- **Classic** — original duel
- **Hardcore** — funny hardcore for two (wild wind, sneaky scope, cheeky rival)

Quests, album collections, and seasonal menu atmosphere included.


## Adam mode (toddler)

For Adam (~20 months): big-touch mini-games — tap animals, pop bubbles, finger paint. Hold the corner **hold** button to exit back to parents.

## Map beauty & NPCs

Dania Beach yard gets palms, fence, mailbox, street lamps, picnic table, lawn and flowers. Walking family/neighbor NPCs and birds animate around the tower; the satellite ground gets a warmer Florida grade.

## UX notes

The home menu groups Hunt, family shortcuts (Adam / Pets), and a compact nav grid. HUD mission text wraps on small screens; touch targets stay large. Language strings cover the new family buttons.

## Pets training

Family pet-training mini-games with separate lanes:

- **Couple** — whistle timing, agility gates, calm-evening choices
- **Jacqueline (~9)** — feed, brush, fetch, memory tricks
- **Teens (15–16)** — rhythm commands, care balance meters, park challenge
- **Little kids** — pet the puppy, chase; link into Adam mode

Progress (XP per lane) is stored with the rest of local save data.
