# QA protocol (owner: "on paper 20% works" — nothing is Done until it is seen working)
A task is DONE only with all three: (1) unit/sim test, (2) a screenshot or short clip of the real client at 956x440 with touch emulation (Playwright, swiftshader; see scripts/aim-shot.cjs) attached in docs/shots/, (3) a one-line "how to see it in the game" for the owner. Reports without (2) are not accepted by lead.
Per-feature smoke list the lead re-runs after each push: aim (hip + ADS, dot centre, hints hidden), gather (hit node -> drop -> pick up), craft, build, capture, quest toast, two-player join.
