/** Between the drawing, which is in world units, and the model, which is in units of its own and was measured in pixels of a sheet. */

/** Pixels of the sheet to one of the model's units, and to one of the world's. */
const PIXELS = 117.65;
const LIFE = 430;
/** One of the model's units, in the world. */
export const SIZE = PIXELS / LIFE;
/** Where the drawing measures from, on the sheet, and what the model hangs from and measures from. */
const MIDDLE = 832;
const HUNG = 330;
const ORIGIN = 800;
/** How far the model's origin is above the drawing's, in the world. */
export const RAISED = (MIDDLE - ORIGIN) / LIFE;
/** The drawing's middle as seen from the point it hangs from, in the model's units. */
export const HEART = -(MIDDLE - HUNG) / PIXELS;
/** How far up it the hanging point is. */
export const HOOK = (ORIGIN - HUNG) / PIXELS;
/** How much cord there is above the hook. */
export const CORD = HUNG / LIFE;
