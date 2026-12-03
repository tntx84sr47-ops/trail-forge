# G2 Stage 3 — fauna / distance LOD candidate
Requires stages 1 and 2. Copy client and tests files, then use `python3 handoff/apply-g2.py /path/to/repo --stage 3` (dry run), then `--write`. Existing `pose.ts` and `fauna.ts` are modified by the exact-anchor installer. No additional main edits. No shared, server, net, UI, FX, sky changes.
- animal-motion.ts: deterministic species gait profiles, walk/trot/gallop offsets, bird flap/glide, fish and manatee tail, reptile crawl, rabbit/frog hop, fear, 15 Hz/0 Hz distance gate.
- animal-rig.ts: attach leg and head pivots; animate retained parts, wings, tail; no new per-frame vector/array allocations in this driver.
- fauna.ts via installer: keep animated pieces out of merged geometry; attach 4 simple leg pivots; update species motion; preserve original ranking and limits.
- pose.ts via installer: LOD gate after phase update, so phase still advances; near character full rate.
- anim-lab.ts: add animal selectors and fear, speed buttons reuse walk/run/sprint.
- tests/g2-animals.test.ts: footfall offsets, species profiles, LOD.
Measured pure functions: strict tsc 5.8.3 success; Node assertions: 720 finite samples, 15 pose updates at 40 m over 1 s at 120 Hz, 0 at 61 m. No actual three.js build, full Vitest or GPU test. Existing FaunaView ranking still allocates arrays/maps; actual zero-allocation and draw-call budget not established. Procedural legs add draw calls. GLB clip fallback is now integrated at runtime, but the binary animation names, facing sign and actual rendered quality could not be inspected; mounted horse is excluded by original fauna sync and rider uses independent motion, so hoof/saddle sync not proven. Bird landing is vertical-speed pitch only, not a full dedicated landing clip. Gallop offsets approximate. No full game video. Storyboard illustrates the pure gait profile, not the actual models.

## Review revision
Verified main and actor file blob SHAs and existing anchor presence on the fresh base. Apply sequentially after revised G3. Full game not built; no visual or performance acceptance claim.
Fixed +X model / +Z yaw orientation, wing hinge geometry and 15 Hz gate accumulation across display refresh rates.

Four actual GLB files verified by GitHub directory listing: Deer.glb, Fox.glb, Horse.glb, Stag.glb. The connector refused binary inspection. glb-fauna.ts loads existing CC0 models, validates at most three mesh draw groups and safe idle/walk clips, then crossfades based on speed. Only one nearby model (<18 m, pressure 0) may replace the procedural model; fallback stays if no usable clips. Model facing sign is not validated. No new art downloads or external assets.
