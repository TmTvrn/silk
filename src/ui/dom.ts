/** Getting hold of the page. */

/** An element index.html promises to have. */
export const el = <T extends HTMLElement>(id: string): T => {
  const n = document.getElementById(id);
  if (!n) throw new Error(`#${id} is missing from index.html`);
  return n as T;
};

export const node = (tag: string, cls = "", text = ""): HTMLElement => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

/** Sets the words inside a box by class, hides the ones left empty, and shows it. */
export function fill(box: HTMLElement, words: Readonly<Record<string, string>>): void {
  for (const [cls, text] of Object.entries(words)) {
    const n = box.querySelector<HTMLElement>(`.${cls}`);
    if (!n) continue;
    n.textContent = text;
    n.hidden = text === "";
  }
  box.classList.add("on");
}

/** Where things were last put, in tenths of a pixel: telling the page something it knows is still dear. */
const stood = new WeakMap<HTMLElement, { x: number; y: number }>();

/** Puts the middle of something at a place in the window, in pixels. */
export const standAt = (n: HTMLElement, x: number, y: number): void => {
  const [tx, ty] = [Math.round(x * 10), Math.round(y * 10)];
  let at = stood.get(n);
  if (!at) stood.set(n, (at = { x: NaN, y: NaN }));
  if (at.x === tx && at.y === ty) return;
  at.x = tx;
  at.y = ty;
  n.style.transform = `translate(${tx / 10}px, ${ty / 10}px) translate(-50%, -50%)`;
};
