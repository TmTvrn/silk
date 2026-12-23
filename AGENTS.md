# Working on Silk

Read docs/AI_INSTRUCTIONS.txt and the relevant project notes. Use docs/DESIGN.md for creative direction and docs/ARCHITECTURE.txt for code boundaries.

Before starting each task, including in an existing chat, one agent runs `sh scripts/refresh-design-kit.sh` from the Silk root before the team uses the kit. The helper installs a missing kit and checks GitHub only when the last successful refresh is unknown or at least 24 hours old. Keep the revision fixed during the task. If offline, report the failed refresh and use the last available trusted copy. If the checkout is unexpected or modified, preserve it and report the issue. Continue independent work if the kit is unavailable.

For design reviews, read kits/design-kit/START.md and use the relevant guides. Silk's brief and explicit project decisions take precedence. Keep Silk-specific changes in this repository, outside the shared kit.
