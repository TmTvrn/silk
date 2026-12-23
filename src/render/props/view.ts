import type { Camera } from "../camera.ts";

/** How much of the shaft is in the picture, so that nobody outside it is drawn. */
export class View {
  low = -30;
  high = 30;

  frame(camera: Camera): void {
    this.low = camera.y - camera.halfHeight - 1;
    this.high = camera.y + camera.halfHeight + 1;
  }
  /** Whether anything `reach` either side of this height is to be seen. */
  shows(y: number, reach: number): boolean {
    return y > this.low - reach && y < this.high + reach;
  }
}
