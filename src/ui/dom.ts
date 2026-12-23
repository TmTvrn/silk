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

/** Puts the middle of something at a place in the window, in pixels. */
export const standAt = (n: HTMLElement, x: number, y: number): void => {
  n.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
};
