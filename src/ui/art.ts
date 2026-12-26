/**
 * The painted pictures, in public/ui/. Everything they dress is drawn first: the
 * drawing stays until its picture has arrived, and for good if it never does.
 */
import { svg } from "./marks/svg.ts";

const url = (name: string): string => `${import.meta.env.BASE_URL}ui/${name}.webp`;

/** The Cellar's has not been painted: nobody has been down there to do it. */
export const UNPAINTED = 5;
const EMBLEMS = Array.from({ length: 9 }, (_, i) => i).filter((i) => i !== UNPAINTED).map((i) => `emblem-${i}`);
/** All of them are small, so they are all asked for at once and are mostly here before they are wanted. */
const ALL = [
  "plate-upright", "plate-lying", "dial-upright", "dial-lying", ...EMBLEMS,
  "strand-cord", "strand-bead", "strand-stub", "strand-fray", "bell-pull", "wordmark",
  "cocoon", "cocoon-left", "cocoon-right", "cocoon-orb", "moth-left", "moth-right", "moth-body",
  "moth-badge", "cocoon-badge", "ring", "bead-lit", "bead-past", "bead-dark", "knot", "sun-bar",
  ...Array.from({ length: 6 }, (_, i) => `sun-${i}`)
] as const;

const asked = new Map<string, HTMLImageElement>();
export function picture(name: string): HTMLImageElement {
  let img = asked.get(name);
  if (!img) {
    img = new Image();
    img.src = url(name);
    asked.set(name, img);
  }
  return img;
}
ALL.forEach(picture);

const here = (img: HTMLImageElement): boolean => img.complete && img.naturalWidth > 0;

/** Calls `then` once all of these can be shown: at once if they can be now, and never if one of them cannot. */
export function whenHere(names: readonly string[], then: (late: boolean) => void): void {
  const all = names.map(picture);
  if (all.every(here)) then(false);
  else void Promise.all(all.map((img) => img.decode())).then(() => then(true), () => undefined);
}

/** A piece of a drawing that is a picture. */
export const print = (name: string, x: number, y: number, width: number, height: number, cls = ""): SVGImageElement =>
  svg("image", { href: url(name), x, y, width, height, preserveAspectRatio: "none", class: cls ? `paint ${cls}` : "paint" });

/** Puts paint over a drawing: the style sheet hides what was drawn once the drawing says it is painted. */
export function paint(host: SVGElement, names: readonly string[], add: () => void): void {
  whenHere(names, (late) => {
    add();
    host.classList.add("painted");
    // Only what arrives while it is being looked at has to come in gently.
    if (late) host.classList.add("late");
  });
}

/** One of the guests, in a frame. These are photographs of the puppets, taken by scripts/qa/portraits.js. */
export function portrait(kind: string): HTMLImageElement {
  const img = new Image();
  img.className = "portrait";
  img.alt = "";
  img.loading = "lazy";
  img.src = url(`guests/${kind}`);
  return img;
}
