/** Small drawings, made in place: anything on the page that is a line and not a word. */

const NS = "http://www.w3.org/2000/svg";

export type Attrs = Readonly<Record<string, string | number>>;

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, ...inside: readonly Node[]): SVGElementTagNameMap[K] {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  n.append(...inside);
  return n;
}
export const path = (d: string, attrs: Attrs = {}): SVGPathElement => svg("path", { d, ...attrs });

/** A drawing `w` by `h` that nobody needs read out. */
export const drawing = (cls: string, w: number, h: number, ...inside: readonly Node[]): SVGSVGElement =>
  svg("svg", { class: cls, viewBox: `0 0 ${w} ${h}`, "aria-hidden": "true", focusable: "false" }, ...inside);

/** Cut into the metal: the line, and under it the edge that catches the light. */
export const engraved = (d: string): Node[] => [path(d, { class: "lip", transform: "translate(0 .8)" }), path(d, { class: "cut" })];
