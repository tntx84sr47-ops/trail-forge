# QA protocol (owner: "on paper 20% works" — nothing is Done until it is seen working)
A task is DONE only with all three: (1) unit/sim test, (2) a screenshot or short clip of the real client at 956x440 with touch emulation (Playwright, swiftshader; see scripts/aim-shot.cjs) attached in docs/shots/, (3) a one-line "how to see it in the game" for the owner. Reports without (2) are not accepted by lead.
Per-feature smoke list the lead re-runs after each push: aim (hip + ADS, dot centre, hints hidden), gather (hit node -> drop -> pick up), craft, build, capture, quest toast, two-player join.

## Push sequence (fixes red/cancelled deploys; all AIs)
1. `git pull --rebase origin main` first (never push on a stale base).
2. `npx tsc --noEmit -p . && npx tsc --noEmit -p client` then the FULL `npx vitest run` locally (≈2 min). Red = no push.
3. ONE push per finished task (batch commits; never push every small commit). Minimum 10 minutes between your pushes unless fixing a red deploy.
4. After the push: `gh run list --limit 3` — the Pages deploy must go green. If red, you fix it before anything else.
5. CI: Pages build = tsc + vite build only (fast); tests run in the separate `Tests` workflow. A red Tests run is fixed by its author within the hour.
