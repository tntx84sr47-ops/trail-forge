# A2 Stage 2 — reviewer revision
Base main: eb3b36a57934bfe5742e4fde8537bf6f19b1df4f. Install files from this archive over main (do not apply the earlier A2 Stage 2 archive). Preserve existing `docs/AUDIO.md`; append a link to this report. No changes to main.ts, shared, UI, server or terrain.

- material.ts: granular grass, bubble chirps, sparse fire crackles, bellows, two-phase feet and hooves, falling-tree noise sweep; retains zero-start wet transients.
- bank.ts / instruments.ts: 90 IDs (all 89 retained; added adult-only low-hp-heartbeat), species FM/formant models, modal UI, pads/KS/air/percussion.
- music.ts: eight moods, four progressions each; deterministic seed.
- engine.ts / synth-worker.ts: serialized Worker requests, transferable PCM, on-demand short UI fallback; misses for heavier sounds are queued and skipped, not replayed late. Worker failure means heavy uncached sounds may be silent. 8/4 voice budget retained including beds. Battery pads use one variant and rate shifts. Ducking and distance-based approximate occlusion.
- space.ts: two native-rate ConvolverNodes, 280 ms wet crossfade. Wet sends disconnected in battery saver.
- ambience.ts: async beds, wildlife, menu duck, adult heartbeat, environment.
- sfx.ts: adult-profile gating; voices.ts: explicit wildlife eviction.
- lab.ts: rating / note / Copy report; original profile gate retained.
- tests/audio-design.test.ts and tests/audio-review.test.ts: spectra, variants, onset, decay, native-rate mock. Existing audio-material.test.ts unchanged.
- scripts/render-audio-preview.mjs: Node rendering.

Measured on Node (not phone): 270 sound variants, 18 bed variants, 4 IR previews. Sound + bed PCM total 28,448,736 bytes; runtime retains fewer bed variants. Peak -12.766 dBFS; sample peak not true peak or speaker loudness. Grass centroid 3064–3289 Hz; max foot/hoof onset 3.125 ms, last sample >= -20 dB relative to peak 104.542 ms. Corrected material onset max 3.125 ms. Max absolute variant correlation 0.790. Slow animal calls, pads, thunder intentionally have longer onset; universal 5 ms not met. See metrics.csv for each WAV. Worker synthesis timing on Node max 22.891 ms. Isolated audio TS strict compile (with adapter fixtures for Sfx/Ambience) passed; full project tsc/vitest NOT executed (GitHub checkout DNS failure, dependencies unavailable). Playwright launched Chromium but navigation blocked ERR_BLOCKED_BY_ADMINISTRATOR; no live-game console/phone evidence. Browser, budget, loudness equality, subjective acceptance pending.
