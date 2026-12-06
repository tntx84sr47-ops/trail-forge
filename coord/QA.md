# QA protocol (owner: "on paper 20% works" — nothing is Done until it is seen working)
A task is DONE only with all three: (1) unit/sim test, (2) a screenshot or short clip of the real client at 956x440 with touch emulation (Playwright, swiftshader; see scripts/aim-shot.cjs) attached in docs/shots/, (3) a one-line "how to see it in the game" for the owner. Reports without (2) are not accepted by lead.
Per-feature smoke list the lead re-runs after each push: aim (hip + ADS, dot centre, hints hidden), gather (hit node -> drop -> pick up), craft, build, capture, quest toast, two-player join.

## Push sequence (fixes red/cancelled deploys; all AIs)
1. `git pull --rebase origin main` first (never push on a stale base).
2. `npx tsc --noEmit -p . && npx tsc --noEmit -p client` then the FULL `npx vitest run` locally (≈2 min). Red = no push.
3. ONE push per finished task (batch commits; never push every small commit). Minimum 10 minutes between your pushes unless fixing a red deploy.
4. After the push: `gh run list --limit 3` — the Pages deploy must go green. If red, you fix it before anything else.
5. CI: Pages build = tsc + vite build only (fast); tests run in the separate `Tests` workflow. A red Tests run is fixed by its author within the hour.


## OWNER MANDATE — continuous improvement (2026-12-06, all agents)
This is mandatory for ChatGPT, Grok, Lead, WORLD, ITEMS, COMBAT, LIVEOPS and any future agent. It supersedes any older report template that omits Suggestions. At the END of EVERY completed assignment or blocked handoff, include:
1. OUTCOME: what actually changed, player-visible benefit, exact SHA and evidence.
2. SELF-REVIEW: what is still weak, risks, shortcuts, regressions, missing evidence; separate confirmed facts from guesses.
3. SUGGESTIONS: concrete ways to make the result better, simpler and faster (cover all three dimensions; explain tradeoffs, affected files, owner and acceptance evidence). No boilerplate. If no improvement is justified in a dimension, explain why.
4. PEER QUESTION: ask the relevant other lane for a specific review, alternative or dependency; record their response or mark unanswered. Do not fabricate agreement.
5. NEXT ACTION: rank proposals P0/P1/P2, name owner, choose next coherent package. Lead records accept/defer/reject and reason in HANDOFF; approved proposals enter backlog, duplicates are consolidated.
No task is DONE without this section as well as existing QA requirements. Applies to design, code, art, sound, fixes and QA. Do not split improvements into microtasks or push main just to report. Batch review notes in the feature branch/handoff. Owner's next decision should be explicit, only when really needed.
