# Working on Silk

Read docs/AI_INSTRUCTIONS.txt and the relevant project notes. Use docs/DESIGN.md for creative direction and docs/ARCHITECTURE.txt for code boundaries.

Before each task, including in an existing chat, one agent runs `node tools/refresh-kits.mjs` from the project root. Each kit refreshes after 24 hours or on first use. Keep the same revisions throughout the task. Report failures and preserve modified checkouts. If offline, use trusted cached copies and continue independent work. Read `kits/agent-kit/START.md` for coordination. Project instructions and existing assignments take precedence.

For design reviews, read kits/design-kit/START.md and use the relevant guides. Silk's brief and explicit project decisions take precedence. Keep Silk-specific changes in this repository, outside the shared kit.
