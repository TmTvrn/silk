/** Cellar: under everything. The boiler, the coal, and all the line that ever came down. */
import type { Decor } from "./decor.ts";
import { lobby } from "./lobby.ts";

export const cellar: Decor = { ...lobby, silk: 0.3, quiet: 0.6, parcels: true };
