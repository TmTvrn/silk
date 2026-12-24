# The other puppets

Everyone but the Weaver, built from their picture sheets the way she was. Nothing here is in the game yet.

- `index.html` the bench: serve `assets/` and open `puppets/`. Pick a puppet, drag to spin, scroll or pinch to zoom, **Move the joints** to see it bend.
- One file per puppet. Each exports where it stands on its sheet, what it is made of, `build(mats, detail)` and the joints the bench moves. Those with several looks also export `states` and `setState`.
  - You and your family: `silkworm.js`, `biter.js`, `spinner.js`, `amber.js` (four stages on one shared body), `moth.js`, `sibling.js` with `siblings.js` (all 24, asleep, awake and gone).
  - The hotel: `gentleman.js`, `guests.js` (six, wrapped), `liftboy.js`, `staff.js`, `loads.js` (seven things the staff carry).
  - What hurts you: `spiderling.js`, `crawler.js`, `grub.js`, `armoured.js`. Harmless: `eggs.js`, `hatchling.js`.
- `workshop.js` the shared tools. Parts are written in pixels of the sheet, 2353 wide.
- `surfaces.js` the materials. Each is one square of a painted sheet, asked for in `assets/requests/silk-texture-batch-1.zip` and `-2.zip` and cut into `textures/`. Flat pieces of artwork, such as wings, are in `textures/art/`. The game takes its squares from `textures/small/`: a sheet of twelve, 256 pixels each, for the color, bumps and roughness of each set, as AVIF at full color (4:4:4), which keeps bumps clean at half the size of JPEG. Until a sheet arrives, the Weaver's maps stand in, tinted.
- `cast.js` who is on the bench.

`detail` runs from 0 to 1: 1 is for a close look (200,000 to 900,000 triangles), and the game uses far less.

When a painted sheet arrives, cut it with `kits/design-kit/tools/pipeline/sheet.py` into `textures/NAME/`, and add its name to `READY` in `surfaces.js`.
