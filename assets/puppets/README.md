# The other puppets

Everyone but the Weaver, built from their picture sheets the way she was. Nothing here is in the game yet.

- `index.html` the bench: serve `assets/` and open `puppets/`. Pick a puppet, drag to spin, scroll or pinch to zoom, **Move the joints** to see it bend.
- `gentleman.js`, `silkworm.js`, `sibling.js` (asleep, awake and gone), `staff.js`, `spiderling.js`, `grub.js` one puppet each. Each exports where it stands on its sheet, what it is made of, `build(mats, detail)` and the joints the bench moves.
- `workshop.js` the shared tools. Parts are written in pixels of the sheet, 2353 wide.
- `surfaces.js` the materials. Each is one square of a painted sheet asked for in `assets/requests/silk-texture-batch-1.zip`. Until a sheet arrives, the Weaver's maps stand in, tinted.
- `cast.js` who is on the bench.

`detail` runs from 0 to 1: 1 is for a close look (200,000 to 900,000 triangles), and the game will need far less.

When a painted sheet arrives, cut it with `kits/design-kit/tools/pipeline/sheet.py` into `textures/NAME/`, and add its name to `READY` in `surfaces.js`.
