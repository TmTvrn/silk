/** Words set a letter at a time, so that each can arrive on its own. */
import { node } from "./dom.ts";

let ruler: CanvasRenderingContext2D | null = null;
const FACE = "300 100px 'Josefin Sans'";

/** How much closer two letters stand than they would alone, in ems. Letters set apart forget this about each other. */
function kern(a: string, b: string): number {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return 0;
  ruler.font = FACE;
  const wide = (s: string): number => (ruler as CanvasRenderingContext2D).measureText(s).width;
  return Math.round(wide(a + b) - wide(a) - wide(b)) / 100;
}

/** Whoever listens hears the whole of it, once; whoever looks sees it come. */
export function spell(to: HTMLElement, text: string): void {
  const seen = node("span", "letters");
  seen.setAttribute("aria-hidden", "true");
  let n = 0;
  text.split(" ").forEach((w, i) => {
    if (i) seen.append(" ");
    const word = node("span", "word");
    [...w].forEach((ch, j) => {
      const letter = node("i", n % 2 ? "odd" : "", ch);
      letter.style.setProperty("--n", String(n++));
      const k = j > 0 ? kern(w[j - 1] as string, ch) : 0;
      if (k) letter.style.marginLeft = `${k}em`;
      word.append(letter);
    });
    seen.append(word);
  });
  to.replaceChildren(node("span", "unseen", text), seen);
}
