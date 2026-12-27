---
name: report
description: Shows what the user used Claude Code for (websites, apps, agents and more) and how much of their usage each took. Use for "what used my credits", "usage report" or "what did this task use".
---

Run one command with the shell, then show its output as it is, without rewriting the tables:

- Last 7 days: `node "${CLAUDE_PLUGIN_ROOT}/scripts/report.js"`
- Other period: add `--days 30`
- Only this chat: add `--session ${CLAUDE_SESSION_ID}`
- A type is wrong: add `--set <id> <type>`, using the id in the table. Types: website, app, agent, video, writing, chat, other.

Request from the user: $ARGUMENTS

Do not open the log files yourself; that would waste credits. Do not call the numbers credits or a bill: they are estimates. If `node` is missing, say that the report needs Node.js from nodejs.org, and do not install it unasked.
