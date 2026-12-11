# W2-07 — actual funded repair investment returns, 2026-12-11

Main inspected afaf662420790df3d1332288128b4c2777eff969. Production7a244c5d, upkeep3c1b459, orderbook b6ae9c64, board f84833f4, production data37aff501, recipes852722cf unchanged at inspection. Official artifact16469221173/build5e33e153 archive rehashed SHA256 6a337c53056851e9c1cd7e0f4d950eaab49b572553bf6f1b554caa6567576261. Existing prior preorder compiled candidate horse-gear-play-DbjdS2U1.js SHA256 aac003c7c7675c310d4bc42d325d05e3b95f6bfd67a0f99d6a4d962cd4c3b26d verified, no new engine mutation. Node22.16.0.

## Actual settlement
144/144: four seeds42/43/44/2026 x2 V2 maps x2 initial wear conditions (0,60) x3 demand quantities (4,20,40) x3 repair options. 48/48 extra threshold: two seeds42/43 x2 maps xwear0 x4 demand20/21/25/26 x3 repair options. Each run 800 direct .05s production ticks (153600 direct ticks total), save/restore halfway, actual orderPlace/claim raw wood and repair inputs, actual siteRepair, jobStart20, cancel remaining, claim output and IOC sell to escrowed buyer bids. Normal starter assets, fixture positions at first exchange hub, one builder, food50, wear, npcOff isolated player book; actual purchase/sale/fees/escrow, no injected cash or materials. Input offer wood2, scrap3, output bid6 coins are controlled experimental prices, not organic market demand. Scoped purses+village treasuries+production/buy escrow+book fee sink conserved 930 in all192. No full current-main source build, actual network, travel, world tick or live NPC demand. No additional code changes or pricing policy.

## Cash results at 40 game seconds
Order reserves20 batches. Under wear0 no repair9 batches/18 boards, 11 wood refunded, wage1; repaired19 batches/38 boards, one wood refunded, wage3. At wear60 all options19 batches; measurement horizon fixed. None purchase41; materials at wear0 purchase56 (extra4 wood/2 scrap with actual fees), smith41 extra cash; wear60 material49, smith21 extra cash. 
Cash delta table (none/material/smith):
- wear0, demand4: -19/-36/-62; unsold plank14/34/34.
- wear0, demand20: +64/+59/+33; unsold0/18/18.
- wear0, demand40: +64/+166/+140; unsold0/0/0.
- wear60, demand4: -21/-29/-42.
- wear60, demand20: +74/+66/+53.
- wear60, demand40: +181/+173/+160.
At wear0, threshold demand20/21/25/26: none64 each; material59/65/89/95; smith33/39/63/69. Relative to no repair, material crosses from -5 at20 to +1 at21; smith -1 at25 to +5 at26. At wear60 repair does not increase sold output in these fixtures and lowers cash by8 or21. This is finite-horizon cash flow, NOT accounting profit, full lifetime ROI, or universal break-even: leftover inventory and ongoing condition have value, demand is synthetic, transport/time opportunity cost omitted. No new repair automation or recommendations to hardcode thresholds. 

## Evidence
Exact executed main replay Git blob31ab491bb3067858fb330e615a5caf2d03a59a69 commit a8dd34e320e2f387f38f6637233e3e219cf34fbb; exact threshold replay db3eb0610467d52eda5670386f5d9839cb408b55 commit5dfa5c5a5fdcf1b1a4084baf0ee84c48b3c405d1. Both read back matching local Git hashes. Main JSON SHA256 43f7a083f8cb76fe1287c2595c9cf2b9bb95bb14005f76eac4f743ef9a45daba, log cef8758770e7dc2f3de80bed52231efbf825bd933f222e317e11cdf93df61afe; threshold JSON1e105ae717cad5de48e7017f44a8f8cd06da0fd99088b7b7871f2cde84a867a1, log7522594ecd403809f37a71906eb9a1dd3cc93801c5fbc7ab22dab73f0303fd5e. ZIP W2-07-repair-investment-receipts.zip SHA256 9d42da8e021f85481e3dbba8d758ff8c98f7c7c29adb2370263a0c11250b580e CRC verified; exact scripts, receipts, logs, instructions. Delivered owner chat.

## Suggestions #363 / next
Expose a conditional investment comparison using existing funded order depth, cumulative fees, actual replacement input quotes, wages and time horizon; show both cash delta and unsold inventory, not guaranteed profit. No balance tuning, no duplicate business ledger (HIST owns accounting scope). Next actual reinvestment cycles/working capital and volume competition using existing orders, coordinate Agent02. Existing review patches remain pending approved source integration. No main, runtime, CI, merge or deployment.