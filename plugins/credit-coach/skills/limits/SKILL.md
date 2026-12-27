---
name: limits
description: Turns on a line at the bottom of the Claude Code terminal showing the 5-hour and weekly limits.
disable-model-invocation: true
---

Set up the limits line for the user:

1. Read `~/.claude/settings.json`. If it already has a `statusLine`, show it and ask before replacing it.
2. Copy `${CLAUDE_PLUGIN_ROOT}/scripts/statusline.js` to `~/.claude/credit-coach/statusline.js`.
3. Add this to the settings, keeping everything else. Use the full home path with forward slashes:

```json
"statusLine": { "type": "command", "command": "node \"<home>/.claude/credit-coach/statusline.js\"" }
```

4. Say that it shows in the terminal on personal paid plans after the first reply. In the desktop app and normal chat, limits are in Settings > Usage. To turn it off, remove `statusLine` from the settings.
