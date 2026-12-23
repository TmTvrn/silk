import { paintEyelet, paintRim, paintScrew } from "./brass.ts";
import { within } from "./brushes.ts";
import { paintEnamel } from "./enamel.ts";
import type { PlateShape } from "./shape.ts";
import { outline, screwsOf } from "./shape.ts";

/** Paints the whole of it, once for each size it is seen at. `scale` is device pixels to one of its own. */
export function paintPlate(canvas: HTMLCanvasElement, shape: PlateShape, scale: number): void {
  canvas.width = Math.round(shape.w * scale);
  canvas.height = Math.round(shape.h * scale);
  const c = canvas.getContext("2d");
  if (!c) return;
  c.scale(canvas.width / shape.w, canvas.height / shape.h);
  c.lineCap = c.lineJoin = "round";
  const outer = new Path2D(outline(shape, 0));
  const inner = new Path2D(outline(shape, shape.rim));
  within(c, outer, () => paintRim(c, shape, outer, inner));
  within(c, inner, () => paintEnamel(c, shape, inner, scale));
  for (const { x, y } of screwsOf(shape)) paintScrew(c, x, y);
  paintEyelet(c, shape.hole.x, shape.hole.y);
}
