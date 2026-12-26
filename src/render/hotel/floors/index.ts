/** The floors, from the street up. */
import { ballroom } from "./ballroom.ts";
import { cellar } from "./cellar.ts";
import type { Decor } from "./decor.ts";
import { garden } from "./garden.ts";
import { kitchens } from "./kitchens.ts";
import { linen } from "./linen.ts";
import { lobby } from "./lobby.ts";
import { loom } from "./loom.ts";
import { nursery } from "./nursery.ts";
import { roof } from "./roof.ts";

const DECOR: readonly Decor[] = [lobby, linen, kitchens, ballroom, garden, cellar, nursery, loom, roof];

export const decorOf = (floor: number): Decor => DECOR[floor] as Decor;
