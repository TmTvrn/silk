# From a picture to a wall

What turns finished pictures of the hotel into the files in `public/hotel/`. What the game does with those is in `src/render/hotel/painted/README.md`.

1. Get the pictures (branch `puppet-results`, `assets/requests/puppet-set/results/`) into a folder outside the repository, with the names they have.
2. Serve the game and write out its own painting of each layer. Only needed again if that painting changes:
   `node assets/hotel/own.js --floors 0,1,2,3,4,5,6,7 --layers back,landing,near --port 5202 --out OWN`
3. Make everything: `assets/hotel/make-all.sh RESULTS OWN SHEETS`. Or some of it: `assets/hotel/make-all.sh RESULTS OWN SHEETS back "lobby roof"`.
4. Look at the sheets (the picture, the albedo, height, gloss, lamplight), then at the game.

`make-layer.py` does one layer (needs numpy, scipy and Pillow). It

- lays the picture over its guide by the outlines of both, and says how far off it was;
- makes the bottom run on into the top. A real break is covered with the same ledge from another storey, unless `--seam ease`;
- finds how much of the light and dark follows from the shape, takes most of that out, and brings the rest to the lightness, contrast and lean of hue the floor was designed with. Nothing comes out lighter than silk, and red and gold are held back;
- brings the height to the scale the shader is set for. Without a height picture it uses the game's own, with the grain of the picture in it;
- takes gloss, lamplight and what hangs loose from the game's own painting, fitted to the new shapes;
- packs it as well as fits in 690 kB, and puts it in `list.json`.
