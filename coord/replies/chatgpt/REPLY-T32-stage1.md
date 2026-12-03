# REPLY T-32 — zone-safe revision, supersedes stage1 integration patch
Base: 2fe1aa8b1727e4a47732470b7b4c023f6af66e57.
Files: client/src/audio/bank/foley.ts, tests/audio-foley.test.ts (test specifically requested by queue). No existing files modified.
HOOKS (lead only, two-line integration in client/src/audio/bank.ts):
1. import { dryFoley } from './bank/foley';
2. in synthesize, immediately after destructuring SOUNDS[name]: const foley = dryFoley(name, seconds, variant, rate); if (foley) return foley;
This preserves materialSound fallback (wood/stone and all untouched entries). Optional audiolab report integration: import DRY_FOLEY_NAMES and foleyMetrics from './bank/foley', compute metrics of synthesize(n as SoundName,0,24000) on Copy report; no audio-generation on every UI frame.
Tests: Previous stage1 isolated exact DSP body 51 numeric checks; source DSP unchanged and T32-foley-metrics.json still applies. Vitest requires lead hook above. tsc/vitest/e2e/game audio audition not run here (no checkout). Open ?audiolab=1 after merge and compare metal, grass, pickup, craft, doors. A3 audit: 37 creature manifests matched existing sound IDs; review listening and two puzzle boss bindings pending. Environmental beds and pickup authoritative cue still pending. 
Suggestions:
- Apply this small additive patch instead of previous material.ts/lab.ts full-file patch. Run both tsc + Vitest and audiolab screenshot, then compare recordings on actual phone.
- Keep existing wood/stone/step DSP. Audio listening is a quality gate, not inferred from RMS.
