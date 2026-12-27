# Credit Coach

A Claude plugin for people who want to make things without wasting their limits.

- **`idea: a website for a bakery`** gives your first step, the best-value model and one saving tip.
- **`/credit-coach:report`** shows what you used Claude Code for: websites, apps, agents, videos, writing and questions, with the share each took.
- **`/credit-coach:limits`** adds a line to the Claude Code terminal with your 5-hour and weekly limits.

## Install in Claude Code

```
/plugin marketplace add suvan76918-vk/credit-coach
/plugin install credit-coach@credit-coach-plugins
```

The report and limits line need [Node.js](https://nodejs.org).

## Use it in normal Claude chat

Download [credit-coach-idea.zip](https://github.com/suvan76918-vk/credit-coach/raw/main/credit-coach-idea.zip) and upload it as a skill in Claude's settings. Only the idea part works there. Chat limits are in Settings > Usage.

## Privacy

Only you see your report. The plugin reads Claude Code's logs on your computer and has no server and no tracking. When you run the report inside Claude, the finished table appears in your chat, so Claude sees it too.

## Good to know

- One chat counts as one task.
- Numbers are estimates, weighed by each model's API price. They are not your bill or your exact limit.
- The type is a guess. Fix it with `/credit-coach:report change <id> to website`.
- It suggests a model but cannot switch it for you.
- Prices were checked on 27 December 2026.

MIT licence.
