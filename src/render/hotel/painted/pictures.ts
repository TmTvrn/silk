/** Finished pictures of the hotel, as they come off the shelf in public/hotel. What makes them is assets/hotel/make-layer.py. */
import type { Relief } from "../../engine/relief.ts";

/** The layers of a floor. */
export type LayerName = "back" | "landing" | "near" | "rails";
/** Loose pieces, which something in `life/` moves about. */
export type PieceName = "fan" | "spokes" | "shuttle" | "bar";
/** What is the same on every floor. */
export type HouseName = "door" | "needle" | "foreground";
/** What there can be a picture of. */
export type Which = LayerName | PieceName | HouseName;
export const EVERY: readonly Which[] = ["back", "landing", "near", "rails", "fan", "spokes", "shuttle", "bar", "door", "needle", "foreground"];

/** What the list says of one of them. */
interface Entry {
  cols: number;
  rows: number;
  /** Size in world units. */
  width: number;
  height: number;
  /** Whether you can see past it anywhere. */
  cover: boolean;
  /** Changes when the picture does, so that nobody is shown an old one. */
  mark: string;
}
type List = Partial<Record<string, Entry>>;

/** One layer, decoded but not yet unpacked. */
export interface Picture extends Omit<Entry, "cover" | "mark"> {
  color: ImageBitmap;
  /** Its height; and beside that, smaller, its lamplight, its shine, and how firmly it hangs. */
  form: ImageBitmap;
  cover: ImageBitmap | null;
}

/** The floors by the names on the files, from the street up; and last, what belongs to the whole house. */
const NAMES = ["lobby", "linen", "kitchens", "ballroom", "garden", "cellar", "nursery", "loom", "roof", "house"] as const;
export const HOUSE = 9;

async function get(file: string): Promise<Response> {
  const r = await fetch(`${import.meta.env.BASE_URL}hotel/${file}`);
  if (!r.ok) throw new Error(`${file}: ${r.status}`);
  return r;
}

let list: Promise<List> | null = null;

/** Has a picture turned into relief, away from the game. */
function unpack(picture: Picture): Promise<Relief> {
  const hands = new Worker(new URL("./unpack.ts", import.meta.url), { type: "module" });
  return new Promise<Relief>((done, fail) => {
    hands.onmessage = ({ data }: MessageEvent<Relief>): void => done(data);
    hands.onerror = (e): void => fail(new Error(e.message || "nobody to unpack it"));
    hands.postMessage(picture, [picture.color, picture.form, ...(picture.cover ? [picture.cover] : [])]);
  }).finally(() => hands.terminate());
}

/** Fetches a picture and makes it ready for the card, none of it on the game's own time. Null if nobody has painted it yet. */
export async function fetchRelief(floor: number, which: Which): Promise<Relief | null> {
  list ??= get("list.json").then((r) => r.json() as Promise<List>).catch((err: unknown) => {
    // Ask again for the next floor.
    list = null;
    throw err;
  });
  const name = `${NAMES[floor] ?? ""}-${which}`;
  const entry = (await list)[name];
  if (!entry) return null;
  const open = async (part: string): Promise<ImageBitmap> =>
    // As they are: these are measurements, and no screen's idea of colour has any business with them.
    createImageBitmap(await (await get(`${name}-${part}.webp?${entry.mark}`)).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const [color, form, cover] = await Promise.all([open("color"), open("form"), entry.cover ? open("cover") : null]);
  return unpack({ cols: entry.cols, rows: entry.rows, width: entry.width, height: entry.height, color, form, cover });
}
