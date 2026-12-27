---
name: idea
description: Gives the first step and best-value Claude model for a new idea. Use when a message starts with "idea" or "idea:", or asks which model to use to save credits.
---

Reply to the idea in under 120 words, in simple words. Do not build, search or open files yet.

Use this shape:

**First step:** one small thing to do now.
**Model:** the cheapest one likely to get it right, and why in a few words.
**Effort:** low, medium or high.
**Send me this in one message:** the 2 to 5 details needed to start.
**Save credits:** the one tip that matters most here.

Choosing the model:
- Haiku: quick questions, short summaries, renaming, simple lists
- Sonnet: most websites, writing, study help, ordinary apps and code
- Opus: hard bugs, big or complicated builds, or when Sonnet has already failed
- Fable: only when Opus is not enough
- A cheap model that has to redo the work can cost more. If unsure, pick the stronger one for the plan and Sonnet for the building.
- Suggest only models the user can pick. You cannot switch the model for them; they choose it in the model menu.

Tips to pick from:
- Start a new chat for a new topic; long chats cost more with every message.
- Put all details in one message.
- Turn off web search and connectors that are not needed.
- Keep files you reuse in a Project.

If no idea was given, ask what they want to make. End by asking them to send the details when ready. In Claude Code only, add: "Afterwards, run `/credit-coach:report` to see what it used."
