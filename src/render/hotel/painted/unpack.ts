/**
 * From pictures to relief: the same thing that bake.ts makes of the painted
 * canvases. It is half a second's work, so it is done in a worker, away from the game.
 */
import type { Relief } from "../../engine/relief.ts";
import type { Picture } from "./pictures.ts";

/** Rows to a band. A multiple of four, because some of what is kept is kept at a quarter of the size. */
const BAND = 32;

/** The colour file holds the square root of the light a thing gives back, so that the dark end keeps its steps. */
const square = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2);

function unpack({ cols, rows, width, height, color, form, cover }: Picture): Relief {
  const x = new OffscreenCanvas(cols, BAND * 5).getContext("2d", { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  const [toneCols, toneRows] = [cols / 2, rows / 2];
  const data = new Uint8Array(cols * rows * 4);
  const tone = new Uint8Array(toneCols * toneRows * 4);
  const row = cols * 4;
  const [high, warm, solid, small] = [BAND * row, BAND * 2 * row, BAND * 3 * row, BAND * 4 * row];
  for (let top = 0; top < rows; top += BAND) {
    const n = Math.min(BAND, rows - top);
    // One under the other: colour, height, lamplight, cover, and side by side shine and firmness.
    x.drawImage(color, 0, top, cols, n, 0, 0, cols, n);
    x.drawImage(form, 0, top, cols, n, 0, BAND, cols, n);
    x.drawImage(form, cols, top / 2, toneCols, n / 2, 0, BAND * 2, cols, n);
    if (cover) x.drawImage(cover, 0, top, cols, n, 0, BAND * 3, cols, n);
    x.drawImage(form, cols, toneRows + top / 4, toneCols, n / 4, 0, BAND * 4, cols, n / 2);
    const px = x.getImageData(0, 0, cols, BAND * 5).data;
    const light = (i: number): number => square[px[i] as number] as number;

    // Row 0 of the texture is the bottom of the tile.
    for (let y = 0; y < n; y++) {
      let o = (rows - 1 - top - y) * row;
      for (let i = y * row; i < (y + 1) * row; i += 4, o += 4) {
        data[o] = px[high + i] as number;
        data[o + 1] = Math.sqrt(light(i) * 0.3 + light(i + 1) * 0.6 + light(i + 2) * 0.1) * 255 + 0.5;
        data[o + 2] = px[warm + i] as number;
        data[o + 3] = cover ? (px[solid + i] as number) : 255;
      }
    }
    for (let y = 0; y < n / 2; y++) {
      let o = (toneRows - 1 - top / 2 - y) * toneCols * 4;
      for (let k = 0; k < toneCols; k++, o += 4) {
        const i = y * 2 * row + k * 8;
        // A little of everything, so that black has no hue.
        const sum = (at: number): number => light(at) + light(at + 4) + light(at + row) + light(at + row + 4) + 0.002;
        const green = sum(i + 1);
        tone[o] = Math.min(255, (sum(i) / green) * 127.5);
        tone[o + 1] = px[small + y * row + k * 4] as number;
        tone[o + 2] = Math.min(255, (sum(i + 2) / green) * 127.5);
        tone[o + 3] = px[small + y * row + (k + toneCols) * 4] as number;
      }
    }
  }
  return { data, cols, rows, tone, toneCols, toneRows, width, height, real: true };
}

/** What this needs of a worker. Asking for all of it would change what the rest of the game takes a window to be. */
interface Hands {
  onmessage: ((e: MessageEvent<Picture>) => void) | null;
  postMessage(relief: Relief, transfer: Transferable[]): void;
}
const hands = self as unknown as Hands;

hands.onmessage = ({ data: picture }): void => {
  const relief = unpack(picture);
  for (const p of [picture.color, picture.form, picture.cover]) p?.close();
  hands.postMessage(relief, [relief.data.buffer, relief.tone.buffer]);
};
