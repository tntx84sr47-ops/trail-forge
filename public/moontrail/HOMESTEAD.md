# Trailstead — family “Rust” loop on Moontrail

## Fantasy

You wake up on **Moontrail Preserve** with almost nothing. Claim a plot, gather what the land gives, craft a camp, then a cabin. Capture animals for hide & bait. Feed pets. Share a stash with family.

Not a full Rust clone — a **usable slice** that feels like wipe-day progression inside Wild Trail.

## Loop

1. **Claim** one of 6 plots (ridge / meadow / gorge / marsh / ruins / lakeside).
2. **Gather** resources by zone (UI button, or **G** in a Moontrail round near nodes).
3. **Craft**: campfire → tent → crate → cabin → kennel / fence / dart tips / pet treats.
4. **Capture** rounds feed hide/bait + Capture skill XP.
5. **Pets** gain XP from treats; kennel boosts pet XP.
6. **Wipe** (“Start over”) returns to zero — Rust emotion.

## Save

`save.homestead` — claimed plot, inventory, family stash, skills, buildings, tier.

## UI

Menu → **Усадьба / Homestead** (forces Moontrail map).

## Files

- `maps/moontrail/homestead.js` — logic
- `scripts/apply-homestead.py` — wire into `index.html`
- `scripts/test-homestead.mjs` — smoke tests
