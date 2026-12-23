# Silk

What this project is: `README.md`. How it is built: `docs/ARCHITECTURE.txt`. Where things go on the screen: `docs/DESIGN.md`.

## Design kit

- At the start of a session, one agent runs `node scripts/refresh_design_kit.js` from the project root before anyone uses the kit. Keep that revision for the whole session. If it reports a problem, say so and carry on with anything that does not need the kit.
- For a design review, read the three documents above first, then `kits/design-kit/START.md`. Where they disagree, this project's own direction wins. A review ends with its findings unless changes were asked for.
- The kit is a separate checkout that this repository ignores. Do not edit it, and keep decisions about this game in `docs/`.
