# From a picture to a wall

What turns finished pictures of the hotel into the files in `public/hotel/`. What the game does with those is in `src/render/hotel/painted/README.md`.

1. Get the pictures (branch `puppet-results`, `assets/requests/puppet-set/results/`) into a folder outside the repository, with the names they have.
2. Serve the game and write out its own painting of each layer. Only needed again if that painting changes:
   `node assets/hotel/own.js --floors 0,1,2,3,4,5,6,7 --layers back,landing,near,rails,silk --port 5202 --out OWN`, and `--floors 8 --layers door` for the lift doors, which belong to no floor
3. Make everything: `assets/hotel/make-all.sh RESULTS OWN SHEETS`. Or some of it: `assets/hotel/make-all.sh RESULTS OWN SHEETS back "lobby roof"`. The layers are `back`, `landing`, `near`, `rails` and `house` (the doors, the loose pieces and the cables in front).
4. Look at the sheets (the picture, the albedo, height, gloss, lamplight), then at the game.

`make-layer.py` does one layer (needs numpy, scipy and Pillow). It

- lays the picture over its guide by the outlines of both, and says how far off it was;
- makes the bottom run on into the top. A real break is covered with the same ledge from another storey, unless `--seam ease`;
- finds how much of the light and dark follows from the shape, takes most of that out, and brings the rest to the lightness, contrast and lean of hue the floor was designed with. Nothing comes out lighter than silk, and red and gold are held back;
- brings the height to the scale the shader is set for. Without a height picture it uses the game's own, with the grain of the picture in it;
- takes gloss, lamplight and what hangs loose from the game's own painting, fitted to the new shapes;
- with `--sky` (the Roof), opens whatever the height picture says is sky, and darkens it;
- packs it as well as fits in 690 kB, and puts it in `list.json`.

`make-piece.py` cuts out what moves by itself: the fan, the spokes, the shuttle, the loom's bar and the needle, and the cables close to the lens. Each turns about the middle of its box in `PIECES`.

`make-rails.py` makes the layer that hangs in the shaft from `FLOOR-4-hanging.jpg`. It finds each part near where the guide had it, and `PARTS` says where it goes, which is where `rails.ts` and the floor's own `hang()` draw the same thing: change one and change the other. The rail and the cables are one length, repeated. The guests who hang there are all on the Nursery's sheet, so make the floors from the Ballroom to the Loom again once that has come. To try it before there are pictures, give it the guides as `--results` and a scratch folder as `--out`.

`shelf.py` has what they share.
