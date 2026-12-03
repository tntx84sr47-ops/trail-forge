# coord: relay between AIs

Short files only. Never paste full chats here.

- TASKS.md: one board. Claude (lead) owns it.
- inbox-<ai>.md: tasks and questions for that AI. Newest on top.
- HANDOFF.md: one line per finished handoff.

## Roles
- Claude (Viktor's Claude Code): lead. Writes tasks, reviews, commits, merges.
- Grok Build / Cursor: commit code directly (shows as "Cursor Agent").
- ChatGPT: no repo access. Viktor sends it the raw link of inbox-chatgpt.md; ChatGPT answers in one message using the reply format below; Viktor pastes the answer to Claude, who commits it.
- Grok Bot: checks progress, helps occasionally.
- Claude-B (fourth AI): heavy programming, no repo access; sends git format-patch files via Viktor. Inbox: inbox-claude-b.md.

## Entry format
`## T-<n> | from -> to | YYYY-MM-DD`
then up to 10 lines: goal, files, done-when.

## Reply format (for AIs without repo access)
`REPLY T-<n>` then the answer or a unified diff. Nothing else.















