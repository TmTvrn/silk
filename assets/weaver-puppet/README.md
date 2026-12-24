# The Weaver as a 3D puppet

A turntable of the chosen puppet design. None of this ships in the game.

- `index.html` the viewer. Serve this folder and open it: drag to spin, scroll or pinch to zoom.
- `model.js` builds her from measurements taken off the NB3 puppet sheet. One unit is 100 px of that sheet.
- `materials.js` stand-in surfaces until the painted sheet arrives.
- `textures/ref-marked.png` which material goes in which square
- `textures/prompt-1-color-v2-seamless.txt` makes the color sheet (`prompt-1-color.txt` was the first try). `prompt-2-height.txt` and `prompt-3-roughness.txt` both take the finished color sheet as Image 1

The sheets are 4 by 3 squares, 4:3. Normal maps and occlusion are computed from the height sheet, and metalness is set per square.
