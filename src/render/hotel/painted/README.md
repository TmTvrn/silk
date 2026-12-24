# The hotel, by hand

Finished pictures of the hotel's walls, laid over the ones the game paints for itself.

- `pictures.ts` reads `public/hotel/list.json`, fetches a layer and has it unpacked.
- `unpack.ts` is the worker that turns pictures into a `Relief`, the same thing `paint/bake.ts` makes.
- `shelf.ts` keeps the layers of the floors near you, sends them to the card a little each frame and brings them up.

`Hotel.lay()` draws a layer: the game's own until the picture has come up all the way. No entry in the list, or no file, and the game's own stays. So nothing here has to change when a picture arrives: make its files with the tool in `assets/hotel/` and it is in the game.

What a floor has: `back` (three storeys, repeating), `landing` (a doorway), `near` (the rooms at the side) and `rails` (what hangs in the shaft). Each is laid out like its guide in `assets/requests/puppet-set/refs/`, and the guides were taken from the game, so fans, dials and people still land where they belong.

Loose pieces (`kitchens-fan`, `roof-spokes`, `loom-shuttle`, `loom-bar`) are put about by whatever moves them in `life/`, with `piece()`; until one has come, the drawing given with it stands in. What the whole house shares is under `house`: the lift `door`, the `needle` over it, and the `foreground`.

What is still drawn as shapes, in the rooms and in the shaft, goes through `Compositor.handled()`, which gives it a nap, a dark side and a shadow, so that it sits among the rest.

The files of a layer, all at the size in the list:

| File | What is in it |
|---|---|
| `NAME-color.webp` | the square root of the albedo, without any light |
| `NAME-form.webp` | height; to the right of it, at half the size, lamplight; below that, at a quarter, gloss and how firmly it hangs |
| `NAME-cover.webp` | where it is solid; only if it is not solid all over |

The shader (`engine/shaders/wall.ts`) looks closer at these than at drawn layers: grain, shade in hollows, short shadows, polish that catches moving lights, and on the back wall a little parallax.
