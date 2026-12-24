# The Weaver as a 3D puppet

The Weaver's model, and a turntable to look at her on. The game uses `model.js`, `materials.js`, `moves/body.js` and what that needs, and `textures/small/` (see `src/render/weaver/puppet/`). The rest does not ship.

- `index.html` the viewer. Serve this folder and open it: drag to spin, scroll or pinch to zoom.
- `model.js` builds her from measurements taken off the NB3 puppet sheet. One unit is 100 px of that sheet.
- `materials.js` her surfaces, from the painted sheets.
- `moves/` her animation. `game.js` is the game's own motion code bundled from `src/` by way of `game.ts`, `body.js` turns its flat joints into 3D ones for the page and the game alike, `puppet.js` runs the moves on the page, and `solid.js` gives her legs thickness, so that they push off one another, her silk, her thimble and her hood. After changing how she moves in the game, rebuild from the project root: `npx rolldown assets/weaver-puppet/moves/game.ts --file assets/weaver-puppet/moves/game.js --format esm --minify` `stray.js` is the loose end of silk on her spool, a cord with weight that swings and brushes over her legs.
- `textures/sheets/` the three painted sheets: color, height and roughness. These are 4096 px copies of the 8K originals.
- `textures/make-maps.py` cuts the sheets into repeating maps in `textures/maps/`, 1024 px each, and 256 px ones for the game in `textures/small/`. Rerun it after replacing the sheets. The maps here were cut from the originals.
- `textures/ref-marked.png` which material goes in which square
- `textures/prompt-1-color-v2-seamless.txt` makes the color sheet (`prompt-1-color.txt` was the first try). `prompt-2-height.txt` and `prompt-3-roughness.txt` both take the finished color sheet as Image 1
- `blender/export.cjs` saves the model as `weaver.glb`, and `blender/render.py` renders it in Blender. Each file starts with how to run it. `blender/weaver-hero.jpg` and `blender/weaver-face.jpg` are the results.

## Her acting

Buttons along the bottom play her moves. **Director** lets the camera follow the performance; drag or zoom to take it over.

- `moves/acting.js` what she can act with: where each eye looks, its color, pupil and lids, her brows, jaw, little arms, head, body and hands, the moods, and the shots
- `moves/acts/attacks.js` her work and what is done to her, `moves/acts/manners.js` her habits, and `moves/acts/finale.js` how it ends
- A move sets what it wants in `act(a, s)` each frame, `s.time` seconds in, and `acting.js` eases her there. Her eyes, brows and hands sit on top of the game's own motion.

The sheets are 4 by 3 squares, 4:3. Normal maps and occlusion are computed from the height sheet, and metalness is set per square.
